import { PrivateRoom } from "./vault";
import { Recap } from "./recap";
import { Sheet, Answer } from "@orbit/shared-types";
import { useAI, ai } from "../ai";
import { Planner } from "./planner";
import { useEffect, useRef, useState } from "react";
import { Desk, type Operation, type Workspace } from "@orbit/shared-types";
import { type Live, readable } from "../comms/live";
import "./work.css";
type Fields<T> = T extends unknown ? Omit<T, "room" | "op"> : never;
export type Tools = {
  data: Workspace;
  run: (v: Fields<Operation>) => Promise<boolean>;
  room: string;
  user: string;
};

export function Workbench({
  room,
  user,
  request,
}: {
  room: string;
  user: string;
  request: Live["request"];
}) {
  const [data, set] = useState<Workspace>(),
    [error, warn] = useState("");
  const latest = useRef(0);
  async function run(v: Fields<Operation>) {
    const n = ++latest.current;
    try {
      const result = Desk.parse(await request({ op: "work", room, ...v }));
      if (n === latest.current) set(result);
      if (v.action !== "read") warn("");
      return true;
    } catch (e) {
      warn(readable(e));
      return false;
    }
  }
  useEffect(() => {
    const read = () => void run({ action: "read" });
    read();
    const t = setInterval(read, 2000);
    return () => clearInterval(t);
  }, [room, request]);
  const props = data ? { data, room, user, run } : null;
  return (
    <div className="bench">
      {error && <p role="alert">{error}</p>}
      <PrivateRoom room={room} user={user} request={request} />
      {props && <Planner {...props} />}
      {props && <Board {...props} />}
      {props && (
        <Recap initial={props.data.sheet.notes.map((n) => n.text).join("\n")} />
      )}
    </div>
  );
}
type Page = Workspace["sheet"];
type Line = Page["lines"][number];
function tidy(l: Line): Line {
  const a = l[0],
    b = l[l.length - 1];
  const xs = l.map((p) => p.x),
    ys = l.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys),
    r = Math.max(...xs),
    d = Math.max(...ys);
  if (Math.hypot(a.x - b.x, a.y - b.y) > Math.max(r - x, d - y) * 0.33)
    return [a, b];
  return [
    { x, y },
    { x: r, y },
    { x: r, y: d },
    { x, y: d },
    { x, y },
  ];
}
function Board({ data, run, room }: Tools) {
  const { token } = useAI();
  const [message, note] = useState("");
  const [proposal, offer] = useState<{ revision: number; lines: Line[] }>();
  async function diagram() {
    if (
      !confirm(
        "Share sampled drawing points and note labels with Claude to preview a diagram?",
      )
    )
      return;
    note("Preparing preview…");
    try {
      const input = JSON.stringify({
        lines: sheet.lines
          .slice(-12)
          .map((l) =>
            l
              .filter((_, i) => i % Math.ceil(l.length / 6) === 0)
              .map((p) => [Math.round(p.x), Math.round(p.y)]),
          ),
        notes: sheet.notes.map((n) => [n.x, n.y, n.text.slice(0, 60)]),
      });
      const response = Answer.parse(
        await ai(token, "", { room, task: "Diagram", consent: true, input }),
      );
      const lines = Sheet.shape.lines.parse(JSON.parse(response.text).lines);
      if (!lines.length) throw Error("No diagram returned.");
      offer({ revision, lines });
      show(false);
      note("Preview only. Apply to replace the current drawing.");
    } catch (e) {
      note(readable(e));
    }
  }

  const { sheet, revision } = data;
  const [text, write] = useState(""),
    [draft, edit] = useState<{ base: string; text: string }>(),
    [line, draw] = useState<Line>([]),
    [preview, show] = useState(false);
  const save = (changes: Partial<Page>) =>
    run({ action: "save", revision, sheet: { ...sheet, ...changes } });
  const pos = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(),
      limit = (x: number) => Math.max(0, Math.min(100, x * 100));
    return {
      x: limit((e.clientX - r.left) / r.width),
      y: limit((e.clientY - r.top) / r.height),
    };
  };
  return (
    <>
      <div className="cluster">
        <strong>Shared whiteboard</strong>
        <small>Revision {revision} · syncs every 2s</small>
      </div>
      <div className="surface">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-label="Shared drawing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draw([pos(e)]);
          }}
          onPointerMove={(e) => {
            if (
              e.currentTarget.hasPointerCapture(e.pointerId) &&
              line.length < 140
            )
              draw([...line, pos(e)]);
          }}
          onPointerCancel={() => draw([])}
          onPointerUp={() => {
            if (line.length > 1)
              void save({ lines: [...sheet.lines.slice(-69), line] });
            draw([]);
          }}
        >
          {[...(proposal?.lines ?? sheet.lines), line].map((l, i) => (
            <polyline
              key={i}
              fill="none"
              stroke="#74e7ef"
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
              points={(preview && l.length > 1 ? tidy(l) : l)
                .map((p) => p.x + "," + p.y)
                .join(" ")}
            />
          ))}
        </svg>
        {sheet.notes.map((n) => (
          <button
            key={n.id}
            className="sticky"
            title="Remove note"
            onClick={() => {
              if (confirm("Remove this note?"))
                void save({ notes: sheet.notes.filter((m) => m.id !== n.id) });
            }}
            style={{ left: n.x + "%", top: n.y + "%" }}
          >
            {n.text}
          </button>
        ))}
      </div>
      <form
        className="cluster"
        onSubmit={async (e) => {
          e.preventDefault();
          const i = sheet.notes.length;
          if (
            text.trim() &&
            (await save({
              notes: [
                ...sheet.notes,
                {
                  id: crypto.randomUUID(),
                  text,
                  x: 3 + (i % 4) * 24,
                  y: 5 + (Math.floor(i / 4) % 4) * 23,
                },
              ],
            }))
          )
            write("");
        }}
      >
        <input
          aria-label="Sticky note"
          maxLength={160}
          value={text}
          required
          placeholder="Add a sticky note"
          onChange={(e) => write(e.target.value)}
        />
        <button disabled={sheet.notes.length >= 16}>Add note</button>
        <button
          type="button"
          disabled={!sheet.lines.length}
          onClick={() => void save({ lines: sheet.lines.slice(0, -1) })}
        >
          Undo stroke
        </button>
        <button
          type="button"
          disabled={!sheet.lines.length}
          aria-pressed={preview}
          onClick={() => show(!preview)}
        >
          {preview ? "Cancel preview" : "Sketch to diagram"}
        </button>
        {preview && (
          <button
            type="button"
            onClick={async () => {
              if (await save({ lines: sheet.lines.map(tidy) })) show(false);
            }}
          >
            Apply lines & boxes
          </button>
        )}
      </form>
      <div className="cluster">
        <button disabled={!sheet.lines.length} onClick={() => void diagram()}>
          AI diagram
        </button>
        {proposal && (
          <>
            <button
              disabled={proposal.revision !== revision}
              onClick={async () => {
                if (await save({ lines: proposal.lines })) {
                  offer(undefined);
                  note("");
                }
              }}
            >
              Apply diagram
            </button>
            <button
              onClick={() => {
                offer(undefined);
                note("");
              }}
            >
              Discard preview
            </button>
          </>
        )}
        <small>{message}</small>
      </div>
      <details>
        <summary>Shared code editor</summary>
        <textarea
          spellCheck={false}
          aria-label="Shared code"
          maxLength={5000}
          value={draft?.text ?? sheet.code}
          onChange={(e) =>
            edit({ base: draft?.base ?? sheet.code, text: e.target.value })
          }
        />
        {draft && draft.base !== sheet.code && (
          <>
            <p>
              Another member saved changes. Copy your draft before loading their
              version.
            </p>
            <pre>{sheet.code}</pre>
          </>
        )}
        <div className="cluster">
          <button
            disabled={!draft || draft.base !== sheet.code}
            onClick={async () => {
              if (draft && (await save({ code: draft.text }))) edit(undefined);
            }}
          >
            Save code
          </button>
          <button onClick={() => edit(undefined)}>Load shared version</button>
        </div>
      </details>
    </>
  );
}
