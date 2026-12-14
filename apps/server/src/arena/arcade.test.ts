import { test, expect } from "vitest";
import { games, type Position } from "@orbit/game-engine";
import { PublicBoard, QuizBank } from "@orbit/shared-types";
const pair = ["one", "two"];
function next(s: Position, m: string) {
  return games[s.game].applyMove(s, s.players[s.turn], m);
}
for (const game of [
  "four",
  "climb",
  "carrom",
  "trivia",
  "rummy",
  "teen",
  "tricks",
  "cipher",
  "truth",
  "either",
] as const) {
  test(
    game + " replays through completion with private hands and turn checks",
    () => {
      const rules = games[game];
      let s = rules.setup(
        game === "tricks" ? [...pair, "three", "four"] : pair,
        42,
      );
      for (let i = 0; i < 600 && !s.reason; i++) {
        const actor = s.players[s.turn],
          m = rules.botMove(s, actor, 1)!;
        const view = PublicBoard.parse(rules.getView(s, null));
        expect(view.hand).toEqual([]);
        expect(view.legal).toEqual([]);
        expect(rules.validateMove(s, "outsider", m)).toBe(false);
        expect(rules.validateMove(s, actor, m)).toBe(true);
        const copy = structuredClone(s);
        const changed = next(s, m);
        expect(s).toEqual(copy);
        expect(next(copy, m)).toEqual(changed);
        s = changed;
      }
      expect(s.reason).toBeTruthy();
      expect(rules.isGameOver(s)).toBe(true);
    },
  );
}
test("four checks geometry and full columns", () => {
  const s = games.four.setup(pair, 9);
  expect(["0", "1", "0", "1", "0", "1", "0"].reduce(next, s).winner).toBe(
    "one",
  );
  expect(["0", "0", "0", "0", "0", "0"].reduce(next, s).cells[0]).toBe("2");
  expect(() =>
    next(["0", "0", "0", "0", "0", "0"].reduce(next, s), "0"),
  ).toThrow();
});
test("sketch prompt is private and blank submissions are rejected", () => {
  const s = games.sketch.setup(pair, 3),
    word = s.hands[0][0];
  expect(games.sketch.getView(s, "two").hand).toEqual([]);
  expect(() => next(s, "art" + "0".repeat(36))).toThrow();
  const sent = next(s, "art" + "1".repeat(36));
  expect(sent.cells[0]).toHaveLength(39);
  expect(next(sent, word).reason).toContain("Solved together");
});
test("pocket rummy requires a suited run and separate meld", () => {
  const s = games.rummy.setup(pair, 3);
  s.hands[0] = ["A♣", "2♣", "3♣", "9♣", "9♦", "9♥", "K♣"];
  expect(next(s, "K♣").winner).toBe("one");
});
test("quiz fixtures reject ambiguous answer sets and hide future questions", () => {
  const row = {
    question: "Which one?",
    answers: ["one", "two", "three"],
    correct: 0,
  };
  expect(QuizBank.safeParse(Array(4).fill(row)).success).toBe(true);
  expect(
    QuizBank.safeParse(
      Array(4).fill({ ...row, answers: ["one", "one", "two"] }),
    ).success,
  ).toBe(false);
  const s = games.trivia.setup(pair, 5);
  expect(games.trivia.getView(s, null)).not.toHaveProperty("deck");
});
