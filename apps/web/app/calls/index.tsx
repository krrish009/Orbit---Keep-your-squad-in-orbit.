import dynamic from "next/dynamic";
import { createContext, useContext, useEffect, useState } from "react";
import {
  Phone,
  PhoneOff,
  Video,
  Radio,
  X,
  History,
  Search,
} from "lucide-react";
import type { Call, Room } from "@orbit/shared-types";
import { Avatar } from "../comms/squad";
import type { Calls } from "./useCalls";
const Stage = dynamic(() => import("./stage"), {
  ssr: false,
  loading: () => <div className="loading">Preparing media…</div>,
});
export const CallContext = createContext<Calls | null>(null);
export function Dial({ room, stage = false }: { room: Room; stage?: boolean }) {
  const calls = useContext(CallContext);
  if (!calls || room.members.length < 2) return null;
  const current = calls.history.find((c) => c.room === room.id && !c.ended);
  return (
    <div className="dial-actions">
      {current ? (
        <button
          disabled={calls.busy}
          onClick={() => void calls.enter({ call: current.id })}
        >
          <Radio />
          Join {current.mode}
        </button>
      ) : (
        <>
          <button
            aria-label={"Voice call " + room.title}
            title="Voice call"
            disabled={calls.busy}
            onClick={() => void calls.enter({ room: room.id, mode: "voice" })}
          >
            <Phone />
          </button>
          <button
            aria-label={"Video call " + room.title}
            title="Video call"
            disabled={calls.busy}
            onClick={() => void calls.enter({ room: room.id, mode: "video" })}
          >
            <Video />
          </button>
          {stage && (
            <button
              aria-label={"Host stage " + room.title}
              title="Host stage"
              disabled={calls.busy}
              onClick={() => void calls.enter({ room: room.id, mode: "stage" })}
            >
              <Radio />
            </button>
          )}
        </>
      )}
    </div>
  );
}
function Ring({
  call,
  calls,
  title,
}: {
  call: Call;
  calls: Calls;
  title?: string;
}) {
  useEffect(() => {
    const original = document.title;
    document.title = "Incoming " + call.mode + " call · " + call.caller;
    navigator.vibrate?.([180, 120, 180]);
    return () => {
      document.title = original;
      navigator.vibrate?.(0);
    };
  }, [call.id, call.mode, call.caller]);
  return (
    <section className="incoming" role="alertdialog" aria-label="Incoming call">
      <div className="eyebrow">
        <Radio /> Incoming {call.mode} call
      </div>
      <h3>{call.caller}</h3>
      {title !== call.caller && <p>{title}</p>}
      <p>
        {call.mode === "stage" ? "Join as audience." : "Answer with your "}
        {call.mode === "stage"
          ? " Your microphone stays off."
          : call.mode === "video"
            ? "microphone and camera."
            : "microphone."}
      </p>
      <div>
        <button
          className="hangup"
          aria-label="Decline call"
          onClick={() => void calls.decline(call.id)}
        >
          <PhoneOff />
          Decline
        </button>
        <button
          className="answer"
          disabled={calls.busy}
          onClick={() => void calls.enter({ call: call.id })}
        >
          <Phone />
          Answer
        </button>
      </div>
    </section>
  );
}
export function CallOverlay({ calls, rooms }: { calls: Calls; rooms: Room[] }) {
  const { pass, incoming, active } = calls;
  if (pass)
    return (
      <Stage
        key={pass.id}
        active={active}
        pass={pass}
        leave={calls.leave}
        conversation={rooms.find((r) => r.id === pass.room)}
      />
    );
  return (
    <>
      {incoming && (
        <Ring
          call={incoming}
          calls={calls}
          title={rooms.find((r) => r.id === incoming.room)?.title}
        />
      )}
      {calls.issue && (
        <div role="alert" className="call-issue">
          {calls.issue}
          <button
            aria-label="Dismiss call error"
            onClick={() => calls.report("")}
          >
            <X />
          </button>
        </div>
      )}
    </>
  );
}
export function CallHub({
  calls,
  rooms,
  user,
  comms,
}: {
  calls: Calls;
  rooms: Room[];
  user: string;
  comms: () => void;
}) {
  const [query, set] = useState("");
  const list = rooms.filter(
    (r) =>
      r.members.length > 1 &&
      r.title.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="call-hub">
      <section className="glass">
        <div className="eyebrow">
          <Radio />
          Squad channel
        </div>
        <h2>Start a call</h2>
        <label className="call-search">
          <Search />
          <input
            type="search"
            placeholder="Find a conversation"
            aria-label="Find a conversation"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {list.map((r) => (
          <div className="call-row" key={r.id}>
            <Avatar
              person={
                r.kind === "dm"
                  ? r.members.find((m) => m.id !== user)
                  : undefined
              }
            />
            <div>
              <b>{r.title}</b>
              <p>
                {r.kind === "dm" ? "Direct" : r.members.length + " members"}
              </p>
            </div>
            <Dial room={r} stage />
          </div>
        ))}
        {!list.length && (
          <p>
            {query
              ? "No matching conversations."
              : "Start a direct or group conversation in Comms to call your Squad."}
          </p>
        )}
        <button className="open-comms" onClick={comms}>
          Open Comms →
        </button>
      </section>
      <section className="glass">
        <div className="eyebrow">
          <History />
          Activity
        </div>
        <h2>Recent calls</h2>
        {!calls.history.length && <p>Your call history will appear here.</p>}
        {calls.history.map((c) => {
          const room = rooms.find((r) => r.id === c.room);
          const duration =
            c.ended && c.answered
              ? Math.floor((c.ended - c.answered) / 1000)
              : null;
          return (
            <div key={c.id} className="call-row">
              {c.mode === "video" ? <Video /> : <Phone />}
              <div>
                <b>{room?.title || c.caller}</b>
                <p>
                  {c.starter === user ? "Outgoing" : "Incoming"} ·{" "}
                  {c.outcome ?? (c.answered ? "In progress" : "Ringing")}
                  {duration !== null
                    ? " · " +
                      Math.floor(duration / 60) +
                      "m " +
                      (duration % 60) +
                      "s"
                    : ""}
                </p>
              </div>
              {c.ended ? (
                <time>
                  {new Date(c.started).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
              ) : (
                <button
                  disabled={calls.busy}
                  onClick={() => void calls.enter({ call: c.id })}
                >
                  {c.joined ? "Rejoin" : "Join"} {c.mode}
                </button>
              )}
            </div>
          );
        })}
      </section>
    </section>
  );
}
