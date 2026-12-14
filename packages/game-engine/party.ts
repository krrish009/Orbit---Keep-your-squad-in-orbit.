import { advance, define, random, win, type Position } from "./core";
export const words =
  "ORBIT LIGHT PLANT HOUSE TIGER HEART APPLE CLOUD FLAME STONE SMILE TABLE BEACH WHEEL CLOCK WATER DREAM SHINE RIVER EARTH GREEN NIGHT SOLAR PEACH SPACE BLOOM STORM FRUIT CRANE CHEST HORSE PIANO".split(
    " ",
  );
export function clues(word: string, guess: string) {
  const left = [...word],
    marks = Array(5).fill("·");
  for (let i = 0; i < 5; i++)
    if (word[i] === guess[i]) {
      left[i] = "";
      marks[i] = "●";
    }
  for (let i = 0; i < 5; i++)
    if (marks[i] !== "●") {
      const j = left.indexOf(guess[i]);
      if (j >= 0) {
        marks[i] = "◆";
        left[j] = "";
      }
    }
  return marks.join("");
}
export const cipher = define(
  "cipher",
  (s) => {
    s.deck = [words[random(s, words.length)]];
  },
  (s) => words.filter((w) => !s.moves.includes(w)),
  (s, m) => {
    s.moves.push(m);
    s.cells.push(m + "  " + clues(s.deck[0], m));
    if (s.deck[0] === m) win(s, "Decoded " + m);
    else if (s.moves.length >= 10) s.reason = "Answer · " + s.deck[0];
    else advance(s);
  },
  (s, ms) =>
    ms.find((w) => s.moves.every((m, i) => s.cells[i].endsWith(clues(w, m)))) ??
    ms[0],
);

const pictures = ["Sun", "Tree", "Cat", "Boat", "Cake", "Moon", "Fish", "Cup"];
const draw = define(
  "sketch",
  (s) => {
    s.hands = [[pictures[random(s, pictures.length)]], []];
    s.notice = "P1 draws. P2 gets one guess.";
  },
  (s) => (s.turn ? pictures : ["Draw"]),
  (s, m) => {
    if (!s.turn) {
      s.cells = [m];
      s.hands[0] = [];
      advance(s);
      s.notice = "Name the picture";
      return;
    }
    s.reason =
      (m === s.deck[0] ? "Solved together" : "Missed") + " · " + s.deck[0];
  },
  (_s, ms) => ms[0],
);
export const sketch: typeof draw = {
  ...draw,
  validateMove(s, actor, m) {
    return s.turn
      ? draw.validateMove(s, actor, m)
      : draw.validateMove(s, actor, "Draw") &&
          /^art[0-9a-f]{36}$/.test(m) &&
          !/^art0+$/.test(m);
  },
  applyMove(s, actor, m) {
    if (!this.validateMove(s, actor, m)) throw Error("Invalid sketch");
    if (s.turn) return draw.applyMove(s, actor, m);
    const next = draw.applyMove(s, actor, "Draw");
    next.deck = [s.hands[0][0]];
    next.cells = [m];
    return next;
  },
  botMove(s, actor, difficulty) {
    return s.turn ? draw.botMove(s, actor, difficulty) : null;
  },
};
const truths = [
  "What skill are you proud of?",
  "Which habit would you change?",
  "What made you laugh today?",
  "What is your dream trip?",
];
const dares = [
  "Act out a weather forecast.",
  "Draw a cat with your other hand.",
  "Invent a team handshake.",
  "Tell a joke in ten words.",
];
export const truth = define(
  "truth",
  (s) => {
    s.notice = "Answer out loud or pass.";
  },
  (s) => (s.rolling ? ["Truth", "Dare", "Pass"] : ["Done", "Pass"]),
  (s, m) => {
    if (m === "Truth" || m === "Dare") {
      s.rolling = false;
      s.notice = (m === "Truth" ? truths : dares)[random(s, 4)];
      return;
    }
    s.cells.push("P" + (s.turn + 1) + " · " + m);
    s.rolling = true;
    advance(s);
    if (s.cells.length === s.players.length * 2)
      s.reason = "Two rounds complete";
  },
  (_s, choices) => choices[0],
);
const pairs = [
  ["Explore space", "Explore oceans"],
  ["Time travel", "Teleport"],
  ["Live in a treehouse", "Live on a boat"],
  ["Always summer", "Always winter"],
  ["Speak every language", "Talk to animals"],
];
export const either = define(
  "either",
  (s) => {
    s.notice = "Would you rather…";
    s.passes = random(s, pairs.length);
  },
  (s) => pairs[s.passes].map((_, i) => (i ? "B" : "A")),
  (s, m) => {
    s.moves.push(m);
    s.last = "";
    advance(s);
    if (s.turn === 0) {
      s.cells.push(pairs[s.passes].join(" / ") + " · " + s.moves.join(" · "));
      s.moves = [];
      s.passes = (s.passes + 1) % pairs.length;
      if (s.cells.length === 3) s.reason = "Three rounds complete";
    }
  },
  (_s, m) => m[0],
);
const choiceView = either.getView;
either.getView = (s, user) => ({
  ...choiceView(s, user),
  notice: "A · " + pairs[s.passes][0] + "    B · " + pairs[s.passes][1],
});

export type Quiz = { question: string; answers: string[]; correct: number };
const fallback: Quiz[] = [
  {
    question: "Which planet spins fastest?",
    answers: ["Mars", "Jupiter", "Earth"],
    correct: 1,
  },
  {
    question: "Which language styles web pages?",
    answers: ["CSS", "SQL", "C"],
    correct: 0,
  },
  {
    question: "Which is the largest ocean?",
    answers: ["Indian", "Atlantic", "Pacific"],
    correct: 2,
  },
  {
    question: "How many bits are in a byte?",
    answers: ["4", "16", "8"],
    correct: 2,
  },
  {
    question: "What is the capital of Japan?",
    answers: ["Tokyo", "Kyoto", "Osaka"],
    correct: 0,
  },
  {
    question: "Which animal is a mammal?",
    answers: ["Shark", "Whale", "Trout"],
    correct: 1,
  },
];
function question(s: Position) {
  const q: Quiz = JSON.parse(s.deck[s.passes]);
  s.cells = [q.question, ...q.answers];
}
export function loadQuiz(s: Position, questions: Quiz[]) {
  s.deck = questions.map((q) => JSON.stringify(q));
  question(s);
}
export const trivia = define(
  "trivia",
  (s) => {
    s.clocks = [0, 0];
    const bank = [...fallback];
    loadQuiz(
      s,
      Array.from(
        { length: 4 },
        () => bank.splice(random(s, bank.length), 1)[0],
      ),
    );
  },
  () => ["A", "B", "C"],
  (s, m) => {
    const q: Quiz = JSON.parse(s.deck[s.passes]);
    const correct = "ABC".indexOf(m) === q.correct;
    if (correct) s.clocks[s.turn]++;
    s.notice = (correct ? "Correct" : "Answer") + " · " + q.answers[q.correct];
    advance(s);
    if (++s.passes < s.deck.length) question(s);
    else {
      s.reason = "Final score " + s.clocks.join(" – ");
      if (s.clocks[0] !== s.clocks[1])
        s.winner = s.players[Number(s.clocks[1] > s.clocks[0])];
    }
  },
  (s) => "ABC"[random({ ...s, seed: s.seed + s.passes }, 3)],
);
