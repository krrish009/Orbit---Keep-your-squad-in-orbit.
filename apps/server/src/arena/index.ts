import { games } from "@orbit/game-engine";
import { Lobby, Match, type Action } from "@orbit/shared-types";
import { Rejected, type Context } from "../chat/gateway";
import { audience, writable } from "../chat/rooms";
import { create, summary, type Session } from "./store";
import { play } from "./play";
type ArenaAction = Extract<Action, { op: `game:${string}` }>;
export async function arena(ctx: Context, a: ArenaAction) {
  if (a.op === "game:practice") {
    const { sql, user } = ctx;
    return sql.begin(async (tx) => {
      const key = "practice:" + user;
      const [space] =
        await tx`insert into conversations(kind,title,dm_key) values('world','Solo practice',${key}) on conflict(dm_key) do update set title=excluded.title returning id`;
      await tx`insert into conversation_members(conversation_id,user_id) values(${space.id},${user}) on conflict do nothing`;
      return space.id;
    });
  }
  if (a.op === "game:create") return create(ctx, a);
  const { sql, redis, user } = ctx;
  const ids = await (
    a.op === "game:join" || a.op === "game:move" ? writable : audience
  )(ctx, a.room);
  if (a.op === "game:list") {
    const rows =
      await sql`select state from game_sessions where conversation_id=${a.room} order by finished_at is null desc,updated_at desc limit 100`;
    const leaders =
      await sql`select user_id as id,game,score::float8 wins from leaderboards where conversation_id=${a.room} order by score desc`;
    const [progress] =
      await sql`select xp::float8 xp from user_progress where user_id=${user}`;
    return Lobby.parse({
      matches: rows.map((r) => summary(r.state)),
      leaders,
      xp: progress?.xp ?? 0,
    });
  }
  const key = "cheers:" + a.id;
  if (a.op === "game:react") {
    const [row] =
      await sql`select id from game_sessions where id=${a.id} and conversation_id=${a.room}`;
    if (!row) throw new Rejected("Match unavailable.");
    await redis
      .multi()
      .lpush(key, JSON.stringify({ user, at: Date.now(), icon: a.icon }))
      .ltrim(key, 0, 4)
      .expire(key, 4)
      .exec();
    ctx.notify(ids, "game:state", a.room);
    return null;
  }
  let s: Session | undefined;
  if (a.op === "game:state") {
    const [row] =
      await sql`select revision from game_sessions where id=${a.id} and conversation_id=${a.room}`;
    if (!row) throw new Rejected("Match unavailable.");
    const cached = await redis.get("arena:" + a.id + ":" + row.revision);
    if (cached) {
      const prior: Session = JSON.parse(cached);
      if (
        prior.game !== "chess" &&
        prior.players.every((p) => p === "bot" || ids.includes(p))
      )
        s = prior;
    }
  }
  s ??= await play(ctx, a, ids);
  const reactions = (await redis.lrange(key, 0, 4)).map((raw) =>
    JSON.parse(raw),
  );
  const board = s.position
    ? games[s.game].getView(s.position, s.status === "finished" ? null : user)
    : null;
  return Match.parse({ ...summary(s), board, reactions });
}
