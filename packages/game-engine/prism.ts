import { advance, define, random, win, type Position } from "./core";
function shuffle(s: Position) {
  for (let i = s.deck.length - 1; i > 0; i--) {
    const j = random(s, i + 1);
    [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]];
  }
}
export const prism = define(
  "prism",
  (s) => {
    s.deck = Array.from("CVGA").flatMap((c) =>
      Array.from("12345678", (v) => c + v),
    );
    shuffle(s);
    s.hands = s.players.map(() => s.deck.splice(0, 5));
    s.discard.push(s.deck.pop()!);
  },
  (s) => {
    const top = s.discard.at(-1)!;
    const options = s.hands[s.turn].filter(
      (c) => c[0] === top[0] || c[1] === top[1],
    );
    return options.length ? options : ["draw"];
  },
  (s, m) => {
    const hand = s.hands[s.turn];
    if (m === "draw") {
      if (!s.deck.length) {
        s.deck = s.discard.splice(0, s.discard.length - 1);
        shuffle(s);
      }
      const card = s.deck.pop();
      if (card) {
        hand.push(card);
        s.passes = 0;
      } else if (++s.passes >= s.players.length) s.reason = "Draw";
      advance(s);
      return;
    }
    const previous = s.discard.at(-1)!;
    hand.splice(hand.indexOf(m), 1);
    s.discard.push(m);
    s.passes = 0;
    if (!hand.length) {
      win(s, "Empty hand");
      return;
    }
    if (m[1] === previous[1]) {
      s.notice = "Relay! Match again.";
      return;
    }
    advance(s);
  },
  (s, moves) => moves.find((m) => m[1] === s.discard.at(-1)?.[1]) ?? moves[0],
);
