import webpush from "web-push";
import type { FastifyInstance } from "fastify";
import { Push, type User } from "@orbit/shared-types";
import type { Database } from "../database";
import type { Context } from "./gateway";
import { online } from "./presence";
const {
  VAPID_PUBLIC_KEY: pub,
  VAPID_PRIVATE_KEY: priv,
  VAPID_SUBJECT: subject,
} = process.env;
export function pushRoutes(
  app: FastifyInstance,
  db: Database,
  current: (token: string) => Promise<User | null>,
) {
  if (pub && priv && subject) webpush.setVapidDetails(subject, pub, priv);
  app.get("/api/push", async () => ({
    key: pub && priv && subject ? pub : null,
  }));
  app.post("/api/push", async (req, res) => {
    const user = await current(req.headers.authorization?.slice(7) ?? "");
    if (!user) return res.code(401).send();
    const data = Push.safeParse(req.body);
    if (!data.success || !pub || !priv || !subject) return res.code(400).send();
    const { endpoint, keys, remove } = data.data;
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      ![
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
      ].includes(url.hostname)
    )
      return res.code(400).send();
    if (remove)
      await db.$client`delete from push_devices where endpoint=${endpoint} and user_id=${user.id}`;
    else
      await db.$client`insert into push_devices(endpoint,user_id,keys_json) values(${endpoint},${user.id},${JSON.stringify(keys)}::jsonb) on conflict(endpoint) do update set user_id=excluded.user_id,keys_json=excluded.keys_json`;
    return { ok: true };
  });
}
export async function push(ctx: Context, room: string) {
  if (!pub || !priv || !subject) return;
  const rows =
    await ctx.sql`select d.* from push_devices d join conversation_members c using(user_id) where c.conversation_id=${room} and d.user_id<>${ctx.user}`;
  await Promise.all(
    rows.map(async (r) => {
      if (await online(ctx, r.user_id)) return;
      try {
        await webpush.sendNotification(
          { endpoint: r.endpoint, keys: r.keys_json },
          "New message in Comms",
          { TTL: 600, timeout: 5000 },
        );
      } catch (e) {
        if (
          e instanceof webpush.WebPushError &&
          [404, 410].includes(e.statusCode)
        )
          await ctx.sql`delete from push_devices where endpoint=${r.endpoint}`;
      }
    }),
  );
}
