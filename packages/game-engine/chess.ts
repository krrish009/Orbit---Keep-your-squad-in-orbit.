import { Chess } from "chess.js";
import { define, advance, win, type Position } from "./core";
export function chessPosition(s: Position) {
  const c = new Chess();
  for (const m of s.moves)
    c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  return c;
}
function update(s: Position, c: Chess) {
  s.cells = c
    .board()
    .flat()
    .map((p) => (p ? (p.color === "w" ? p.type.toUpperCase() : p.type) : ""));
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  s.evaluation = s.cells.reduce(
    (v, p) =>
      p ? v + values[p.toLowerCase()] * (p === p.toUpperCase() ? 1 : -1) : v,
    0,
  );
}
export const chess = define(
  "chess",
  (s) => {
    s.clocks = [300000, 300000];
    update(s, new Chess());
  },
  (s) =>
    chessPosition(s)
      .moves({ verbose: true })
      .map((m) => m.lan),
  (s, m) => {
    const c = chessPosition(s);
    const result = c.move({
      from: m.slice(0, 2),
      to: m.slice(2, 4),
      promotion: m[4],
    });
    s.moves.push(m);
    s.notice = result.san;
    update(s, c);
    if (c.isCheckmate()) win(s, "Checkmate");
    else if (c.isDraw()) s.reason = c.isStalemate() ? "Stalemate" : "Draw";
    else advance(s);
  },
  (s, moves) =>
    chessPosition(s)
      .moves({ verbose: true })
      .find((m) => m.captured)?.lan ?? moves[0],
);
