import { useState, useEffect, useRef } from "react";
import { Lounge, type Action } from "@orbit/shared-types";
import { ListChecks } from "lucide-react";
import { readable, type Live } from "./live";
export function Extras({ room, live }: { room: string; live: Live }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, set] = useState<ReturnType<typeof Lounge.parse>>(),
    [error, warn] = useState(""),
    [opened, open] = useState(false);
  const [values, edit] = useState(""),
    [result, pick] = useState("");
  const [busy, wait] = useState(false);
  const request = live.request;
  async function run(a: Extract<Action, { op: "social" }>) {
    if (a.action !== "read") {
      wait(true);
      warn("");
    }
    try {
      set(Lounge.parse(await request(a)));
      return true;
    } catch (e) {
      warn(readable(e));
      return false;
    } finally {
      if (a.action !== "read") wait(false);
    }
  }
  useEffect(() => {
    if (!opened) return;
    const read = () => void run({ room, op: "social", action: "read" });
    read();
    const t = setInterval(read, 3000);
    return () => clearInterval(t);
  }, [opened, request, room]);
  const choices = values
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <>
      <button
        aria-label="Polls and temporary chat"
        title="Polls and temporary chat"
        onClick={() => {
          open(true);
          dialog.current?.showModal();
        }}
      >
        <ListChecks />
      </button>
      <dialog
        className="ai-dialog"
        ref={dialog}
        onClose={() => {
          open(false);
          set(undefined);
        }}
      >
        <div className="copilot">
          <button
            className="close-ai"
            aria-label="Close polls"
            onClick={() => dialog.current?.close()}
          >
            ✕
          </button>
          <h2>Polls & decisions</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              if (
                await run({
                  op: "social",
                  room,
                  action: "poll",
                  question: String(new FormData(f).get("question")),
                  options: choices,
                })
              ) {
                f.reset();
                edit("");
                pick("");
              }
            }}
          >
            <input
              name="question"
              aria-label="Question"
              placeholder="Poll question"
              maxLength={180}
              required
            />
            <input
              aria-label="Options"
              value={values}
              onChange={(e) => edit(e.target.value)}
              placeholder="2–6 options, comma separated"
              required
            />
            <div className="tasks">
              <button disabled={busy || choices.length < 2}>Post poll</button>
              <button
                type="button"
                disabled={choices.length < 2}
                onClick={() =>
                  pick(choices[Math.floor(Math.random() * choices.length)])
                }
              >
                Pick for me
              </button>
            </div>
            {result && <output>{result}</output>}
          </form>
          {data?.polls.map((p) => (
            <section key={p.id}>
              <p>{p.question}</p>
              <div className="tasks">
                {p.options.map((x, i) => (
                  <button
                    key={i}
                    disabled={busy}
                    aria-pressed={p.choice === i}
                    onClick={() =>
                      void run({
                        op: "social",
                        room,
                        action: "vote",
                        poll: p.id,
                        choice: i,
                      })
                    }
                  >
                    {x} · {p.counts[i]}
                  </button>
                ))}
              </div>
            </section>
          ))}
          <hr />
          <h2>Temporary chat</h2>
          <p>
            Everyone in this conversation can read the last 60 posts. The room
            clears one hour after the first post. Anonymous hides your name from
            peers. It cannot prevent screenshots or identification by context.
          </p>
          {data && data.posts.length > 0 && (
            <small>Clears at {new Date(data.until).toLocaleTimeString()}</small>
          )}
          {data?.posts.map((p, i) => (
            <p key={i}>
              <strong>{p.label}</strong> · {p.text}
            </p>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget,
                form = new FormData(f);
              if (
                await run({
                  op: "social",
                  room,
                  action: "post",
                  text: String(form.get("post")),
                  anonymous: form.has("anonymous"),
                  consent: form.has("consent"),
                })
              )
                f.reset();
            }}
          >
            <input
              aria-label="Temporary post"
              name="post"
              maxLength={180}
              placeholder="Ask a question…"
              required
            />
            <label>
              <input type="checkbox" name="anonymous" /> Hide my name
            </label>
            <label>
              <input type="checkbox" name="consent" /> Allow Claude to review
              this post if flagged
            </label>
            <button disabled={busy}>Post temporarily</button>
          </form>
          {error && <p role="alert">{error}</p>}
        </div>
      </dialog>
    </>
  );
}
