import { useState } from "react";
import {
  avatars,
  RoomId,
  type Snapshot,
  type Person,
} from "@orbit/shared-types";
import { Copy, Plus, Users, Check, ArrowRight, UserPlus } from "lucide-react";
import { type Live } from "./live";
import { Alerts } from "./notifications";
export function Avatar({
  person,
  online,
}: {
  person?: Person;
  online?: boolean;
}) {
  return (
    <span className="face" aria-hidden>
      {person?.avatar ?? <Users />}
      {online && <i />}
    </span>
  );
}
export function Squad({
  live,
  data,
  token,
  close,
}: {
  live: Live;
  data: Snapshot;
  token: string;
  close: () => void;
}) {
  const [name, setName] = useState(data.me.name),
    [avatar, pick] = useState(data.me.avatar);
  const [code, input] = useState(""),
    [title, rename] = useState(""),
    [selected, mark] = useState<string[]>([]);
  const [saved, save] = useState(""),
    [copied, copy] = useState(false);
  const { run, choose, warn } = live;
  const friends = data.contacts.filter((c) => c.status === "accepted");
  async function open(value: unknown) {
    const room = RoomId.safeParse(value);
    if (room.success) {
      choose(room.data);
      close();
    }
  }
  return (
    <div className="squad">
      <div className="eyebrow">My profile</div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run({ op: "profile", name, avatar })) save("Saved");
        }}
      >
        <div className="choices">
          {avatars.map((a) => (
            <button
              type="button"
              key={a}
              aria-pressed={a === avatar}
              onClick={() => {
                pick(a);
                save("");
              }}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="line">
          <input
            aria-label="Display name"
            required
            maxLength={40}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              save("");
            }}
          />
          <button className="accent">{saved || "Save"}</button>
        </div>
      </form>
      <button
        className="code"
        onClick={() =>
          void navigator.clipboard
            .writeText(data.me.code)
            .then(() => copy(true))
            .catch(() => warn("Copy your Squad code manually."))
        }
      >
        {copied ? <Check /> : <Copy />} <span>My code</span>{" "}
        <b>{data.me.code}</b>
      </button>
      <Alerts id={data.me.id} token={token} warn={warn} />
      <h3>Squad</h3>
      <form
        className="line"
        onSubmit={async (e) => {
          e.preventDefault();
          if ((await run({ op: "invite", code })) !== undefined) input("");
        }}
      >
        <input
          aria-label="Squad code"
          placeholder="Enter Squad code"
          required
          maxLength={12}
          value={code}
          onChange={(e) => input(e.target.value)}
        />
        <button className="accent" aria-label="Send invite">
          <UserPlus />
        </button>
      </form>
      {!data.contacts.length && (
        <p>Share your code with a friend to get started.</p>
      )}
      {data.contacts.map((c) => (
        <div className="person" key={c.id}>
          <Avatar person={c} online={c.online} />
          <div className="grow">
            <b>{c.name}</b>
            <p>
              {c.status === "accepted"
                ? c.online
                  ? "Online"
                  : "Offline"
                : c.status === "incoming"
                  ? "Wants to join"
                  : "Request sent"}
            </p>
          </div>
          <button
            aria-label={"Block " + c.name}
            title="Block direct contact"
            onClick={() => {
              if (
                confirm(
                  "Block " +
                    c.name +
                    " and remove this contact? Shared groups remain visible.",
                )
              )
                void run({ op: "review", action: "block", peer: c.id });
            }}
          >
            Block
          </button>
          {c.status === "accepted" ? (
            <button
              title="Message"
              aria-label={"Message " + c.name}
              onClick={async () => open(await run({ op: "dm", peer: c.id }))}
            >
              <ArrowRight />
            </button>
          ) : (
            c.status === "incoming" && (
              <button
                onClick={() =>
                  void run({ op: "friend", action: "accept", peer: c.id })
                }
              >
                Accept
              </button>
            )
          )}
          <button
            onClick={() => {
              if (
                c.status !== "accepted" ||
                confirm("Remove " + c.name + " from your Squad?")
              )
                void run({ op: "friend", action: "remove", peer: c.id });
            }}
          >
            {c.status === "accepted"
              ? "Remove"
              : c.status === "incoming"
                ? "Decline"
                : "Cancel"}
          </button>
        </div>
      ))}
      {friends.length > 0 && (
        <>
          <h3>New group</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await open(await run({ op: "group", title, members: selected }));
            }}
          >
            <input
              placeholder="Group name"
              aria-label="Group name"
              required
              maxLength={40}
              value={title}
              onChange={(e) => rename(e.target.value)}
            />
            {friends.map((f) => (
              <label key={f.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(f.id)}
                  onChange={(e) =>
                    mark(
                      e.target.checked
                        ? [...selected, f.id]
                        : selected.filter((x) => x !== f.id),
                    )
                  }
                />{" "}
                {f.name}
              </label>
            ))}
            <button disabled={!selected.length} className="accent">
              <Plus />
              Create group
            </button>
          </form>
        </>
      )}
    </div>
  );
}
export function Members({ live, data }: { live: Live; data: Snapshot }) {
  const room = live.current!;
  const [title, set] = useState(room.title);
  const owner = room.owner === data.me.id;
  function manage(
    action: "add" | "remove" | "leave" | "rename",
    peer?: string,
  ) {
    void live.run({ op: "manage", room: room.id, action, peer, title });
  }
  return (
    <div className="squad">
      <h3>{room.title}</h3>
      {owner && (
        <form
          className="line"
          onSubmit={(e) => {
            e.preventDefault();
            manage("rename");
          }}
        >
          <input
            aria-label="Rename group"
            value={title}
            maxLength={40}
            required
            onChange={(e) => set(e.target.value)}
          />
          <button>Rename</button>
        </form>
      )}
      {room.members.map((m) => (
        <div className="person" key={m.id}>
          <Avatar person={m} />
          <div className="grow">
            {m.name}
            {m.id === room.owner ? " · Owner" : ""}
          </div>
          {owner && m.id !== room.owner && (
            <button onClick={() => manage("remove", m.id)}>Remove</button>
          )}
        </div>
      ))}
      {owner &&
        data.contacts
          .filter(
            (c) =>
              c.status === "accepted" &&
              !room.members.some((m) => m.id === c.id),
          )
          .map((c) => (
            <button key={c.id} onClick={() => manage("add", c.id)}>
              + Add {c.name}
            </button>
          ))}
      <button
        onClick={() => {
          if (confirm("Leave this group?")) manage("leave");
        }}
      >
        Leave group
      </button>
    </div>
  );
}
