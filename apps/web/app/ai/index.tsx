import { Recap } from "../work/recap";
import {
  useState,
  useEffect,
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from "react";
import {
  Answer,
  Settings,
  tasks,
  type Task,
  type Room,
} from "@orbit/shared-types";
import { Sparkles, X } from "lucide-react";
import { readable } from "../comms/live";
import "./copilot.css";
type Target = {
  room: string;
  task?: Task;
  draft?: string;
  call?: string;
  game?: string;
  insert?: (text: string) => void;
};
type Tools = { token: string; rooms: Room[]; open: (t: Target) => void };
const Context = createContext<Tools>({ token: "", rooms: [], open: () => {} });
export const useAI = () => useContext(Context);
export async function ai(
  token: string,
  path = "",
  data?: object,
  extra?: Record<string, string>,
) {
  const audio = data instanceof Blob;
  const response = await fetch("/api/ai" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "x-orbit": "1",
      ...(data
        ? {
            "content-type": audio
              ? "application/octet-stream"
              : "application/json",
          }
        : {}),
      ...extra,
    },
    body: audio ? data : JSON.stringify(data),
  });
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error || "Copilot unavailable");
  return payload;
}
export function Assistant({
  children,
  token,
  rooms,
}: {
  children: ReactNode;
  token: string;
  rooms: Room[];
}) {
  const [target, open] = useState<Target>();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (target) ref.current?.showModal();
  }, [target]);
  useEffect(() => {
    if (!token) open(undefined);
  }, [token]);
  return (
    <Context.Provider value={{ token, rooms, open }}>
      {children}
      {target && token && (
        <dialog className="ai-dialog" ref={ref} onClose={() => open(undefined)}>
          <button
            className="close-ai"
            aria-label="Close Copilot"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          <Copilot target={target} close={() => ref.current?.close()} />
        </dialog>
      )}
    </Context.Provider>
  );
}
export function Copilot({
  target,
  close,
}: {
  target?: Target;
  close?: () => void;
}) {
  const { token, rooms } = useAI();
  const [id, select] = useState(target?.room || ""),
    [task, change] = useState<Task>(target?.task || "Ask");
  const [text, write] = useState(target?.draft || ""),
    [language, lang] = useState("English");
  const [config, settings] = useState<ReturnType<typeof Settings.parse>>();
  const [answer, result] = useState<ReturnType<typeof Answer.parse>>();
  const [error, warn] = useState(""),
    [busy, setBusy] = useState(false),
    [consent, agree] = useState(false);
  const room = rooms.find((r) => r.id === (id || rooms[0]?.id));
  useEffect(() => {
    void ai(token)
      .then((r) => settings(Settings.parse(r)))
      .catch((e) => warn(readable(e)));
  }, [token, answer]);
  function reset() {
    warn("");
    result(undefined);
    agree(false);
  }
  async function ask() {
    if (!room) return;
    setBusy(true);
    warn("");
    result(undefined);
    try {
      result(
        Answer.parse(
          await ai(token, "", {
            room: room.id,
            task,
            input: text,
            language,
            call: target?.call,
            game: target?.game,
            consent,
          }),
        ),
      );
    } catch (e) {
      warn(readable(e));
    } finally {
      setBusy(false);
    }
  }
  const local = !config?.text && ["Review tone", "Search"].includes(task);
  return (
    <section className="copilot glass">
      <div className="eyebrow">
        <Sparkles />
        Copilot
      </div>
      <h2>{room?.title || "Choose a conversation"}</h2>
      {!target && (
        <select
          aria-label="Copilot conversation"
          disabled={busy}
          value={room?.id || ""}
          onChange={(e) => {
            select(e.target.value);
            reset();
          }}
        >
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      )}
      {!room && <p>Create a conversation in Comms first.</p>}
      <div className="tasks">
        {tasks
          .filter(
            (t) =>
              t !== "Diagram" &&
              (t !== "Commentary" || target?.game) &&
              (t !== "Call notes" || target?.call),
          )
          .map((t) => (
            <button
              key={t}
              disabled={busy}
              aria-pressed={task === t}
              onClick={() => {
                change(t);
                reset();
                lang(t === "Rewrite" ? "Professional" : "English");
              }}
            >
              {t}
            </button>
          ))}
      </div>
      {["Translate", "Rewrite"].includes(task) && (
        <label>
          {task === "Translate" ? "Target language" : "Tone"}
          <input
            maxLength={50}
            value={language}
            onChange={(e) => lang(e.target.value)}
          />
        </label>
      )}
      {!["Catch me up", "Smart reply", "Call notes", "Commentary"].includes(
        task,
      ) && (
        <textarea
          aria-label="Copilot input"
          value={text}
          disabled={busy}
          maxLength={4000}
          onChange={(e) => write(e.target.value)}
          placeholder={
            task === "Search"
              ? "Search messages and captions…"
              : "Ask a question or enter a draft…"
          }
        />
      )}
      {config && (
        <p>
          {config.text
            ? "Claude · " + config.used + " / " + config.limit + " tokens today"
            : "Claude is not configured. Local search and basic tone checks are available."}
        </p>
      )}
      <label>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => agree(e.target.checked)}
        />{" "}
        {local
          ? "Use local processing for this request."
          : "Share this input and relevant room messages, captions or public match details with Claude. Results are private until you send them."}
      </label>
      <button
        className="primary"
        disabled={
          !room || !consent || busy || !config || (!config.text && !local)
        }
        onClick={() => void ask()}
      >
        {busy ? "Working…" : "Run " + task}
      </button>
      {error && <p role="alert">{error}</p>}
      {answer && (
        <div className="ai-output" aria-live="polite">
          {answer.text}
          {["Call notes", "Catch me up"].includes(task) && (
            <Recap initial={answer.text} />
          )}
          {target?.insert && (
            <button
              disabled={answer.text.length > 4000}
              onClick={() => {
                target.insert?.(answer.text);
                close?.();
              }}
            >
              Use as draft
            </button>
          )}
          {answer.sources.map((s, i) => (
            <details key={s.id}>
              <summary>
                [{i + 1}] {s.name} · {s.kind} ·{" "}
                {new Date(s.at).toLocaleString()}
              </summary>
              {s.body}
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
export function VoiceText({ url, mime }: { url: string; mime: string }) {
  const { token } = useAI(),
    [value, set] = useState("");
  return (
    <>
      <button
        onClick={async () => {
          if (
            !confirm(
              "Send this voice note to Deepgram for a private transcript? Only continue with the speaker’s permission.",
            )
          )
            return;
          try {
            set("Transcribing…");
            const blob = await (await fetch(url)).blob();
            const r = await ai(token, "/speech", blob, {
              "x-consent": "yes",
              "x-audio": mime,
            });
            set(r.text || "No speech detected.");
          } catch (e) {
            set(readable(e));
          }
        }}
      >
        Transcribe
      </button>
      {value && <p>{value}</p>}
    </>
  );
}
