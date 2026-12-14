import { useContext, useEffect, useRef, useState } from "react";
import { CallContext } from "../calls";
import { ai, useAI } from "../ai";
import { readable } from "../comms/live";
import type { Tools } from "./index";
export function Planner({ room, user, data, run }: Tools) {
  const calls = useContext(CallContext),
    { token, open } = useAI();
  const [title, write] = useState(""),
    [time, when] = useState(""),
    [event, plan] = useState(false),
    [status, note] = useState(""),
    [on, set] = useState(false),
    [busy, wait] = useState(false);
  const recording = useRef(0);
  const rec = useRef<MediaRecorder | null>(null);
  const selected = new URLSearchParams(location.search).get("event");
  const active = calls?.history.find((c) => c.room === room && !c.ended);
  const link = (id: string) =>
    location.origin + "/?plan=" + room + "&event=" + id;
  useEffect(
    () => () => {
      recording.current++;
      const r = rec.current;
      if (r) {
        r.ondataavailable = null;
        r.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );
  async function speak() {
    if (on) {
      rec.current?.stop();
      return;
    }
    if (
      !confirm(
        "Send up to 25 seconds of microphone audio to Deepgram for a private task draft?",
      )
    )
      return;
    wait(true);
    note("");
    const ticket = ++recording.current;
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (recording.current !== ticket) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = (rec.current = new MediaRecorder(stream));
      r.onerror = () => {
        r.ondataavailable = null;
        r.stream.getTracks().forEach((t) => t.stop());
        set(false);
        note("Recording failed.");
      };
      r.ondataavailable = async (e) => {
        set(false);
        wait(true);
        r.stream.getTracks().forEach((t) => t.stop());
        try {
          const { text } = await ai(token, "/speech", e.data, {
            "x-consent": "yes",
            "x-audio": r.mimeType.split(";")[0],
          });
          write(
            text
              .replace(/^(add task|remind me to|create task)\s*/i, "")
              .slice(0, 160),
          );
          note("Check the title and choose a time before saving.");
        } catch (e) {
          note(readable(e));
        } finally {
          wait(false);
        }
      };
      r.start();
      set(true);
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 25000);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      note(readable(e));
    } finally {
      wait(false);
    }
  }
  return (
    <details open={!!selected}>
      <summary>My tasks & squad calls</summary>
      <form
        className="cluster"
        onSubmit={async (e) => {
          e.preventDefault();
          const at = new Date(time).getTime();
          if (
            await run(
              event
                ? { action: "schedule", title, at }
                : { action: "task", title, due: time ? at : null },
            )
          ) {
            write("");
            when("");
            note(event ? "Shared with the room." : "Saved privately.");
          }
        }}
      >
        <select
          aria-label="Plan type"
          value={event ? "call" : "task"}
          onChange={(e) => plan(e.target.value === "call")}
        >
          <option value="task">Private task</option>
          <option value="call">Squad call</option>
        </select>
        <input
          aria-label="Plan title"
          required
          placeholder="What’s next?"
          value={title}
          maxLength={160}
          onChange={(e) => write(e.target.value)}
        />
        <input
          aria-label="Plan time"
          type="datetime-local"
          value={time}
          required={event}
          onChange={(e) => when(e.target.value)}
        />
        <button type="button" disabled={busy} onClick={() => void speak()}>
          {on ? "Stop recording" : "Voice draft"}
        </button>
        <button
          type="button"
          disabled={!title}
          onClick={() =>
            open({
              room,
              draft: title,
              task: "Task draft",
              insert: (t) => write(t.slice(0, 160)),
            })
          }
        >
          Extract task
        </button>
        <button disabled={busy || on}>
          {event ? "Schedule call" : "Save task"}
        </button>
      </form>
      {status && <p role="status">{status}</p>}
      {data.todos.map((t) => (
        <div className="cluster" key={t.id}>
          <label>
            <input
              type="checkbox"
              checked={t.done}
              onChange={() =>
                void run({ action: "check", id: t.id, done: !t.done })
              }
            />{" "}
            {t.title}
          </label>
          <small>{t.due && new Date(t.due).toLocaleString()}</small>
          <button onClick={() => void run({ action: "delete", id: t.id })}>
            Delete task
          </button>
        </div>
      ))}
      {data.events.map((t) => (
        <div key={t.id} className="cluster">
          <strong>
            {t.id === selected ? "Selected · " : ""}
            {t.title}
          </strong>
          <time>{new Date(t.at).toLocaleString()}</time>
          <button
            onClick={() =>
              void navigator.clipboard.writeText(link(t.id)).then(
                () => note("Call link copied."),
                () => note(link(t.id)),
              )
            }
          >
            Copy call link
          </button>
          <button
            disabled={!calls || calls.busy}
            onClick={() =>
              void calls?.enter(
                active ? { call: active.id } : { room, mode: "video" },
              )
            }
          >
            {active ? "Join call" : "Start video call"}
          </button>
          {t.creator === user && (
            <button onClick={() => void run({ action: "cancel", id: t.id })}>
              Cancel event
            </button>
          )}
        </div>
      ))}
    </details>
  );
}
