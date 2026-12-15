import { deliver } from "./worlds";
import { settings } from "./config";
import { postNotes } from "./ai/speech";
import { copilot } from "./ai/routes";
import { sweep } from "./calls/lifecycle";
import { gateway } from "./chat/gateway";
import { handle } from "./chat";
import { media } from "./chat/media";
import { presence } from "./chat/presence";
import { pushRoutes } from "./chat/push";
import Fastify, { type FastifyReply } from "fastify";
import cookie from "@fastify/cookie";
import limit from "@fastify/rate-limit";
import { Redis } from "ioredis";
import { Challenge, Verify, Google } from "@orbit/shared-types";
import { connect } from "./database";
import { sessions } from "./sessions";
import { providers } from "./providers";

const config = settings(process.env);
const db = await connect(config.db);
const redis = new Redis(config.redis, { maxRetriesPerRequest: 2 });
const auth = providers(config, redis);
const store = sessions(db, config.key);
const app = Fastify({ logger: true, bodyLimit: 16384 });
await app.register(cookie);
await app.register(limit, { redis, max: 120, timeWindow: 60000 });
app.addHook("onRequest", async (req, res) => {
  res.header("Cache-Control", "no-store");
  if (
    req.method === "POST" &&
    (req.headers.origin !== config.origin || req.headers["x-orbit"] !== "1")
  )
    return res.code(403).send({ error: "Origin rejected" });
});
app.setErrorHandler((error: Error & { statusCode?: number }, req, res) => {
  const status = error.statusCode ?? 503;
  req.log.error({ status, kind: error.name }, "Request failed");
  res.code(status).send({
    error:
      status === 429
        ? "Too many attempts. Try again later."
        : "Request failed. Check your details or try again later.",
  });
});
const reject = (r: FastifyReply) =>
  r.code(401).send({ error: "Invalid or expired credentials." });
const invalid = (r: FastifyReply) =>
  r.code(400).send({ error: "Check your details and verification." });
const path = "/api/auth";
function send(
  res: FastifyReply,
  result: Awaited<ReturnType<typeof store.login>>,
) {
  if (!result) return reject(res);
  return res
    .setCookie("orbit_refresh", result.refresh, {
      path,
      httpOnly: true,
      sameSite: "strict",
      secure: !config.development,
      maxAge: 2592000,
    })
    .send(result.session);
}
const rate = { config: { rateLimit: { max: 10, timeWindow: 60000 } } };
app.get("/api/health", async () => {
  await redis.ping();
  await db.$client`select 1`;
  return { ready: true };
});
app.get(path + "/options", async () => ({
  authPending: config.authPending,
  development: config.development,
  siteKey: config.siteKey,
  google: config.google,
}));
app.post(path + "/challenge", rate, async (req, res) => {
  if (config.authPending)
    return res.code(503).send({ error: "Sign-in setup pending" });
  const input = Challenge.safeParse(req.body);
  if (!input.success || !(await auth.captcha(input.data.captcha)))
    return invalid(res);
  return (
    (await auth.issue(input.data.phone)) ??
    res
      .code(429)
      .send({ error: "Wait one minute before requesting another code." })
  );
});
app.post(path + "/verify", rate, async (req, res) => {
  if (config.authPending)
    return res.code(503).send({ error: "Sign-in setup pending" });
  const input = Verify.safeParse(req.body);
  if (!input.success) return invalid(res);
  const { phone, code } = input.data;
  if (!(await auth.verify(phone, code))) return reject(res);
  return send(res, await store.login("phone", phone));
});
app.post(path + "/google", rate, async (req, res) => {
  if (config.authPending)
    return res.code(503).send({ error: "Sign-in setup pending" });
  const input = Google.safeParse(req.body);
  if (!input.success || !(await auth.captcha(input.data.captcha)))
    return invalid(res);
  const sub = await auth.google(input.data.credential).catch(() => null);
  if (!sub) return reject(res);
  return send(res, await store.login("google_sub", sub));
});
app.post(path + "/refresh", async (req, res) =>
  send(res, await store.rotate(req.cookies.orbit_refresh ?? "")),
);
app.post(path + "/logout", async (req, res) => {
  await store.revoke(req.cookies.orbit_refresh ?? "");
  return res.clearCookie("orbit_refresh", { path }).send({ ok: true });
});
app.get(
  "/api/users/me",
  async (req, res) =>
    (await store.current(
      req.headers.authorization?.replace(/^Bearer /, "") ?? "",
    )) ?? reject(res),
);
const notifyNotes = gateway(
  app,
  db,
  redis,
  config.origin,
  store.current,
  handle,
  presence,
);
media(app, db, redis, config, store.current);
copilot(app, db, redis, store.current);
pushRoutes(app, db, store.current);
const capsuleTimer = setInterval(
  () =>
    void deliver(db.$client, notifyNotes).catch(() =>
      app.log.warn("Capsules pending"),
    ),
  3000,
);
const notesTimer = setInterval(
  () =>
    void postNotes(db, redis, notifyNotes).catch(() =>
      app.log.warn("Call notes pending"),
    ),
  15000,
);
const callsTimer = setInterval(
  () =>
    void sweep(db.$client).catch(() => app.log.error("Call cleanup failed")),
  5000,
);
app.addHook("onClose", async () => {
  clearInterval(callsTimer);
  clearInterval(notesTimer);
  clearInterval(capsuleTimer);
  redis.disconnect();
  await db.$client.end();
});
for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.once(sig, () => void app.close());
await app.listen({
  host: config.development ? "127.0.0.1" : "0.0.0.0",
  port: Number(process.env.PORT || 4000),
});
