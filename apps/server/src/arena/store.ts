import { randomInt, randomUUID } from "node:crypto";
import type { TransactionSql } from "postgres";
import { quiz } from "./quiz";
import { games, loadQuiz, type Quiz, type Position } from "@orbit/game-engine";
import { titles, type Action, type MatchView } from "@orbit/shared-types";
import { Rejected, type Context } from "../chat/gateway";
import { writable } from "../chat/rooms";
type Tx = TransactionSql;
export type Session = Omit<MatchView, "board" | "reactions"> & {
  position: Position | null;
  questions?: Quiz[];
};
export function summary(s: Session) {
  const { position, questions, ...rest } = s;
  void questions;
  return {
    ...rest,
    winner: position?.winner ?? s.winner,
    reason: position?.reason || s.reason,
  };
}
export async function post(tx: Tx, s: Session, author: string, text: string) {
  await tx`insert into messages(conversation_id,sender_id,type,payload,client_msg_id) values(${s.room},${author},'game',${JSON.stringify({ text, game: s.id })}::jsonb,${randomUUID()})`;
}
export async function create(
  ctx: Context,
  a: Extract<Action, { op: "game:create" }>,
) {
  const ids = await writable(ctx, a.room);
  if (
    (!["tricks", "ludo", "prism", "truth", "either"].includes(a.game) ||
      a.level !== "human") &&
    a.seats !== 2
  )
    throw new Rejected("Choose two seats.");
  if (a.level === "human" && ids.length < a.seats)
    throw new Rejected("Choose fewer seats or invite more people.");
  if (["truth", "either", "sketch"].includes(a.game) && a.level !== "human")
    throw new Rejected("Choose squad play.");
  const seed = randomInt(1, 2147483647),
    players = [ctx.user];
  if (a.level !== "human") players.push("bot");
  const started = players.length === a.seats;
  const s: Session = {
    id: randomUUID(),
    room: a.room,
    game: a.game,
    level: a.level,
    seats: a.seats,
    players,
    status: started ? "playing" : "waiting",
    winner: null,
    reason: "",
    seq: 0,
    updated: Date.now(),
    position: started ? games[a.game].setup(players, seed) : null,
  };
  if (a.game === "trivia" && a.ai) {
    s.questions = await quiz(ctx, seed);
    if (s.position) loadQuiz(s.position, s.questions);
  }
  await ctx.sql.begin(async (tx) => {
    await tx`select id from conversations where id=${s.room} for update`;
    const [member] =
      await tx`select 1 from conversation_members where user_id=${ctx.user} and conversation_id=${s.room}`;
    if (!member) throw new Rejected("Room unavailable.");
    const [row] =
      await tx`select count(*)::int n from game_sessions where conversation_id=${s.room} and finished_at is null and state->'players'->>0=${ctx.user}`;
    if (row.n >= 10)
      throw new Rejected("Finish or close an existing match first.");
    await tx`insert into game_sessions(id,conversation_id,game,seed,state) values(${s.id},${s.room},${s.game},${seed},${JSON.stringify(s)}::jsonb)`;
    await tx`insert into game_players values(${s.id},${ctx.user},0)`;
    await post(
      tx,
      s,
      ctx.user,
      titles[s.game] + (started ? " · Bot challenge" : " · Seats open"),
    );
  });
  ctx.notify(ids, "message:new", a.room);
  ctx.notify(ids, "game:create", a.room);
  return s.id;
}
export async function finish(tx: Tx, s: Session) {
  s.status = "finished";
  s.winner = s.position?.winner ?? s.winner;
  s.reason = s.position?.reason || s.reason;
  if (s.winner && s.winner !== "bot") {
    if (s.level === "human")
      await tx`insert into leaderboards(conversation_id,game,user_id,score) values(${s.room},${s.game},${s.winner},1) on conflict(conversation_id,game,user_id) do update set score=leaderboards.score+1`;
    await tx`insert into user_progress(user_id,xp) values(${s.winner},${s.level === "human" ? 25 : 5}) on conflict(user_id) do update set xp=user_progress.xp+excluded.xp`;
  }
  const [player] =
    await tx`select name from users where id=${s.winner && s.winner !== "bot" ? s.winner : s.players[0]}`;
  const result = s.winner
    ? (s.winner === "bot" ? "Bot" : (player?.name ?? "Player")) + " won"
    : s.reason;
  await post(tx, s, s.players[0], titles[s.game] + " · " + result);
}
