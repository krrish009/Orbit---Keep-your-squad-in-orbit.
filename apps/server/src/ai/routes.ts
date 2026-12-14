import { speech } from "./speech";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Redis } from "ioredis";
import type { Database } from "../database";
import { Prompt, type User } from "@orbit/shared-types";
import { AIError, usage } from "./service";
import { answer } from "./tasks";
export function copilot(
  app: FastifyInstance,
  db: Database,
  redis: Redis,
  current: (token: string) => Promise<User | null>,
) {
  const client = async (req: FastifyRequest) => {
    const user = await current(
      req.headers.authorization?.replace(/^Bearer /, "") ?? "",
    );
    if (!user) throw new AIError("Sign in again.", 401);
    const [prefs] =
      await db.$client`select safe_mode from users where id=${user.id}`;
    if (
      prefs?.safe_mode &&
      req.method === "POST" &&
      req.url !== "/api/ai/consent"
    )
      throw new AIError("Safe mode disables external AI requests.", 403);
    return { user: user.id, sql: db.$client, redis };
  };
  app.register(async (api) => {
    api.setErrorHandler((e, req, res) => {
      if (e instanceof AIError)
        return res.code(e.statusCode).send({ error: e.message });
      req.log.warn("Copilot request failed");
      return res
        .code(503)
        .send({ error: "Copilot unavailable. Try again later." });
    });
    speech(api, client);
    api.get("/api/ai", async (req) => usage(await client(req)));
    api.post("/api/ai", { bodyLimit: 32768 }, async (req) => {
      const data = Prompt.safeParse(req.body);
      if (!data.success)
        throw new AIError("Check the input and confirm consent.");
      return answer(await client(req), data.data);
    });
  });
}
