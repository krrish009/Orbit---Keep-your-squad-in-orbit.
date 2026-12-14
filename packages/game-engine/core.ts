import type { Board, Slug } from "@orbit/shared-types";
import type { GameDefinition } from "./index";
export interface Position {
  game: Slug;
  players: string[];
  turn: number;
  seed: number;
  winner: string | null;
  reason: string;
  notice: string;
  last: string;
  cells: string[];
  pieces: number[][];
  die: number;
  rolling: boolean;
  rollId: number;
  hands: string[][];
  deck: string[];
  discard: string[];
  passes: number;
  moves: string[];
  clocks: number[];
  evaluation: number;
}
export function initial(
  game: Slug,
  players: readonly string[],
  seed: number,
): Position {
  if (
    players.length < 2 ||
    players.length >
      (["tricks", "ludo", "prism", "truth", "either"].includes(game) ? 4 : 2) ||
    new Set(players).size !== players.length
  )
    throw Error("Invalid seats");
  return {
    game,
    players: [...players],
    turn: 0,
    seed: seed >>> 0,
    winner: null,
    reason: "",
    notice: "",
    last: "",
    cells: [],
    pieces: [],
    die: 0,
    rolling: true,
    rollId: 0,
    hands: [],
    deck: [],
    discard: [],
    passes: 0,
    moves: [],
    clocks: [],
    evaluation: 0,
  };
}
export function random(s: Position, n: number) {
  s.seed = (s.seed + 0x6d2b79f5) >>> 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
}
export function advance(s: Position, n = 1) {
  s.turn = (s.turn + n) % s.players.length;
}
export function win(s: Position, reason: string) {
  s.reason = reason;
  s.winner = s.players[s.turn];
}
export type Rules = GameDefinition<Position, string, Board>;
export function define(
  game: Slug,
  init: (s: Position) => void,
  legal: (s: Position) => string[],
  play: (s: Position, m: string) => void,
  best: (s: Position, moves: string[]) => string,
): Rules {
  const options = (s: Position, actor: string | null) =>
    !s.reason && actor === s.players[s.turn] ? legal(s) : [];
  return {
    setup(players, seed) {
      const s = initial(game, players, seed);
      init(s);
      return s;
    },
    validateMove: (s, actor, m) => options(s, actor).includes(m),
    applyMove(s, actor, m) {
      if (!options(s, actor).includes(m)) throw Error("Illegal move");
      const next: Position = structuredClone(s);
      next.notice = "";
      next.last = m;
      play(next, m);
      return next;
    },
    getView(s, viewer) {
      return {
        turn: s.turn,
        legal: options(s, viewer),
        cells: s.cells,
        pieces: s.pieces,
        die: s.die,
        rolling: s.rolling,
        rollId: s.rollId,
        notice: s.notice,
        last: s.last,
        top: s.discard.at(-1) ?? "",
        hand: s.hands[s.players.indexOf(viewer ?? "")] ?? [],
        counts: s.hands.map((h) => h.length),
        clocks: s.clocks,
        evaluation: s.evaluation,
      };
    },
    isGameOver: (s) => !!s.reason,
    botMove(s, actor, difficulty) {
      const choices = options(s, actor);
      if (!choices.length) return null;
      return difficulty
        ? best(s, choices)
        : choices[random({ ...s }, choices.length)];
    },
  };
}
