import { advance, define, random, win, type Position } from "./core";
const ranks = "23456789TJQKA";
const rank = (card: string) => ranks.indexOf(card[0]);
function deal(s: Position, count: number) {
  s.deck = [..."♣♦♥♠"].flatMap((suit) => [...ranks].map((r) => r + suit));
  for (let i = 51; i > 0; i--) {
    const j = random(s, i + 1);
    [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]];
  }
  s.hands = s.players.map(() => s.deck.splice(0, count));
}
function high(s: Position, reason: string) {
  const best = Math.max(...s.clocks);
  s.reason = reason + " · " + s.clocks.join(" / ");
  if (s.clocks.filter((n) => n === best).length === 1)
    s.winner = s.players[s.clocks.indexOf(best)];
  else s.reason = "Tie · " + s.reason;
}
function trio(cards: string[]) {
  const [a, b, c] = cards.map(rank).sort((a, b) => b - a);
  const flush = cards.every((v) => v[1] === cards[0][1]);
  const wheel = a === 12 && b === 1 && c === 0,
    run = wheel || (a === b + 1 && b === c + 1);
  const group =
    a === c
      ? 5
      : run && flush
        ? 4
        : run
          ? 3
          : flush
            ? 2
            : a === b || b === c
              ? 1
              : 0;
  const score =
    group * 4096 +
    (run
      ? (wheel ? 1 : a) * 256
      : group === 1
        ? b * 256 + (a === b ? c : a)
        : a * 256 + b * 16 + c);
  return { score, group, run };
}
export const teen = define(
  "teen",
  (s) => {
    deal(s, 3);
    s.clocks = [99, 99];
    s.notice = "1 virtual coin ante each. Match or fold.";
  },
  (s) => (s.passes ? ["Match", "Fold"] : ["Show", "Raise"]),
  (s, m) => {
    if (m === "Raise") {
      s.passes = 1;
      s.clocks[0] -= 4;
      advance(s);
      s.notice = "Match 4 virtual coins or fold";
      return;
    }
    if (m === "Match") s.clocks[1] -= 4;
    const [a, b] = s.hands.map((h) => trio(h).score);
    if (a === b && m !== "Fold") {
      s.reason = "Split pot";
      s.clocks = [100, 100];
    } else {
      s.turn = m === "Fold" || a > b ? 0 : 1;
      s.clocks[s.turn] += 200 - s.clocks[0] - s.clocks[1];
      win(s, m === "Fold" ? "Fold" : "Showdown");
    }
    s.cells = s.hands.map((h) => h.join(" "));
  },
  (s, m) =>
    trio(s.hands[s.turn]).group ? m[Number(!s.passes)] : m[Number(!!s.passes)],
);
function meld(hand: string[]) {
  for (let i = 1; i < 5; i++)
    for (let j = i + 1; j < 6; j++) {
      const a = trio([hand[0], hand[i], hand[j]]),
        b = trio(hand.filter((_, k) => k && k !== i && k !== j));
      if (a.group >= 4 && b.group >= 4 && (a.run || b.run)) return true;
    }
  return false;
}
export const rummy = define(
  "rummy",
  (s) => {
    deal(s, 6);
    s.discard = [s.deck.pop()!];
    s.notice = "Make two triples, including one suited run.";
  },
  (s) =>
    s.hands[s.turn].length === 6 ? ["Stock", "Discard"] : s.hands[s.turn],
  (s, m) => {
    const hand = s.hands[s.turn];
    if (hand.length === 6) {
      hand.push((m === "Stock" ? s.deck : s.discard).pop()!);
      return;
    }
    hand.splice(hand.indexOf(m), 1);
    s.discard.push(m);
    if (meld(hand)) win(s, "Two melds");
    else if (!s.deck.length || ++s.passes >= 50) s.reason = "Draw";
    else advance(s);
  },
  (s, ms) => {
    const h = s.hands[s.turn];
    if (h.length === 6) return "Stock";
    return (
      ms.find((c) => meld(h.filter((v) => v !== c))) ??
      ms.reduce((a, b) => (rank(a) > rank(b) ? a : b))
    );
  },
);
function strength(card: string, lead: string) {
  return rank(card) + (card[1] === "♠" ? 32 : card[1] === lead ? 16 : 0);
}
export const tricks = define(
  "tricks",
  (s) => {
    deal(s, 13);
    s.clocks = s.players.map(() => 0);
    s.notice = "Bid tricks · spades trump";
  },
  (s) => {
    const hand = s.hands[s.turn];
    if (s.moves.length < s.players.length)
      return Array.from({ length: 13 }, (_, n) => String(n + 1));
    if (!s.cells.length) return hand;
    const suit = s.cells[0][1],
      follow = hand.filter((c) => c[1] === suit),
      trumps = hand.filter((c) => c[1] === "♠");
    const allowed = follow.length ? follow : trumps.length ? trumps : hand;
    const high = Math.max(...s.cells.map((c) => strength(c, suit)));
    const beat = allowed.filter((c) => strength(c, suit) > high);
    return beat.length ? beat : allowed;
  },
  (s, m) => {
    const n = s.players.length;
    if (s.moves.length < n) {
      s.moves.push(m);
      advance(s);
      s.notice = "Bids · " + s.moves.join(" / ");
      s.pieces = [s.moves.map(Number)];
      return;
    }
    const hand = s.hands[s.turn];
    hand.splice(hand.indexOf(m), 1);
    s.cells.push(m);
    advance(s);
    if (s.cells.length === n) {
      const scores = s.cells.map((c) => strength(c, s.cells[0][1]));
      advance(s, scores.indexOf(Math.max(...scores)));
      s.clocks[s.turn]++;
      s.notice = s.cells.join(" ") + " · P" + (s.turn + 1) + " takes trick";
      s.cells = [];
      if (!hand.length) {
        s.clocks = s.clocks.map((x, i) =>
          x < +s.moves[i]
            ? -Number(s.moves[i])
            : Number(s.moves[i]) + (x - Number(s.moves[i])) / 10,
        );
        high(s, "Contract scores");
      }
    }
  },
  (s, ms) =>
    s.moves.length < s.players.length
      ? "3"
      : ms.reduce((a, b) => (rank(a) > rank(b) ? a : b)),
);
