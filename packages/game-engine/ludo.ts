import { define, advance, win, random, type Position } from "./core";
export const safe = [0, 8, 13, 21, 26, 34, 39, 47];
export function offset(seat: number, count: number) {
  return seat * (count === 2 ? 26 : 13);
}
function choices(s: Position) {
  return s.pieces[s.turn].flatMap((step, i) =>
    (step < 0 ? s.die === 6 : step + s.die <= 57) ? [String(i)] : [],
  );
}
function destination(s: Position, m: string) {
  const at = s.pieces[s.turn][+m];
  return at < 0 ? 0 : at + s.die;
}
function captures(s: Position, to: number) {
  const square = (to + offset(s.turn, s.players.length)) % 52;
  if (to > 50 || safe.includes(square)) return [];
  return s.pieces.flatMap((pieces, seat) =>
    seat === s.turn
      ? []
      : pieces.flatMap((step, i) =>
          step >= 0 &&
          step <= 50 &&
          (step + offset(seat, s.players.length)) % 52 === square
            ? [{ seat, i }]
            : [],
        ),
  );
}
export const ludo = define(
  "ludo",
  (s) => {
    s.pieces = s.players.map(() => [-1, -1, -1, -1]);
  },
  (s) => (s.rolling ? ["roll"] : choices(s)),
  (s, m) => {
    if (m === "roll") {
      s.die = 1 + random(s, 6);
      s.rollId++;
      if (choices(s).length) s.rolling = false;
      else {
        s.notice = "No available move";
        advance(s);
      }
      return;
    }
    const to = destination(s, m),
      hits = captures(s, to);
    for (const hit of hits) s.pieces[hit.seat][hit.i] = -1;
    s.pieces[s.turn][+m] = to;
    s.rolling = true;
    if (hits.length) s.notice = "Capture! Roll again.";
    else if (to === 57) s.notice = "Token home!";
    if (s.pieces[s.turn].every((v) => v === 57)) win(s, "All four tokens home");
    else if (!hits.length && s.die !== 6) advance(s);
  },
  (s, moves) => {
    if (s.rolling) return "roll";
    const points = (m: string) => {
      const to = destination(s, m);
      return to === 57
        ? 200
        : captures(s, to).length
          ? 100
          : to === 0
            ? 60
            : to;
    };
    return moves.sort((a, b) => points(b) - points(a))[0];
  },
);
