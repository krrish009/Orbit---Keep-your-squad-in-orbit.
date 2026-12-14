import { games, loadQuiz } from "@orbit/game-engine";
import type { Action } from "@orbit/shared-types";
import { Rejected, type Context } from "../chat/gateway";
import { finish, type Session } from "./store";
import { reply } from "./bot";
type Input = Extract<
  Action,
  { op: "game:join" | "game:leave" | "game:move" | "game:state" }
>;
export function elapsed(s: Session, now: number) {
  const p = s.position;
  if (s.status !== "playing" || !p || s.game !== "chess") return false;
  p.clocks[p.turn] = Math.max(
    0,
    p.clocks[p.turn] - Math.max(0, now - s.updated),
  );
  if (p.clocks[p.turn] > 0) return false;
  p.reason = "Time expired";
  p.winner = p.players[1 - p.turn];
  return true;
}
export async function play(ctx: Context, a: Input, ids: string[]) {
  const { sql, user, notify } = ctx;
  const result = await sql.begin(async (tx) => {
    const [row] =
      await tx`select state,seed from game_sessions where id=${a.id} and conversation_id=${a.room} for update`;
    if (!row) throw new Rejected("Match unavailable.");
    const s: Session = row.state;
    if (s.status === "finished") return { s, changed: false };
    const members =
      await tx`select user_id from conversation_members where conversation_id=${s.room}`;
    if (!members.some((m) => m.user_id === user))
      throw new Rejected("Not a member.");
    const removed = s.players.some(
      (p) => p !== "bot" && !members.some((m) => m.user_id === p),
    );
    const rules = games[s.game];
    async function log(actor: string, move: string) {
      s.seq++;
      await tx`insert into game_moves(session_id,seq,actor,move) values(${s.id},${s.seq},${actor === "bot" ? null : actor},${JSON.stringify({ actor, move, clocks: s.position?.clocks })}::jsonb)`;
    }
    if (removed) {
      s.reason = "Player left the room";
      await log(user, "cancel");
    } else if (elapsed(s, Date.now()))
      await log(s.players[s.position!.turn], "timeout");
    else if (a.op === "game:state") return { s, changed: false };
    else if (a.op === "game:join") {
      if (s.players.includes(user)) return { s, changed: false };
      if (s.status !== "waiting")
        throw new Rejected("All seats taken. Watch instead.");
      await tx`insert into game_players values(${s.id},${user},${s.players.length})`;
      s.players.push(user);
      if (s.players.length === s.seats) {
        s.status = "playing";
        s.position = rules.setup(s.players, Number(row.seed));
        if (s.questions) loadQuiz(s.position, s.questions);
      }
      await log(user, "join");
    } else if (a.op === "game:leave") {
      if (!s.players.includes(user))
        throw new Rejected("Spectators cannot end games.");
      s.reason = s.status === "playing" ? "Resigned" : "Cancelled";
      if (s.status === "playing" && s.players.length === 2)
        s.winner = s.players.find((p) => p !== user) ?? null;
      await log(user, "leave");
    } else {
      if (
        !s.position ||
        s.seq !== a.seq ||
        !rules.validateMove(s.position, user, a.move)
      )
        throw new Rejected("Move unavailable. Check the turn and try again.");
      s.position = rules.applyMove(s.position, user, a.move);
      await log(user, a.move);
      while (!s.position.reason && s.players[s.position.turn] === "bot") {
        const start = Date.now();
        const m = await reply(s.position, s.level === "hard");
        if (s.game === "chess") {
          s.updated = start;
          if (elapsed(s, Date.now())) {
            await log("bot", "timeout");
            break;
          }
        }
        s.position = rules.applyMove(s.position, "bot", m);
        await log("bot", m);
      }
    }
    const complete = !!(s.reason || s.position?.reason);
    if (complete) await finish(tx, s);
    s.updated = Date.now();
    await tx`update game_sessions set updated_at=now(),revision=${s.seq},state=${JSON.stringify(s)}::jsonb,finished_at=case when ${complete} then now() end where id=${s.id}`;
    return { s, changed: true };
  });
  const { s, changed } = result;
  if (changed) {
    await ctx.redis.set(
      "arena:" + s.id + ":" + s.seq,
      JSON.stringify(s),
      "EX",
      1800,
    );
    notify(ids, s.status === "finished" ? "game:over" : "game:state", s.room);
    if (s.status === "finished") notify(ids, "message:new", s.room);
  }
  return s;
}
