import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Redis } from "ioredis";
import type { FastifyInstance } from "fastify";
import {
  Command,
  Notify,
  Result,
  type Notice,
  type Action,
  type User,
} from "@orbit/shared-types";
import type { Database } from "../database";
export class Rejected extends Error {}
export type Context = {
  sql: Database["$client"];
  redis: Redis;
  user: string;
  notify: (ids: string[], event?: Notice["event"], room?: string) => void;
};
type Current = (token: string) => Promise<User | null>;
type Handler = (ctx: Context, action: Action) => Promise<unknown>;
export function gateway(
  app: FastifyInstance,
  db: Database,
  redis: Redis,
  origin: string,
  current: Current,
  handle: Handler,
  presence: (ctx: Context, key: string, active: boolean) => Promise<void>,
) {
  const sub = redis.duplicate();
  const io = new Server(app.server, {
    path: "/api/live",
    addTrailingSlash: false,
    transports: ["websocket"],
    maxHttpBufferSize: 32768,
    adapter: createAdapter(redis, sub),
    allowRequest: (req, done) => done(null, req.headers.origin === origin),
  });
  io.use(async (socket, next) => {
    const token: unknown = socket.handshake.auth.token;
    const profile =
      typeof token === "string" ? await current(token).catch(() => null) : null;
    if (!profile) return next(new Error("Sign in again"));
    socket.data.user = profile.id;
    next();
  });
  io.on("connection", (socket) => {
    const user: string = socket.data.user;
    const ctx: Context = {
      sql: db.$client,
      redis,
      user,
      notify(ids, event = "inbox", room) {
        if (ids.length)
          io.to(ids).emit("change", Notify.parse({ event, room, user }));
      },
    };
    const update = (on: boolean) =>
      presence(ctx, socket.id, on).catch(() =>
        app.log.warn("Presence unavailable"),
      );
    const valid = async () =>
      !!(await current(socket.handshake.auth.token).catch(() => null));
    void socket.join(user);
    void update(true);
    const timer = setInterval(async () => {
      if (!(await valid())) socket.disconnect(true);
      else void update(true);
    }, 25000);
    socket.on("disconnect", () => {
      clearInterval(timer);
      void update(false);
    });
    socket.on("comms", async (raw: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      try {
        const key = "comms:" + user + ":" + Math.floor(Date.now() / 10_000);
        const n = await redis.incr(key);
        if (n === 1) await redis.expire(key, 15);
        if (n > 150)
          throw new Rejected("Slow down and retry in a few seconds.");
        const input = Command.safeParse(raw);
        if (!input.success)
          throw new Rejected("Invalid request. Check your input.");
        if (!(await valid())) throw new Rejected("Sign in again.");
        const value = await handle(ctx, input.data);
        ack(Result.parse({ ok: true, value: value ?? null }));
      } catch (error) {
        if (!(error instanceof Rejected))
          app.log.error(
            { kind: error instanceof Error ? error.name : "unknown" },
            "Comms request failed",
          );
        ack({
          ok: false,
          error:
            error instanceof Rejected
              ? error.message
              : "Could not complete request.",
        });
      }
    });
  });
  app.addHook("preClose", async () => {
    io.disconnectSockets();
    io.engine.close();
    sub.disconnect();
  });
  return (ids: string[], room: string, user: string) => {
    if (ids.length)
      io.to(ids).emit(
        "change",
        Notify.parse({ event: "message:new", room, user }),
      );
  };
}
