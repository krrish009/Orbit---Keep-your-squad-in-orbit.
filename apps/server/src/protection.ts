import { Protection, flagged, type Action } from "@orbit/shared-types";
import { type Context, Rejected } from "./chat/gateway";
export async function protect(
  { sql, user }: Context,
  a: Extract<Action, { op: "protect" }>,
) {
  if (a.settings)
    await sql`update users set safe_mode=${a.settings.safe}, minutes=${a.settings.minutes} where id=${user}`;
  const [row] =
    await sql`select safe_mode as safe,minutes,(select count(*)::int from play_ticks where user_id=${user} and day=(now() at time zone 'UTC')::date) used from users where id=${user}`;
  return Protection.parse(row);
}
export async function limits(ctx: Context, a: Action) {
  const play =
    a.op === "game:create" ||
    a.op === "game:join" ||
    a.op === "game:move" ||
    a.op === "game:state";
  const text =
    a.op === "message:send" ||
    a.op === "edit" ||
    (a.op === "world" && a.action === "seal")
      ? a.body
      : "";
  if (!play && !text) return;
  const { sql, user } = ctx;
  const [u] = await sql`select safe_mode,minutes from users where id=${user}`;
  if (!u?.safe_mode) return;
  if (flagged(text))
    throw new Rejected("Safe mode paused this message. Try calmer wording.");
  if (!play) return;
  if (a.op === "game:create" && (a.ai || a.game === "teen"))
    throw new Rejected("This mode is unavailable in safe mode.");
  if (a.op !== "game:create") {
    const [r] =
      await sql`select game,state->>'status' status,state->'players' players from game_sessions where id=${a.id} and conversation_id=${a.room}`;
    if (!r || r.status === "finished") return;
    if (r.game === "teen")
      throw new Rejected("This game is unavailable in safe mode.");
    if (
      a.op === "game:state" &&
      (r.status !== "playing" || !r.players.includes(user))
    )
      return;
  }
  const [count] =
    await sql`with tick as (select (now() at time zone 'UTC')::date as today,floor(extract(epoch from now())/60)::int as bucket), added as (insert into play_ticks select ${user},today,bucket from tick on conflict do nothing returning 1) select count(*)::int+(select count(*)::int from added) used from play_ticks,tick where user_id=${user} and day=today`;
  if (count.used > u.minutes)
    throw new Rejected("Daily play time reached. Resets at midnight UTC.");
}
