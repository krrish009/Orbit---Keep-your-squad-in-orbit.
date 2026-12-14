import { Workbench } from "../work";
import { useEffect, useRef, useState } from "react";
import {
  Scene,
  Style,
  styles,
  Nearby,
  Space,
  type Crowd,
  type Sector,
  type Room,
} from "@orbit/shared-types";
import { MonitorPlay, Dices, Mail, Palette, Globe2 } from "lucide-react";
import { useArena } from "../arena/session";
import { readable, type Live } from "../comms/live";
import { Radio } from "./radio";
import { Player, type Change } from "./player";
import "./space.css";

export function Worlds({ live }: { live: Live }) {
  const [desk, toggle] = useState(() =>
    new URLSearchParams(location.search).has("plan"),
  );
  const rooms = live.inbox?.rooms ?? [],
    [id, choose] = useState(
      () => new URLSearchParams(location.search).get("plan") ?? "",
    );
  const room = rooms.find((r) => r.id === id) ?? rooms[0];
  return (
    <section className="arena glass worlds">
      <div className="arena-head">
        <h2>
          <Globe2 />
          Worlds
        </h2>
        <select
          aria-label="World conversation"
          value={room?.id ?? ""}
          onChange={(e) => choose(e.target.value)}
        >
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </div>
      <div className="cluster">
        <button aria-pressed={!desk} onClick={() => toggle(false)}>
          Hangout
        </button>
        <button aria-pressed={desk} onClick={() => toggle(true)}>
          Workbench
        </button>
      </div>
      {room && live.inbox && live.connected ? (
        desk ? (
          <Workbench
            key={room.id + live.inbox.me.id}
            room={room.id}
            user={live.inbox.me.id}
            request={live.request}
          />
        ) : (
          <Visit
            key={room.id + live.inbox.me.id}
            channel={room}
            user={live.inbox.me.id}
            request={live.request}
          />
        )
      ) : (
        <p>
          {live.connected
            ? "Open a conversation in Comms to start a world."
            : "Connecting…"}
        </p>
      )}
    </section>
  );
}
const objects = [
  ["TV & jukebox", MonitorPlay, 21, 29],
  ["Game table", Dices, 74, 65],
  ["Capsules", Mail, 19, 78],
  ["Sketch pad", Palette, 80, 24],
] as const;
function Visit({
  channel,
  user,
  request,
}: {
  channel: Room;
  user: string;
  request: Live["request"];
}) {
  const room = channel.id,
    arena = useArena();
  const [data, set] = useState<Sector>(),
    [people, show] = useState<Crowd>([]),
    [error, warn] = useState(""),
    [panel, open] = useState("Trails");
  const target = useRef({ x: 50, y: 58 }),
    seq = useRef(0);
  const send: Change = async (input) => {
    const n = ++seq.current;
    try {
      const next = Space.parse(await request({ op: "world", room, ...input }));
      if (n === seq.current) set(next);
      if (input.action !== "read") warn("");
      return true;
    } catch (e) {
      warn(readable(e));
      return false;
    }
  };
  useEffect(() => {
    let alive = true,
      timer = 0,
      loop = 0;
    const index = channel.members.findIndex((m) => m.id === user);
    const pos = {
      x: 46 + (index % 3) * 8,
      y: 58 + (Math.floor(index / 3) % 3) * 9,
    };
    target.current = { ...pos };
    async function step() {
      const dx = target.current.x - pos.x,
        dy = target.current.y - pos.y,
        d = Math.max(1, Math.hypot(dx, dy) / 5);
      pos.x += dx / d;
      pos.y += dy / d;
      const start = performance.now();
      try {
        const group = Nearby.parse(
          await request({ op: "world:move", room, ...pos }),
        );
        if (alive) show(group);
      } catch (e) {
        if (alive) {
          show([]);
          warn(readable(e));
        }
      }
      if (alive)
        loop = window.setTimeout(
          step,
          Math.max(0, 100 - performance.now() + start),
        );
    }
    void send({ action: "join" }).then((ok) => {
      if (!alive || !ok) return;
      void step();
      timer = window.setInterval(() => void send({ action: "read" }), 1300);
    });
    return () => {
      alive = false;
      clearInterval(timer);
      clearTimeout(loop);
    };
  }, [room, request]);
  if (!data) return <p>{error || "Entering world…"}</p>;
  const hour = new Date(data.now).getHours(),
    dark = hour >= 18 || hour < 6;
  return (
    <>
      <div className="cluster">
        {Scene.options.map((scene) => (
          <button
            key={scene}
            aria-pressed={data.scene === scene}
            onClick={() => void send({ action: "scene", scene })}
          >
            {scene}
          </button>
        ))}
        <button onClick={() => open("Trails")}>
          Lv {1 + Math.floor(data.xp / 50)} · {data.xp} XP · {data.streak} day
          streak
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div
        className="sector"
        data-scene={data.scene}
        data-night={dark}
        tabIndex={0}
        aria-label="Walk with arrow keys or click to move"
        onKeyDown={(e) => {
          const p = target.current;
          if (!e.key.startsWith("Arrow")) return;
          e.preventDefault();
          p.x = Math.min(
            95,
            Math.max(
              5,
              p.x +
                (e.key === "ArrowLeft" ? -6 : e.key === "ArrowRight" ? 6 : 0),
            ),
          );
          p.y = Math.min(
            88,
            Math.max(
              16,
              p.y + (e.key === "ArrowUp" ? -6 : e.key === "ArrowDown" ? 6 : 0),
            ),
          );
        }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          target.current = {
            x: Math.max(
              5,
              Math.min(95, (100 * (e.clientX - r.left)) / r.width),
            ),
            y: Math.max(
              16,
              Math.min(88, (100 * (e.clientY - r.top)) / r.height),
            ),
          };
        }}
      >
        <div className="skyline">
          {Array.from({ length: 27 }, (_, i) => (
            <i key={i} style={{ height: 25 + ((i * 37) % 66) + "%" }} />
          ))}
        </div>
        <div className="rug" />
        <div className="decor">
          {data.scene === "Café"
            ? "🪴 ☕ 🥐"
            : data.scene === "Rooftop"
              ? "🔭  🪐"
              : "🛋️ 🪴"}
        </div>
        {objects.map(([label, Icon, x, y]) => (
          <button
            key={label}
            style={{ left: x + "%", top: y + "%" }}
            aria-pressed={label === panel}
            onClick={(e) => {
              e.stopPropagation();
              if (label === "Game table") arena.open(room);
              else open(label);
            }}
          >
            <Icon size={21} />
            {label}
          </button>
        ))}
        {people.map((p) => {
          const person = channel.members.find((m) => m.id === p.id);
          return (
            <div
              key={p.id}
              className="walker"
              data-trail={p.style}
              data-near={p.near}
              style={{ left: p.x + "%", top: p.y + "%" }}
            >
              {person?.avatar}
              <small>{p.id === user ? "You" : person?.name}</small>
            </div>
          );
        })}
      </div>
      <div className="cluster">
        <Radio room={room} request={request} people={people} user={user} />
        <small>{people.length} here · Click or use arrows to walk</small>
        <button onClick={() => open("Trails")}>Trails</button>
      </div>
      <div className="station">
        <h3>{panel}</h3>
        <div hidden={panel !== "TV & jukebox"}>
          <Player data={data} send={send} user={user} />
        </div>
        {panel === "Trails" && (
          <>
            <strong>
              {data.streak >= 7
                ? "🏆 Week regular"
                : data.streak >= 3
                  ? "🔥 Three-day streak"
                  : "🌱 Explorer"}{" "}
              ·{" "}
              {data.xp >= 100
                ? "Eclipse unlocked"
                : data.xp >= 50
                  ? "Solar unlocked"
                  : "Rising star"}
            </strong>
            <p>Visit daily for 10 XP. Game wins also unlock avatar trails.</p>
            <div className="cluster">
              {Style.options.map((style) => (
                <button
                  data-trail={style}
                  key={style}
                  disabled={data.xp < styles[style]}
                  aria-pressed={data.style === style}
                  onClick={() => void send({ action: "style", style })}
                >
                  {style} · {styles[style]} XP
                </button>
              ))}
            </div>
          </>
        )}
        {panel === "Capsules" && (
          <>
            <form
              className="cluster"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                if (
                  await send({
                    action: "seal",
                    key: crypto.randomUUID(),
                    body: String(f.get("body")),
                    at: new Date(String(f.get("time"))).getTime(),
                  })
                )
                  form.reset();
              }}
            >
              <input
                required
                aria-label="Capsule message"
                name="body"
                placeholder="Message for future Comms"
                maxLength={2000}
              />
              <input
                required
                name="time"
                aria-label="Unlock time"
                type="datetime-local"
                step="1"
              />
              <button>Seal capsule</button>
            </form>
            {data.pending.map((t, i) => (
              <p key={i}>Delivery scheduled · {new Date(t).toLocaleString()}</p>
            ))}
          </>
        )}
        {panel === "Sketch pad" && <Pad data={data} send={send} />}
      </div>
    </>
  );
}
function Pad({ data, send }: { data: Sector; send: Change }) {
  const [line, draw] = useState<Sector["lines"][number]>([]);
  return (
    <>
      <svg
        aria-label="Sketch pad canvas"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draw([]);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const r = e.currentTarget.getBoundingClientRect(),
            limit = (x: number) => Math.max(0, Math.min(100, 100 * x));
          if (line.length < 120)
            draw([
              ...line,
              {
                x: limit((e.clientX - r.left) / r.width),
                y: limit((e.clientY - r.top) / r.height),
              },
            ]);
        }}
        onPointerUp={() => {
          if (line.length) void send({ action: "draw", line });
          draw([]);
        }}
      >
        {[...data.lines, line].map((l, i) => (
          <polyline
            key={i}
            points={l.map((p) => p.x + "," + p.y).join(" ")}
            fill="none"
            stroke="#8ceaff"
            strokeWidth=".6"
          />
        ))}
      </svg>
      <button onClick={() => void send({ action: "clear" })}>
        Clear sketch
      </button>
    </>
  );
}
