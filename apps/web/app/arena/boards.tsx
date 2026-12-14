import { useState, useEffect } from "react";
import type { Board } from "@orbit/shared-types";
import { useArena } from "./session";
export function Grid({ b }: { b: Board }) {
  const { busy, move } = useArena();
  return (
    <div className="xo">
      {b.cells.map((v, i) => (
        <button
          key={i}
          data-mark={v}
          aria-label={"Cell " + (i + 1)}
          disabled={busy || !b.legal.includes(String(i))}
          onClick={() => move(String(i))}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
const glyph: Record<string, string> = {
  k: "♚",
  q: "♛",
  n: "♞",
  b: "♝",
  r: "♜",
  p: "♟",
};
function format(ms: number) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
}
export function Chessboard({ b }: { b: Board }) {
  const { match, user, busy, move, refresh } = useArena();
  const [from, pick] = useState(""),
    [promotion, promote] = useState<string[]>([]);
  const [delta, tick] = useState(0);
  useEffect(() => {
    tick(0);
    pick("");
    promote([]);
    if (match?.status !== "playing") return;
    const base = Date.now(),
      remaining = b.clocks[b.turn];
    const timer = setInterval(() => {
      const elapsed = Date.now() - base;
      tick(elapsed);
      if (elapsed >= remaining) {
        clearInterval(timer);
        refresh();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [b, match?.status]);
  const black = user === match?.players[1];
  const moveTo = (square: string) => {
    const options = b.legal.filter((m) => m.startsWith(from + square));
    if (!from || !options.length) {
      pick(square);
      return;
    }
    if (options.length === 1) move(options[0]);
    else promote(options);
  };
  return (
    <div className="chess">
      <div className="clocks">
        {b.clocks.map((ms, i) => (
          <time key={i} data-turn={i === b.turn}>
            {i ? "Black" : "White"} {format(ms - (i === b.turn ? delta : 0))}
          </time>
        ))}
      </div>
      <div className="squares">
        {b.cells.map((_, i) => {
          const j = black ? 63 - i : i,
            square = "abcdefgh"[j % 8] + (8 - Math.floor(j / 8)),
            piece = b.cells[j];
          const hint =
            !!from && b.legal.some((m) => m.startsWith(from + square));
          return (
            <button
              key={square}
              aria-label={square}
              data-light={(i + Math.floor(i / 8)) % 2 === 0}
              data-white={piece === piece.toUpperCase()}
              data-hint={hint}
              aria-pressed={from === square}
              disabled={
                busy || (!hint && !b.legal.some((m) => m.startsWith(square)))
              }
              onClick={() => moveTo(square)}
            >
              {glyph[piece.toLowerCase()]}
              <sup>{square}</sup>
            </button>
          );
        })}
      </div>
      {promotion.length > 0 && (
        <div className="promotion">
          Promote{" "}
          {promotion.map((m) => (
            <button key={m} onClick={() => move(m)}>
              {glyph[m[4]]}
            </button>
          ))}
        </div>
      )}
      <div className="material">
        <div
          style={{
            width: Math.max(4, Math.min(96, 50 + b.evaluation * 3)) + "%",
          }}
        />
      </div>
      <p>
        Material {b.evaluation > 0 ? "+" : ""}
        {b.evaluation} · {b.notice || "Choose a piece to see legal moves."}
      </p>
    </div>
  );
}
const shades: Record<string, string> = {
  C: "Cyan",
  V: "Violet",
  A: "Amber",
  G: "Green",
};
function Face({ card }: { card: string }) {
  return (
    <span className="prism" data-tone={card[0]}>
      {card[1]}
      <small>{shades[card[0]]}</small>
    </span>
  );
}
export function Prism({ b }: { b: Board }) {
  const { move, busy } = useArena();
  return (
    <div className="prism-table">
      <div className="stack">
        <Face card={b.top} />
        <button
          disabled={busy || !b.legal.includes("draw")}
          onClick={() => move("draw")}
        >
          Draw
        </button>
      </div>
      <p>
        {b.notice ||
          "Match colour or number. A matching number gives another turn."}
      </p>
      <div className="hand">
        {b.hand.map((m) => (
          <button
            key={m}
            aria-label={"Play " + shades[m[0]] + " " + m[1]}
            disabled={busy || !b.legal.includes(m)}
            onClick={() => move(m)}
          >
            <Face card={m} />
          </button>
        ))}
      </div>
    </div>
  );
}
