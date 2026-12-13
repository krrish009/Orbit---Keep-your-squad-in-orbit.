import { type Context } from "./gateway";
import { writable } from "./rooms";
const key = (user: string) => "active:" + user;
export async function online(ctx: Context, user: string) {
  return (await ctx.redis.zcount(key(user), Date.now(), "+inf")) > 0;
}
export async function presence(
  ctx: Context,
  connection: string,
  active: boolean,
) {
  const { sql, redis, user, notify } = ctx;
  const id = key(user),
    now = Date.now();
  const was = await online(ctx, user);
  await redis.zremrangebyscore(id, 0, now);
  if (active) await redis.zadd(id, now + 65000, connection);
  else await redis.zrem(id, connection);
  await redis.expire(id, 70);
  const live = await online(ctx, user);
  await sql`update users set last_seen=now() where id=${user}`;
  if (live !== was) {
    const peers =
      await sql`select case when user_id=${user} then friend_id else user_id end id from friendships where status='accepted' and ${user} in(user_id,friend_id)`;
    notify(
      peers.map((r) => r.id),
      "presence:update",
    );
  }
}
export async function contacts(ctx: Context) {
  const { user, sql } = ctx;
  const rows =
    await sql`select p.*,case when f.status='accepted' then 'accepted' when f.user_id=${user} then 'outgoing' else 'incoming' end status,case when f.status='accepted' then u.last_seen::text end as last
 from friendships f join public_profiles p on p.id=case when f.user_id=${user} then f.friend_id else f.user_id end join users u on u.id=p.id
 where ${user} in(f.user_id,f.friend_id) and f.status<>'blocked' order by p.name`;
  return Promise.all(
    rows.map(async (r) => ({
      ...r,
      online: r.status === "accepted" && (await online(ctx, r.id)),
    })),
  );
}
export async function typing(ctx: Context, room: string, active: boolean) {
  const ids = await writable(ctx, room);
  const key = "typing:" + room + ":" + ctx.user;
  if (active) await ctx.redis.set(key, "1", "EX", 5);
  else await ctx.redis.del(key);
  ctx.notify(
    ids.filter((id) => id !== ctx.user),
    active ? "typing:start" : "typing:stop",
    room,
  );
}
