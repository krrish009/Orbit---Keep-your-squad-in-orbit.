import { define, advance, win } from "./core";
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
function won(c: string[]) {
  return lines.some(([a, b, d]) => c[a] && c[a] === c[b] && c[a] === c[d]);
}
function score(c: string[], turn: number, depth: number): number {
  if (won(c)) return depth - 10;
  if (!c.includes("")) return 0;
  return Math.max(
    ...c.map((x, i) =>
      x
        ? -20
        : -score(
            c.map((v, j) => (j === i ? "XO"[turn] : v)),
            1 - turn,
            depth + 1,
          ),
    ),
  );
}
export const grid = define(
  "grid",
  (s) => {
    s.cells = Array(9).fill("");
  },
  (s) => s.cells.flatMap((c, i) => (c ? [] : [String(i)])),
  (s, m) => {
    s.cells[+m] = "XO"[s.turn];
    if (won(s.cells)) win(s, "Three in a row");
    else if (!s.cells.includes("")) s.reason = "Draw";
    else advance(s);
  },
  (s, moves) => {
    let result = moves[0],
      value = -20;
    for (const move of moves) {
      const next = s.cells.slice();
      next[+move] = "XO"[s.turn];
      const n = -score(next, 1 - s.turn, 0);
      if (n > value) {
        value = n;
        result = move;
      }
    }
    return result;
  },
);
