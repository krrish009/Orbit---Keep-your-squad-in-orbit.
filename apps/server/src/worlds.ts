import { randomUUID } from "node:crypto";
import { AccessToken, TrackSource } from "livekit-server-sdk";
import {
  Move,
  Nearby,
  SharedSpace,
  Space,
  styles,
  type WorldInput,
} from "@orbit/shared-types";
import { credentials } from "./calls/provider";
import { writable } from "./chat/rooms";
import { Rejected, type Context } from "./chat/gateway";
import type { Database } from "./database";

export async function deliver(
  sql: Database["$client"],
  notify: (ids: string[], room: string, user: string) => void,
) {
  const rows = await sql.begin(async (tx) => {
    const due =
      await tx`delete from capsules where id in (select id from capsules where due<=now() order by due limit 40 for update skip locked) returning *`;
    for (const row of due)
      await tx`insert into messages(conversation_id,sender_id,type,payload,client_msg_id) values(${row.room},${row.author},'text',${JSON.stringify({ text: "💌 Time capsule · " + row.body })}::jsonb,${randomUUID()})`;
    return due;
  });
  for (const r of rows) {
    const members =
      await sql`select user_id from conversation_members where conversation_id=${r.room}`;
    notify(
      members.map((m) => m.user_id),
      r.room,
      r.author,
    );
  }
}
export async function move(ctx: Context, a: ReturnType<typeof Move.parse>) {
  const ids = await writable(ctx, a.room);
  const { user, redis } = ctx,
    key = "sector:" + a.room;
  const keys = ids.map((id) => key + ":" + id);
  const style = (await redis.get("style:" + user)) ?? "Comet";
  await redis.set(
    key + ":" + user,
    JSON.stringify({ x: a.x, y: a.y, style }),
    "EX",
    4,
  );
  const positions = await redis.mget(...keys);
  const bin = (x: number) => Math.floor(x / 24);
  return Nearby.parse(
    positions.flatMap((p, i) => {
      if (!p) return [];
      const { x, y, style } = JSON.parse(p);
      const near =
        Math.abs(bin(x) - bin(a.x)) <= 1 &&
        Math.abs(bin(y) - bin(a.y)) <= 1 &&
        Math.hypot(x - a.x, y - a.y) <= 24;
      return [{ x, y, id: ids[i], near, style }];
    }),
  );
}
export async function world(ctx: Context, a: WorldInput) {
  const { user, sql, redis } = ctx,
    room = a.room;
  await writable(ctx, room);
  if (a.action === "voice") {
    const { key, secret, url } = credentials();
    const token = new AccessToken(key, secret, { identity: user, ttl: 60 });
    token.addGrant({
      room: "sector-" + room,
      roomJoin: true,
      canPublish: true,
      canPublishSources: [TrackSource.MICROPHONE],
      canSubscribe: true,
      canPublishData: false,
    });
    return { url, token: await token.toJwt() };
  }
  const result = await sql.begin(async (tx) => {
    if (a.action === "join") {
      await tx`insert into worlds(conversation_id,scene) values(${room},'Café') on conflict do nothing`;
      await tx`insert into user_progress(user_id,xp,streak,last_active) values(${user},10,1,(now() at time zone 'UTC')::date) on conflict(user_id) do update set xp=user_progress.xp+10,streak=case when user_progress.last_active=excluded.last_active-1 then user_progress.streak+1 else 1 end,last_active=excluded.last_active where user_progress.last_active is distinct from excluded.last_active`;
    }
    const [w] =
      await tx`select * from worlds where conversation_id=${room} for update`;
    if (!w) throw new Rejected("Enter Worlds first.");
    const [p] =
      await tx`select xp::float8 xp,streak,style from user_progress where user_id=${user}`;
    if (!p) throw new Rejected("Enter Worlds first.");
    const s = SharedSpace.parse(w.shared),
      now = Date.now();
    if (a.action === "style") {
      if (p.xp < styles[a.style])
        throw new Rejected("Earn more XP to unlock this trail.");
      p.style = a.style;
      await tx`update user_progress set style=${a.style} where user_id=${user}`;
    }
    if (a.action === "scene") w.scene = a.scene;
    if (a.action === "add") {
      if (s.queue.length >= 30) throw new Rejected("Remove a title first.");
      s.queue.push({ ...a.clip, id: randomUUID(), votes: [] });
    }
    if (a.action === "vote" || a.action === "remove" || a.action === "clock") {
      const item = s.queue.find((t) => t.id === a.track);
      if (!item) throw new Rejected("Title unavailable.");
      if (a.action === "vote")
        item.votes = item.votes.includes(user)
          ? item.votes.filter((id) => id !== user)
          : [...item.votes, user];
      if (a.action === "remove") {
        s.queue = s.queue.filter((t) => t !== item);
        if (s.clock?.track === a.track) s.clock = null;
      }
      if (a.action === "clock")
        s.clock = {
          track: a.track,
          playing: a.playing,
          seconds: a.seconds,
          at: now,
        };
    }
    if (a.action === "clear") s.lines = [];
    if (a.action === "draw") s.lines = [...s.lines.slice(-59), a.line];
    if (a.action === "seal") {
      if (a.at <= now || a.at > now + 366 * 86400000)
        throw new Rejected("Choose a future time within one year.");
      const [n] =
        await tx`select count(*)::int n from capsules where author=${user} and room=${room}`;
      if (n.n >= 20) throw new Rejected("You have 20 pending capsules.");
      await tx`insert into capsules values(${a.key},${room},${user},${a.body},${new Date(a.at).toISOString()}::timestamptz) on conflict do nothing`;
    }
    if (!["join", "read", "seal", "style"].includes(a.action))
      await tx`update worlds set scene=${w.scene},shared=${JSON.stringify(s)}::jsonb where id=${w.id}`;
    const pending =
      await tx`select extract(epoch from due)::float8*1000 due from capsules where author=${user} and room=${room} order by due`;
    return Space.parse({
      ...s,
      ...p,
      scene: w.scene,
      now,
      pending: pending.map((r) => +r.due),
    });
  });
  if (a.action === "join" || a.action === "style")
    await redis.set("style:" + user, result.style, "EX", 86400);
  return result;
}
