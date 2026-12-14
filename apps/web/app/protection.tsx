import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Protection, Queue, type Action } from "@orbit/shared-types";
import { type Live, readable } from "./comms/live";
export function Safety({
  live,
  changed,
}: {
  live: Live;
  changed: (safe: boolean) => void;
}) {
  const [prefs, set] = useState<ReturnType<typeof Protection.parse>>(),
    [queue, show] = useState<ReturnType<typeof Queue.parse>>(),
    [issue, note] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const request = live.request;
  async function review(action: Extract<Action, { op: "review" }>) {
    try {
      show(Queue.parse(await request(action)));
      note("");
    } catch (e) {
      note(readable(e));
    }
  }
  async function settings(settings?: { safe: boolean; minutes: number }) {
    try {
      const data = Protection.parse(await request({ op: "protect", settings }));
      set(data);
      changed(data.safe);
      note(settings ? "Saved. Changes apply to this account." : "");
    } catch (e) {
      note(readable(e));
    }
  }
  useEffect(() => {
    if (live.connected) void settings();
  }, [live.connected, request]);
  return (
    <>
      <button
        title="Safety & privacy"
        aria-label="Safety and privacy"
        aria-pressed={prefs?.safe}
        onClick={() => {
          dialog.current?.showModal();
          void settings();
          void review({ op: "review", action: "read" });
        }}
      >
        <ShieldCheck />
      </button>
      <dialog className="ai-dialog" ref={dialog}>
        <div className="copilot">
          <button
            className="close-ai"
            aria-label="Close safety"
            onClick={() => dialog.current?.close()}
          >
            ✕
          </button>
          <h2>Safety & privacy</h2>
          {prefs && (
            <form
              key={String(prefs.safe) + prefs.minutes}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void settings({
                  safe: f.has("safe"),
                  minutes: Number(f.get("minutes")),
                });
              }}
            >
              <label>
                <input
                  type="checkbox"
                  name="safe"
                  defaultChecked={prefs.safe}
                />{" "}
                Safe mode
              </label>
              <p>
                Limits play, pauses flagged outgoing chat, hides incoming media
                until revealed, and disables your external AI requests and Teen
                Patti. Other members can still share messages. This is a
                voluntary setting.
              </p>
              <label>
                Daily play minutes{" "}
                <input
                  type="number"
                  name="minutes"
                  min="5"
                  max="120"
                  defaultValue={prefs.minutes}
                  required
                />
              </label>
              <p>
                {Math.min(prefs.used, prefs.minutes)} minutes counted today ·
                resets at midnight UTC
              </p>
              <button className="primary">Save protection</button>
            </form>
          )}
          <h3>Blocked contacts</h3>
          <p>
            Block direct contact in Comms → Squad. Shared groups remain visible.
            Unblocking requires a new invitation.
          </p>
          {queue?.blocked.map((p) => (
            <button
              key={p.id}
              onClick={() =>
                void review({ op: "review", action: "unblock", peer: p.id })
              }
            >
              Unblock {p.name}
            </button>
          ))}
          {queue?.moderator && (
            <>
              <h3>Review reports</h3>
              {!queue.cases.length && <p>No reports pending.</p>}
              {queue.cases.map((r) => (
                <article key={r.id}>
                  <p>{r.reason}</p>
                  <blockquote>{r.body}</blockquote>
                  {(["dismiss", "remove"] as const).map((decision) => (
                    <button
                      key={decision}
                      onClick={() => {
                        if (
                          decision === "dismiss" ||
                          confirm("Remove this message for everyone?")
                        )
                          void review({
                            op: "review",
                            action: "resolve",
                            id: r.id,
                            decision,
                          });
                      }}
                    >
                      {decision === "remove" ? "Remove message" : "Dismiss"}
                    </button>
                  ))}
                </article>
              ))}
            </>
          )}
          <p role="status">{issue}</p>
        </div>
      </dialog>
    </>
  );
}
