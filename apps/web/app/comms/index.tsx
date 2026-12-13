import { useState } from "react";
import { Search, Users, X, MessagesSquare, UserPlus } from "lucide-react";
import { OrbitMap } from "../OrbitMap";
import { Squad, Members, Avatar } from "./squad";
import { Thread, time } from "./thread";
import type { Live } from "./live";
import "./comms.css";
export function Comms({ live, token }: { live: Live; token: string }) {
  const [panel, set] = useState<"squad" | "members" | "">("");
  const [query, search] = useState("");
  const data = live.inbox;
  if (!data)
    return (
      <div className="glass loading">
        {live.error || "Connecting to Comms…"}
      </div>
    );
  const incoming = data.contacts.filter((c) => c.status === "incoming").length;
  const filtered = data.rooms.filter((r) =>
    (r.title + " " + r.preview + " " + r.members.map((m) => m.name).join(" "))
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const details =
    panel === "squad" ||
    (panel === "members" && live.current?.kind === "group");
  return (
    <div className="comms" data-chat={!!live.current} data-detail={!!details}>
      <section className="glass threads">
        <div className="line">
          <h2 className="grow">Comms</h2>
          <button
            className="accent"
            aria-label="Open Squad"
            onClick={() => set("squad")}
          >
            <UserPlus />
            {incoming || ""}
          </button>
        </div>
        <div className="search">
          <Search />
          <input
            type="search"
            aria-label="Search conversations"
            placeholder="Search conversations"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="scroll">
          {filtered.map((r) => {
            const peer = r.members.find((p) => p.id !== data.me.id);
            return (
              <button
                className="room"
                key={r.id}
                aria-pressed={live.current?.id === r.id}
                onClick={() => {
                  live.choose(r.id);
                  set("");
                }}
              >
                <Avatar
                  person={r.kind === "dm" ? peer : undefined}
                  online={
                    r.kind === "dm" &&
                    data.contacts.some((c) => c.id === peer?.id && c.online)
                  }
                />
                <span className="grow">
                  <b>{r.title}</b>
                  <span>{r.preview || "Start chatting"}</span>
                </span>
                <span className="stamp">
                  {time(r.updated)}
                  {r.unread > 0 && <i>{r.unread}</i>}
                </span>
              </button>
            );
          })}
          {!filtered.length && (
            <div className="empty">
              <MessagesSquare />
              <h3>{query ? "No matches" : "No conversations yet"}</h3>
              <p>
                {query
                  ? "Try a name or recent message."
                  : "Add someone to your Squad to start chatting."}
              </p>
              <button onClick={() => set("squad")}>
                <Users />
                Open Squad
              </button>
            </div>
          )}
        </div>
        <button className="identity" onClick={() => set("squad")}>
          <Avatar person={data.me} online={live.connected} />
          <div className="grow">
            <b>{data.me.name}</b>
            <p>{live.connected ? "My Squad" : "Reconnecting…"}</p>
          </div>
          <Users />
        </button>
      </section>
      <section className="glass stage">
        {live.current ? (
          <Thread
            key={live.current.id}
            live={live}
            token={token}
            data={data}
            members={() => set("members")}
          />
        ) : (
          <div className="welcome">
            <OrbitMap />
            <h2>Your space to talk</h2>
            <p>Select a conversation or connect with your Squad.</p>
            <button className="accent" onClick={() => set("squad")}>
              <UserPlus />
              Manage Squad
            </button>
          </div>
        )}
      </section>
      {details && (
        <section className="glass pane">
          <button
            className="close"
            aria-label="Close panel"
            onClick={() => set("")}
          >
            <X />
          </button>
          {panel === "squad" ? (
            <Squad
              live={live}
              data={data}
              token={token}
              close={() => set("")}
            />
          ) : (
            <Members live={live} data={data} />
          )}
        </section>
      )}
      {(live.error || live.failed) && (
        <div role="alert" className="toast">
          {live.failed || live.error}
          {live.failed ? (
            <>
              <button onClick={live.retry}>Retry</button>
              <button onClick={live.discard}>Discard</button>
            </>
          ) : (
            <button aria-label="Dismiss" onClick={() => live.warn("")}>
              <X />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
