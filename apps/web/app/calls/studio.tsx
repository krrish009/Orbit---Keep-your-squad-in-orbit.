import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  Studio,
  Mood,
  type StudioInput,
  type Admission,
} from "@orbit/shared-types";
import { SlidersHorizontal, X } from "lucide-react";
import { readable } from "../comms/live";
import type { Room } from "livekit-client";
import type { Calls } from "./useCalls";
export function useStudio(pass: Admission, calls: Calls | null) {
  const [data, set] = useState<ReturnType<typeof Studio.parse>>();
  const [error, warn] = useState("");
  const seq = useRef(0);
  const request = calls?.request,
    revision = calls?.callRevision;
  async function submit(input: StudioInput) {
    const n = ++seq.current;
    try {
      const next = Studio.parse(await request?.(input));
      if (n === seq.current) {
        set(next);
        warn("");
      }
    } catch (e) {
      if (n === seq.current) warn(readable(e));
    }
  }
  useEffect(() => {
    const read = () =>
      void submit({ op: "call:studio", action: "read", call: pass.id });
    read();
    const t = setInterval(read, 10000);
    return () => clearInterval(t);
  }, [pass.id, revision, request]);
  return { data, submit, error };
}
export function StudioTools({
  studio,
  room,
  pass,
  children,
}: {
  studio: ReturnType<typeof useStudio>;
  room: Room;
  pass: Admission;
  children?: ReactNode;
}) {
  const { data, submit, error } = studio;
  const [question, ask] = useState(""),
    [options, edit] = useState("Yes, No");
  const [open, toggle] = useState(false);
  const host = data?.host === room.localParticipant.identity;
  const base = { op: "call:studio" as const, call: pass.id };
  const poll = data?.poll;
  return (
    <>
      <button
        title="Call studio"
        aria-label="Call studio"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <SlidersHorizontal />
        {poll && !poll.closed ? "Poll" : "Studio"}
      </button>
      <section
        className="studio-panel"
        hidden={!open}
        aria-label="Call studio panel"
      >
        <div className="studio-title">
          <h3>Call studio</h3>
          <button aria-label="Close studio" onClick={() => toggle(false)}>
            <X />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {data && (
          <>
            <label>
              Shared mode
              <select
                aria-label="Shared mode"
                disabled={!host}
                value={data.mood}
                onChange={(e) =>
                  void submit({
                    ...base,
                    action: "mood",
                    mood: Mood.parse(e.target.value),
                  })
                }
              >
                {Mood.options.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            {pass.mode === "stage" && (
              <>
                <h4>
                  {host
                    ? "Invite speakers"
                    : data.speakers.includes(room.localParticipant.identity)
                      ? "Speaker · Unmute when ready"
                      : "Audience · Raise your hand to speak"}
                </h4>
                {host &&
                  Array.from(room.remoteParticipants.values()).map((p) => {
                    const speaker = data.speakers.includes(p.identity);
                    return (
                      <button
                        key={p.identity}
                        onClick={() =>
                          void submit({
                            ...base,
                            action: "role",
                            user: p.identity,
                            speaker: !speaker,
                          })
                        }
                      >
                        {speaker ? "Return to audience" : "Allow to speak"} ·{" "}
                        {p.name}
                      </button>
                    );
                  })}
              </>
            )}
            {children}
            <h4>Live poll</h4>
            {poll && (
              <>
                <p>
                  {poll.question}
                  {poll.closed ? " · Closed" : ""}
                </p>
                {poll.options.map((v, i) => (
                  <button
                    key={i}
                    className="vote"
                    disabled={poll.closed}
                    aria-pressed={poll.choice === i}
                    onClick={() =>
                      void submit({
                        ...base,
                        action: "vote",
                        poll: poll.id,
                        choice: i,
                      })
                    }
                  >
                    {v} <b>{poll.votes[i]}</b>
                  </button>
                ))}
                {host && !poll.closed && (
                  <button
                    onClick={() =>
                      void submit({ ...base, action: "close", poll: poll.id })
                    }
                  >
                    Close poll
                  </button>
                )}
              </>
            )}
            {host && (!poll || poll.closed) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit({
                    ...base,
                    action: "poll",
                    question,
                    options: options.split(",").map((s) => s.trim()),
                  });
                }}
              >
                <input
                  placeholder="Poll question"
                  aria-label="Poll question"
                  value={question}
                  required
                  maxLength={150}
                  onChange={(e) => ask(e.target.value)}
                />
                <label>
                  2–5 comma-separated choices
                  <input
                    value={options}
                    required
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                <button>Start poll</button>
              </form>
            )}
            {!host && !poll && <p>The host can start a poll.</p>}
          </>
        )}
      </section>
    </>
  );
}
