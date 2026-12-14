import { test, expect } from "vitest";
import { games, type Position } from "@orbit/game-engine";
import { stockfish } from "./bot";
import { elapsed } from "./play";
const pair = ["one", "two"];
const next = (s: Position, m: string) =>
  games[s.game].applyMove(s, s.players[s.turn], m);
test("grid blocks and completes lines without mutating previous states", () => {
  const start = games.grid.setup(pair, 1);
  expect(games.grid.validateMove(start, "two", "1")).toBe(false);
  const board = ["0", "4", "1"].reduce(next, start);
  expect(games.grid.botMove(board, "two", 1)).toBe("2");
  expect(start.cells[0]).toBe("");
  const result = next(next(board, "5"), "2");
  expect(result.winner).toBe("one");
  expect(() => next(result, "6")).toThrow();
  expect(
    ["0", "1", "2", "4", "3", "5", "7", "6", "8"].reduce(next, start).reason,
  ).toBe("Draw");
});
test("Ludo launches on six, protects stars, captures, and requires exact home", () => {
  const s = games.ludo.setup(pair, 8);
  s.rolling = false;
  s.die = 5;
  expect(games.ludo.validateMove(s, "one", "0")).toBe(false);
  s.die = 6;
  expect(next(s, "0").pieces[0][0]).toBe(0);
  s.pieces[0][0] = 1;
  s.pieces[1][0] = 33;
  const taken = next(s, "0");
  expect(taken.pieces[1][0]).toBe(-1);
  expect(taken.turn).toBe(0);
  s.pieces[0][0] = 2;
  s.pieces[1][0] = 34;
  expect(next(s, "0").pieces[1][0]).toBe(34);
  s.pieces[0] = [52, 57, 57, 57];
  expect(() => next(s, "0")).toThrow();
  s.die = 5;
  expect(next(s, "0").winner).toBe("one");
});
test("seeded four-player replay keeps positions bounded", () => {
  let s = games.ludo.setup([...pair, "three", "four"], 42);
  for (let i = 0; i < 1100 && !s.reason; i++) {
    const m = games.ludo.botMove(s, s.players[s.turn], 1)!;
    const copy = structuredClone(s);
    s = next(s, m);
    expect(next(copy, m)).toEqual(s);
    expect(s.pieces.flat().every((x) => x >= -1 && x <= 57)).toBe(true);
  }
  expect(s.winner).toBe("four");
});
test("chess rejects illegal moves and resolves mate, clock and engine response", async () => {
  const s = games.chess.setup(pair, 9);
  expect(() => next(s, "e2e5")).toThrow();
  expect(["f2f3", "e7e5", "g2g4", "d8h4"].reduce(next, s).reason).toBe(
    "Checkmate",
  );
  const after = next(s, "e2e4");
  expect(
    games.chess.validateMove(after, "two", await stockfish(after.moves)),
  ).toBe(true);
  expect(
    elapsed(
      {
        id: "test",
        room: "demo",
        game: "chess",
        level: "human",
        players: pair,
        seats: 2,
        reason: "",
        status: "playing",
        winner: null,
        seq: 0,
        position: s,
        updated: 0,
      },
      300001,
    ),
  ).toBe(true);
  expect(s.winner).toBe("two");
});
test("Prism conserves the deck and each player sees only their own cards", () => {
  let s = games.prism.setup([...pair, "three"], 42);
  for (let i = 0; i < 200 && !s.reason; i++) {
    const view = games.prism.getView(s, null);
    expect(view.hand).toEqual([]);
    expect(view.legal).toEqual([]);
    expect(view).not.toHaveProperty("deck");
    const actor = s.players[s.turn];
    expect(games.prism.getView(s, actor).hand).toHaveLength(
      s.hands[s.turn].length,
    );
    s = next(s, games.prism.botMove(s, actor, 1)!);
    expect(new Set([...s.hands.flat(), ...s.deck, ...s.discard]).size).toBe(32);
  }
  expect(s.reason).toBeTruthy();
});
