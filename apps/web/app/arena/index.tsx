import { useAI } from "../ai";
import { useEffect, useState } from "react";
import { ArrowLeft, Trophy, Gamepad2 } from "lucide-react";
import { titles } from "@orbit/shared-types";
import { Grid, Prism, Chessboard } from "./boards";
import { LobbyPanel, Seats } from "./lobby";
import { Arcade } from "./arcade";
import { Race } from "./ludo";
import { useArena } from "./session";
export function Arena({ compact = false }: { compact?: boolean }) {
  const {
    solo,
    error,
    room,
    match: m,
    lobby,
    choose,
    target,
    user,
    person,
    name,
    apply,
    busy,
    create,
    connected,
  } = useArena();
  const assistant = useAI();
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!m?.reactions.length) return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [m?.reactions]);
  const b = m?.board,
    player = m?.players.includes(user);
  return (
    <section className={"arena glass " + (compact ? "compact" : "")}>
      {error && <p role="alert">{error}</p>}
      {!connected && <p>Reconnecting…</p>}
      {!target ? (
        <LobbyPanel compact={compact} />
      ) : (
        <>
          <button className="back-list" onClick={() => choose(room?.id ?? "")}>
            <ArrowLeft />
            All matches
          </button>
          {m && room ? (
            <>
              <div className="arena-head">
                <h2>{titles[m.game]}</h2>
                <small>
                  {room.title} · {m.status}
                </small>
              </div>
              <div className="player-list">
                {m.players.map((id, i) => (
                  <span
                    key={id}
                    data-turn={b?.turn === i && m.status === "playing"}
                  >
                    {person(id)?.avatar ?? "🤖"} {name(id)} ·{" "}
                    {m.game === "chess"
                      ? i
                        ? "Black"
                        : "White"
                      : m.game === "grid"
                        ? "XO"[i]
                        : m.game === "prism"
                          ? (b?.counts[i] ?? 0) + " cards"
                          : "P" + (i + 1)}
                  </span>
                ))}
              </div>
              {m.status === "waiting" ? (
                <div className="waiting">
                  <Gamepad2 />
                  <h3>
                    {m.players.length} of {m.seats} seats filled
                  </h3>
                  {player ? (
                    <p>
                      Invitation sent in Comms. The game starts when all seats
                      fill.
                    </p>
                  ) : (
                    <button
                      disabled={busy}
                      className="play"
                      onClick={() =>
                        void apply({ op: "game:join", id: m.id, room: m.room })
                      }
                    >
                      Join game
                    </button>
                  )}
                </div>
              ) : null}
              {m.status === "finished" ? (
                <div className="victory">
                  <Trophy />
                  <h3>{m.winner ? name(m.winner) + " won" : "Match closed"}</h3>
                  <p>{m.reason}</p>
                  {m.winner === user && (
                    <>
                      <strong>
                        +{m.level === "human" ? 25 : 5} XP · {lobby?.xp} total
                      </strong>
                      <progress value={(lobby?.xp ?? 0) % 50 || 50} max={50} />
                    </>
                  )}
                  <button
                    className="play"
                    disabled={busy}
                    onClick={() => create(m.game, m.level, m.seats)}
                  >
                    Rematch
                  </button>
                </div>
              ) : (
                b && (
                  <div className="turn" aria-live="polite">
                    {!player ? "Spectating · " : ""}
                    {m.players[b.turn] === user
                      ? "Your turn"
                      : name(m.players[b.turn]) + " to play"}
                  </div>
                )
              )}
              {b &&
                (m.game === "grid" ? (
                  <Grid b={b} />
                ) : m.game === "ludo" ? (
                  <Race b={b} />
                ) : m.game === "chess" ? (
                  <Chessboard b={b} />
                ) : m.game === "prism" ? (
                  <Prism b={b} />
                ) : (
                  <Arcade key={m.id} game={m.game} b={b} />
                ))}
              <div className="cheers">
                {!solo && (
                  <button
                    onClick={() =>
                      assistant.open({
                        room: m.room,
                        game: m.id,
                        task: "Commentary",
                      })
                    }
                  >
                    Commentary
                  </button>
                )}
                {(["👏", "🔥", "💫", "❤️"] as const).map((icon) => (
                  <button
                    key={icon}
                    disabled={busy}
                    onClick={() =>
                      void apply({
                        op: "game:react",
                        id: m.id,
                        room: m.room,
                        icon,
                      })
                    }
                  >
                    {icon}
                  </button>
                ))}
                {player && m.status !== "finished" && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Close this match for everyone?"))
                        void apply({
                          op: "game:leave",
                          id: m.id,
                          room: m.room,
                        });
                    }}
                  >
                    {m.status === "waiting" ? "Cancel match" : "Resign"}
                  </button>
                )}
              </div>
              <div className="bursts" aria-live="polite">
                {m.reactions
                  .filter((r) => now - r.at < 4000)
                  .map((r) => (
                    <span key={r.user + r.at}>
                      {r.icon} {name(r.user)}
                    </span>
                  ))}
              </div>
            </>
          ) : (
            <p>Opening match…</p>
          )}
        </>
      )}
    </section>
  );
}
export function Invite({ id, room }: { id: string; room: string }) {
  const arena = useArena(),
    m = arena.lobby?.matches.find((v) => v.id === id);
  return (
    <button className="arena-invite" onClick={() => arena.open(room, id)}>
      <Gamepad2 />
      {m && <Seats players={m.players} />}{" "}
      {m?.status === "finished"
        ? "View result"
        : m?.players.includes(arena.user)
          ? "Resume game"
          : m?.status === "waiting"
            ? "Join"
            : "Watch"}
    </button>
  );
}
