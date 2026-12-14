import { useState } from "react";
import type { Board, Slug } from "@orbit/shared-types";
import { jumps } from "@orbit/game-engine";
import { useArena } from "./session";
const hints: Partial<Record<Slug, string>> = {
  teen: "One virtual coin each. Show now or raise by four. Coins reset every hand.",
  rummy:
    "Make two sets of three with at least one suited run. Draw, then discard a card. Aces are high or low.",
  tricks:
    "Bid how many tricks you’ll take. Follow suit and beat the lead if possible. Spades trump.",
  four: "Drop a disc into a column. Line up four horizontally, vertically or diagonally.",
  climb:
    "Roll exactly to 100. Six grants an extra turn. Arrows show shortcuts and slides.",
  carrom:
    "Aim from the bottom. Each pocketed coin scores one point and another shot. A striker foul costs one. Up to 20 shots.",
  cipher:
    "Choose a word. ● means exact, ◆ means misplaced, · means absent. Ten shared guesses.",
  sketch:
    "Tap pixels to draw your secret word, then send it for your teammate to guess.",
  truth: "Answer or perform in person or in a call. You can always pass.",
  either: "Make your own choice. Picks appear when everyone has answered.",
  trivia:
    "Take turns answering four questions. Each correct answer earns a point.",
};
export function Arcade({ game, b }: { game: Slug; b: Board }) {
  const { move, busy } = useArena();
  const [angle, aim] = useState(0),
    [drawing, paint] = useState("0".repeat(144));
  const drawn = b.cells[0]?.startsWith("art")
    ? b.cells[0]
        .slice(3)
        .split("")
        .map((c) => parseInt(c, 16).toString(2).padStart(4, "0"))
        .join("")
    : drawing;
  const send = () =>
    move(
      "art" +
        drawing
          .match(/.{4}/g)!
          .map((bits) => parseInt(bits, 2).toString(16))
          .join(""),
    );
  const cards = game === "rummy" || game === "tricks" || game === "teen";
  const drawingNow = b.legal.includes("Draw");
  return (
    <div className="arcade">
      <p>{hints[game]}</p>
      {b.notice && <strong>{b.notice}</strong>}
      {b.clocks.length > 0 && (
        <p>
          {b.clocks.map((v, i) => "P" + (i + 1) + " · " + v).join("   /   ")}
          {game === "tricks" && "   Bids " + (b.pieces[0]?.join(" / ") ?? "…")}
        </p>
      )}
      {cards && (
        <>
          <div className="pocket">
            {b.hand.map((c) => (
              <span key={c} data-red={/[♥♦]/.test(c)}>
                {c}
              </span>
            ))}
          </div>
          {b.top && <p>Discard · {b.top}</p>}
        </>
      )}
      {game === "four" ? (
        <div className="gravity">
          {Array.from({ length: 7 }, (_, i) => (
            <button
              key={i}
              aria-label={"Drop " + (i + 1)}
              disabled={busy || !b.legal.includes(String(i))}
              onClick={() => move(String(i))}
            >
              ↓
            </button>
          ))}
          {b.cells.map((c, i) => (
            <span key={i} data-disc={c} />
          ))}
        </div>
      ) : game === "climb" ? (
        <>
          <div className="climb">
            {Array.from({ length: 100 }, (_, i) => {
              const row = 9 - Math.floor(i / 10),
                n = row * 10 + (row % 2 ? 10 - (i % 10) : (i % 10) + 1);
              return (
                <span
                  key={n}
                  data-jump={jumps[n] ? (jumps[n] > n ? "up" : "down") : ""}
                >
                  {n}
                  {jumps[n] && <small>→{jumps[n]}</small>}
                  <b>
                    {b.pieces.map(([p], j) => (p === n ? "P" + (j + 1) : ""))}
                  </b>
                </span>
              );
            })}
          </div>
          <p>
            {b.pieces.map(([n], i) => "P" + (i + 1) + " · " + n).join(" / ")}
          </p>
        </>
      ) : game === "carrom" ? (
        <>
          <svg
            className="carrom"
            viewBox="0 0 100 100"
            aria-label="Carrom board"
          >
            {[0, 100].flatMap((x) =>
              [0, 100].map((y) => (
                <circle key={x + "-" + y} cx={x} cy={y} r="9" fill="#2b1b24" />
              )),
            )}
            <circle cx="50" cy="50" r="17" fill="none" stroke="#aa6940" />
            {b.pieces.map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="3"
                fill="#442839"
                stroke="#ffe7aa"
                strokeWidth=".5"
              />
            ))}
            <path
              d="M50 86 V-14"
              transform={"rotate(" + angle + " 50 86)"}
              stroke="#9f2544"
              strokeDasharray="2 2"
            />
            <circle cx="50" cy="86" r="3" fill="#e44159" />
          </svg>
          <label>
            Aim {angle}°{" "}
            <input
              aria-label="Aim"
              type="range"
              min={-60}
              max={60}
              step={4}
              value={angle}
              onChange={(e) => aim(+e.target.value)}
            />
          </label>
          <button
            disabled={busy || !b.legal.includes(String(angle))}
            onClick={() => move(String(angle))}
          >
            Strike
          </button>
        </>
      ) : game === "sketch" ? (
        <>
          <strong>{b.hand[0]}</strong>
          <div className="pixels">
            {[...drawn].map((bit, i) => (
              <button
                key={i}
                aria-label={"Pixel " + (i + 1)}
                aria-pressed={bit === "1"}
                disabled={!drawingNow}
                onClick={() =>
                  paint(
                    drawing.slice(0, i) +
                      (bit === "1" ? "0" : "1") +
                      drawing.slice(i + 1),
                  )
                }
              />
            ))}
          </div>
          {drawingNow && (
            <button onClick={send} disabled={busy || !drawing.includes("1")}>
              Send drawing
            </button>
          )}
        </>
      ) : game === "trivia" ? (
        <h3>{b.cells[0]}</h3>
      ) : (
        b.cells.map((line, i) => <p key={i}>{line}</p>)
      )}
      {!["four", "carrom"].includes(game) && !drawingNow && (
        <div className="choices">
          {b.legal.map((m, i) => (
            <button key={m} disabled={busy} onClick={() => move(m)}>
              {game === "trivia" ? m + " · " + b.cells[i + 1] : m}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
