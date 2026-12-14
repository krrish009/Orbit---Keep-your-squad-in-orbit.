import type { Database } from "../database";
import { Rejected, type Context } from "../chat/gateway";
import { closeMedia } from "./provider";
type Pool = Database["$client"];
export function release(id: string, user?: string) {
  void closeMedia(id, user).catch(() =>
    console.warn("LiveKit cleanup unavailable or room already closed"),
  );
}
export async function leave(
  sql: Pool,
  id: string,
  user: string,
  decline = false,
) {
  const result = await sql.begin(async (tx) => {
    const [call] =
      await tx`select conversation_id,answered_at from calls where id=${id} and ended_at is null for update`;
    if (!call) return null;
    const changed = decline
      ? await tx`update call_participants set declined_at=now() where call_id=${id} and user_id=${user} and joined_at is null returning user_id`
      : await tx`update call_participants set left_at=now(),consented_at=null where call_id=${id} and user_id=${user} and joined_at is not null and left_at is null returning user_id`;
    if (!changed.length) return null;
    const participants =
      await tx`select user_id,joined_at,left_at,declined_at from call_participants where call_id=${id}`;
    const active = participants.filter((p) => p.joined_at && !p.left_at).length;
    const waiting = participants.some((p) => !p.joined_at && !p.declined_at);
    const ended =
      active === 0 || (active === 1 && (!!call.answered_at || !waiting));
    if (ended) {
      const outcome = call.answered_at
        ? "ended"
        : decline
          ? "declined"
          : "cancelled";
      await tx`update calls set ended_at=now(),outcome=${outcome} where id=${id}`;
      await tx`update call_participants set left_at=now(),consented_at=null where call_id=${id} and joined_at is not null and left_at is null`;
    }
    return {
      ended,
      room: String(call.conversation_id),
      ids: participants.map((p) => String(p.user_id)),
    };
  });
  if (result && (result.ended || !decline))
    release(id, result.ended ? undefined : user);
  return result;
}
export async function end(ctx: Context, id: string, decline: boolean) {
  const result = await leave(ctx.sql, id, ctx.user, decline);
  if (result) ctx.notify(result.ids, "call:end", result.room);
}
export async function heartbeat(ctx: Context, id: string) {
  const [active] =
    await ctx.sql`update call_participants p set seen_at=now() from calls c join conversation_members m on m.conversation_id=c.conversation_id where p.call_id=c.id and c.id=${id} and p.user_id=${ctx.user} and m.user_id=p.user_id and c.ended_at is null and p.left_at is null and p.joined_at is not null returning c.id`;
  if (!active) throw new Rejected("Call has ended.");
  return true;
}
export async function sweep(sql: Pool) {
  const missed =
    await sql`update calls set outcome='missed',ended_at=now() where ended_at is null and answered_at is null and started_at<now()-interval '45 seconds' returning id`;
  for (const row of missed) {
    await sql`update call_participants set left_at=now(),consented_at=null where call_id=${row.id} and joined_at is not null and left_at is null`;
    release(row.id);
  }
  const stale =
    await sql`select p.call_id,p.user_id from call_participants p join calls c on c.id=p.call_id where c.ended_at is null and p.left_at is null and p.seen_at<now()-interval '90 seconds'`;
  for (const row of stale) await leave(sql, row.call_id, row.user_id);
}

export async function revokeMembership(
  ctx: Context,
  room: string,
  user: string,
) {
  const [row] =
    await ctx.sql`select c.id,p.joined_at from calls c join call_participants p on p.call_id=c.id where c.ended_at is null and c.conversation_id=${room} and p.user_id=${user}`;
  if (!row) return;
  const result = await leave(ctx.sql, row.id, user, !row.joined_at);
  if (result) ctx.notify(result.ids, "call:end", room);
}
