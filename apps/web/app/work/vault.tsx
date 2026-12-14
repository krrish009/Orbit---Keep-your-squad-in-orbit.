import { useState, useEffect, useRef } from "react";
import { Envelopes, type Action } from "@orbit/shared-types";
import { type Live, readable } from "../comms/live";
import { useAI } from "../ai";
import { unlock, secret, seal, reveal } from "./crypto";
export function PrivateRoom({
  room,
  user,
  request,
}: {
  room: string;
  user: string;
  request: Live["request"];
}) {
  const [input, edit] = useState(""),
    [key, setKey] = useState<CryptoKey>(),
    [draft, write] = useState(""),
    [issue, warn] = useState(""),
    [messages, set] = useState<{ sender: string; id: string; text: string }[]>(
      [],
    );
  const { rooms } = useAI(),
    members = rooms.find((r) => r.id === room)?.members;
  const seq = useRef(0);
  async function refresh(op: Partial<Extract<Action, { op: "vault" }>> = {}) {
    if (!key) return;
    const n = ++seq.current;
    try {
      const rows = Envelopes.parse(await request({ ...op, op: "vault", room }));
      const list = await Promise.all(
        rows.map(async (p) => ({
          sender: p.sender,
          id: p.id,
          text: await reveal(key!, room, p).catch(
            () => "Locked · different key or invalid message",
          ),
        })),
      );
      if (seq.current === n) {
        set(list);
        warn("");
      }
      return true;
    } catch (e) {
      if (seq.current === n) {
        set([]);
        warn(readable(e));
      }
      return false;
    }
  }
  useEffect(() => {
    if (!key) return;
    void refresh();
    const t = setInterval(() => void refresh(), 2200);
    return () => {
      clearInterval(t);
      seq.current++;
    };
  }, [key, room]);
  function lock() {
    setKey(undefined);
    set([]);
    write("");
    edit("");
    warn("");
    seq.current++;
  }
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) lock();
      }}
    >
      <summary>Private text room</summary>
      <p>
        Only messages here use end-to-end encryption. Share a new key outside
        Orbit with trusted members. Save it before unlocking. Closing this panel
        forgets it. Use a fresh key after membership changes.
      </p>
      {!key ? (
        <div className="cluster">
          <input
            aria-label="Room key"
            autoComplete="off"
            type="password"
            value={input}
            onChange={(e) => edit(e.target.value.trim())}
          />
          <button onClick={() => edit(secret())}>Generate key</button>
          <button
            disabled={!input}
            onClick={() =>
              void navigator.clipboard.writeText(input).then(
                () => warn("Copied. Store it securely."),
                () => warn("Clipboard unavailable."),
              )
            }
          >
            Copy key
          </button>
          <button
            onClick={async () => {
              try {
                setKey(await unlock(input));
                edit("");
              } catch (e) {
                warn(readable(e));
              }
            }}
          >
            Unlock room
          </button>
        </div>
      ) : (
        <>
          {messages.map((m) => (
            <div className="cluster" key={m.id}>
              <strong>
                {members?.find((p) => p.id === m.sender)?.name ??
                  "Former member"}
              </strong>
              <span>{m.text}</span>
              {m.sender === user && (
                <button onClick={() => void refresh({ remove: m.id })}>
                  Delete encrypted message
                </button>
              )}
            </div>
          ))}
          <form
            className="cluster"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              try {
                if (
                  await refresh({ packet: await seal(key, room, user, draft) })
                )
                  write("");
              } catch (e) {
                warn(readable(e));
              }
            }}
          >
            <input
              aria-label="Private message"
              autoComplete="off"
              maxLength={1000}
              required
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
            <button>Send encrypted</button>
            <button type="button" onClick={lock}>
              Lock
            </button>
          </form>
        </>
      )}
      {issue && <p role="status">{issue}</p>}
    </details>
  );
}
