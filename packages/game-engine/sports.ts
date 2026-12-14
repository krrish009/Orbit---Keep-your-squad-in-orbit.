import { advance, define, random, win, type Position } from "./core";
const columns = ["3", "2", "4", "1", "5", "0", "6"];
function lands(s: Position, m: string, player: number) {
  let row = 5;
  while (row >= 0 && s.cells[row * 7 + Number(m)]) row--;
  if (row < 0) return false;
  const count = (dx: number, dy: number) => {
    let n = 0,
      x = Number(m) + dx,
      y = row + dy;
    while (
      x >= 0 &&
      x < 7 &&
      y >= 0 &&
      y < 6 &&
      s.cells[y * 7 + x] === String(player + 1)
    ) {
      n++;
      x += dx;
      y += dy;
    }
    return n;
  };
  return [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ].some(([x, y]) => count(x, y) + count(-x, -y) >= 3);
}
export const four = define(
  "four",
  (s) => {
    s.cells = Array(42).fill("");
  },
  (s) => columns.filter((m) => !s.cells[+m]),
  (s, m) => {
    const wins = lands(s, m, s.turn);
    let i = 35 + Number(m);
    while (s.cells[i]) i -= 7;
    s.cells[i] = String(s.turn + 1);
    if (wins) win(s, "Four in a row");
    else if (s.cells.every(Boolean)) s.reason = "Draw";
    else advance(s);
  },
  (s, ms) =>
    ms.find((m) => lands(s, m, s.turn)) ??
    ms.find((m) => lands(s, m, 1 - s.turn)) ??
    ms[0],
);
export const jumps: Record<number, number> = {
  3: 22,
  7: 15,
  12: 32,
  19: 6,
  26: 48,
  34: 17,
  39: 60,
  51: 72,
  56: 28,
  62: 84,
  69: 43,
  74: 95,
  81: 55,
  88: 64,
  97: 76,
};
export const climb = define(
  "climb",
  (s) => {
    s.pieces = s.players.map(() => [0]);
  },
  () => ["Roll"],
  (s) => {
    s.die = random(s, 6) + 1;
    s.rollId++;
    const token = s.pieces[s.turn],
      to = token[0] + s.die;
    if (to <= 100) token[0] = jumps[to] ?? to;
    s.notice =
      "Rolled " +
      s.die +
      (to > 100
        ? " · Need exact roll"
        : jumps[to]
          ? " · " + to + " → " + token[0]
          : "");
    if (token[0] === 100) win(s, "Reached 100");
    else if (s.die !== 6) advance(s);
  },
  () => "Roll",
);
const shots = Array.from({ length: 31 }, (_, i) => String(i * 4 - 60));
function strike(s: Position, m: string) {
  const a = (Number(m) * Math.PI) / 180;
  const bodies = [
    ...s.pieces.map(([x, y]) => [x, y, 0, 0]),
    [50, 86, Math.sin(a) * 2.6, -Math.cos(a) * 2.6],
  ];
  for (let step = 0; step < 280; step++) {
    for (const p of bodies) {
      if (p[0] < 0) continue;
      p[0] += p[2];
      p[1] += p[3];
      if (
        Math.hypot(Math.min(p[0], 100 - p[0]), Math.min(p[1], 100 - p[1])) < 9
      ) {
        p[0] = -1;
        continue;
      }
      for (const axis of [0, 1]) {
        if (p[axis] < 3 || p[axis] > 97) {
          p[axis] = Math.max(3, Math.min(97, p[axis]));
          p[axis + 2] *= -0.87;
        }
        p[axis + 2] *= 0.986;
      }
    }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const p = bodies[i],
          q = bodies[j];
        if (p[0] < 0 || q[0] < 0) continue;
        const x = q[0] - p[0],
          y = q[1] - p[1],
          d = x * x + y * y;
        if (d > 36 || !d) continue;
        const impulse = ((p[2] - q[2]) * x + (p[3] - q[3]) * y) / d;
        if (impulse <= 0) continue;
        p[2] -= x * impulse;
        p[3] -= y * impulse;
        q[2] += x * impulse;
        q[3] += y * impulse;
      }
  }
  const foul = bodies.pop()![0] < 0;
  const coins = bodies.filter((p) => p[0] >= 0).map((p) => p.slice(0, 2));
  return { coins, score: foul ? -1 : s.pieces.length - coins.length };
}
export const carrom = define(
  "carrom",
  (s) => {
    s.pieces = [
      [50, 50],
      [43, 50],
      [57, 50],
      [46, 44],
      [54, 44],
      [46, 56],
      [54, 56],
    ];
    s.clocks = [0, 0];
  },
  () => shots,
  (s, m) => {
    const { coins, score } = strike(s, m);
    s.pieces = coins;
    s.clocks[s.turn] = Math.max(0, s.clocks[s.turn] + score);
    s.notice = score < 0 ? "Striker foul · −1" : score + " pocketed";
    if (!coins.length || ++s.passes >= 20) {
      s.reason = "Final score " + s.clocks.join(" – ");
      if (s.clocks[0] !== s.clocks[1])
        s.winner = s.players[Number(s.clocks[1] > s.clocks[0])];
    } else if (score <= 0) advance(s);
  },
  (s, ms) =>
    ms.map((m) => ({ m, n: strike(s, m).score })).sort((a, b) => b.n - a.n)[0]
      .m,
);
