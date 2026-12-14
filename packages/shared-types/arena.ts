import { z } from "zod";
export const titles = {
  teen: "Teen Patti",
  rummy: "Pocket Rummy",
  tricks: "Call Break",
  carrom: "Carrom",
  climb: "Snakes & Ladders",
  four: "Gravity Four",
  sketch: "Pixel Sketch",
  cipher: "Five Signals",
  trivia: "Trivia",
  truth: "Truth or Dare",
  either: "Would You Rather",
  grid: "Tic-Tac-Toe",
  ludo: "Ludo",
  chess: "Chess",
  prism: "Prism Relay",
};
export const Game = z.enum([
  "grid",
  "ludo",
  "chess",
  "prism",
  "teen",
  "rummy",
  "tricks",
  "carrom",
  "climb",
  "four",
  "sketch",
  "cipher",
  "trivia",
  "truth",
  "either",
]);
export const Difficulty = z.enum(["human", "easy", "hard"]);
const id = z.uuid(),
  session = { room: id, id },
  move = z.string().min(1).max(40);
export const arenaCommands = [
  z.object({ op: z.literal("game:practice") }),
  z.object({
    op: z.literal("game:create"),
    room: id,
    game: Game,
    ai: z.boolean().optional(),
    level: Difficulty,
    seats: z.number().int().min(2).max(4),
  }),
  z.object({ op: z.literal("game:list"), room: id }),
  z.object({ op: z.literal("game:join"), ...session }),
  z.object({ op: z.literal("game:state"), ...session }),
  z.object({ op: z.literal("game:leave"), ...session }),
  z.object({
    op: z.literal("game:move"),
    ...session,
    seq: z.number().int().nonnegative(),
    move,
  }),
  z.object({
    op: z.literal("game:react"),
    ...session,
    icon: z.enum(["👏", "🔥", "💫", "❤️"]),
  }),
] as const;
export const Summary = z.object({
  id,
  room: id,
  game: Game,
  level: Difficulty,
  seats: z.number(),
  players: z.array(z.string()),
  status: z.enum(["waiting", "playing", "finished"]),
  winner: z.string().nullable(),
  reason: z.string(),
  seq: z.number(),
  updated: z.number(),
});
export const PublicBoard = z.object({
  turn: z.number(),
  legal: z.array(move),
  cells: z.array(z.string()),
  pieces: z.array(z.array(z.number())),
  die: z.number(),
  rolling: z.boolean(),
  rollId: z.number(),
  notice: z.string(),
  top: z.string(),
  hand: z.array(z.string()),
  counts: z.array(z.number()),
  evaluation: z.number(),
  clocks: z.array(z.number()),
  last: z.string(),
});
export const Match = Summary.extend({
  board: PublicBoard.nullable(),
  reactions: z.array(z.object({ icon: z.string(), user: id, at: z.number() })),
});
export const Lobby = z.object({
  matches: z.array(Summary),
  leaders: z.array(z.object({ id, game: Game, wins: z.number() })),
  xp: z.number(),
});
export type Slug = z.infer<typeof Game>;
export type Level = z.infer<typeof Difficulty>;
export type MatchView = z.infer<typeof Match>;
export type Overview = z.infer<typeof Lobby>;
export type Board = z.infer<typeof PublicBoard>;
export const QuizBank = z
  .array(
    z.object({
      question: z.string().trim().min(5).max(155),
      answers: z
        .array(z.string().trim().min(1).max(50))
        .length(3)
        .refine((v) => new Set(v).size === 3),
      correct: z.number().int().min(0).max(2),
    }),
  )
  .length(4);
