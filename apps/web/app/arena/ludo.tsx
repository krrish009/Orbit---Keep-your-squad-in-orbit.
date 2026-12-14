import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import type { Board } from "@orbit/shared-types";
import { offset, safe } from "@orbit/game-engine";
import { useArena } from "./session";
const Die = dynamic(() => import("./die"), { ssr: false });
const path = [
  [1, 6],
  [2, 6],
  [3, 6],
  [4, 6],
  [5, 6],
  [6, 5],
  [6, 4],
  [6, 3],
  [6, 2],
  [6, 1],
  [6, 0],
  [7, 0],
  [8, 0],
];
function rotate([x, y]: number[], side: number) {
  for (let i = 0; i < side; i++) [x, y] = [14 - y, x];
  return y * 15 + x;
}
const ring = Array.from({ length: 52 }, (_, i) =>
  rotate(path[i % 13], Math.floor(i / 13)),
);
const lanes = Array.from({ length: 4 }, (_, i) =>
  Array.from({ length: 6 }, (_, j) => rotate([j + 1, 7], i)),
);
const yards = [
  [2, 2],
  [4, 2],
  [2, 4],
  [4, 4],
];
const colors = ["#5ee7ff", "#ffb547", "#bb94ff", "#3ddc97"];
export function Race({ b }: { b: Board }) {
  const { move, busy } = useArena();
  const [showDie, set3d] = useState(false);
  useEffect(() => {
    if (
      !document.querySelector("[data-lite=true]") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      set3d(!!document.createElement("canvas").getContext("webgl2"));
  }, []);
  const tokens = b.pieces.flatMap((row, seat) =>
    row.map((step, i) => {
      const start = offset(seat, b.pieces.length),
        side = start / 13;
      return {
        seat,
        i,
        side,
        cell:
          step < 0
            ? rotate(yards[i], side)
            : step === 57
              ? 112
              : step > 50
                ? lanes[side][step - 51]
                : ring[(step + start) % 52],
      };
    }),
  );
  return (
    <div className="race">
      <div className="ludo-board">
        {Array.from({ length: 225 }, (_, index) => {
          const spot = ring.indexOf(index),
            lane = lanes.findIndex((l) => l.includes(index)),
            x = index % 15,
            y = Math.floor(index / 15);
          const yard =
            x < 6 && y < 6
              ? 0
              : x > 8 && y < 6
                ? 1
                : x > 8 && y > 8
                  ? 2
                  : x < 6 && y > 8
                    ? 3
                    : -1;
          const tone =
            lane >= 0 ? lane : spot >= 0 && spot % 13 === 0 ? spot / 13 : yard;
          const group = tokens.filter((t) => t.cell === index);
          return (
            <div
              key={index}
              className={spot >= 0 ? "path" : ""}
              style={{
                background:
                  tone >= 0
                    ? colors[tone] + (yard >= 0 ? "28" : "78")
                    : undefined,
              }}
            >
              {!group.length && safe.includes(spot) && "✧"}
              {index === 112 ? (
                <span>★</span>
              ) : (
                group.map((t) => (
                  <button
                    key={t.seat + "-" + t.i}
                    aria-label={
                      "Player " + (t.seat + 1) + " token " + (t.i + 1)
                    }
                    style={{
                      background: colors[t.side],
                      width: group.length > 1 ? "48%" : "88%",
                    }}
                    disabled={
                      busy ||
                      t.seat !== b.turn ||
                      !b.legal.includes(String(t.i))
                    }
                    onClick={() => move(String(t.i))}
                  >
                    {t.i + 1}
                  </button>
                ))
              )}
            </div>
          );
        })}
      </div>
      <div className="dice">
        <div className="cube">
          {showDie ? (
            <Die value={b.die || 1} roll={b.rollId} />
          ) : (
            ["⚀", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][b.die]
          )}
        </div>
        <button
          className="play"
          disabled={busy || !b.legal.includes("roll")}
          onClick={() => move("roll")}
        >
          Roll die{b.die ? " · " + b.die : ""}
        </button>
        {b.legal
          .filter((m) => m !== "roll")
          .map((m) => (
            <button key={m} disabled={busy} onClick={() => move(m)}>
              Move {+m + 1}
            </button>
          ))}
      </div>
      <p
        key={b.rollId}
        className={b.notice.startsWith("Capture") ? "capture" : ""}
      >
        {b.notice ||
          "Roll a six to launch. Land exactly on home. Stars are safe."}
      </p>
      <div className="progress-tokens">
        {b.pieces.map((row, i) => (
          <span
            style={{ color: colors[offset(i, b.pieces.length) / 13] }}
            key={i}
          >
            P{i + 1} · {row.filter((n) => n === 57).length}/4 home
          </span>
        ))}
      </div>
    </div>
  );
}
