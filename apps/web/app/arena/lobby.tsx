import { useState } from "react";
import { Game, titles, type Level, type Slug } from "@orbit/shared-types";
import {
  Grid3X3,
  Dices,
  Crown,
  Layers3,
  Plus,
  Trophy,
  Gamepad2,
} from "lucide-react";
import { useArena } from "./session";
const icons = { grid: Grid3X3, ludo: Dices, chess: Crown, prism: Layers3 };
const descriptions = {
  grid: "Three marks in a row",
  ludo: "Race four tokens home",
  chess: "Five minutes per side",
  prism: "Match colour or number",
};
export function Seats({ players }: { players: string[] }) {
  const { name, person } = useArena();
  return (
    <span className="seats">
      {players.map((id) => (
        <span key={id} title={name(id)}>
          {id === "bot" ? "🤖" : (person(id)?.avatar ?? "◌")}
        </span>
      ))}
    </span>
  );
}
export function LobbyPanel({ compact }: { compact: boolean }) {
  const state = useArena();
  const { room, rooms, lobby, choose, create, name, busy } = state;
  const [game, select] = useState<Slug>("grid"),
    [level, difficulty] = useState<Level>("human"),
    [seats, size] = useState(2);
  const max = room
    ? Math.min(room.members.length, game === "ludo" || game === "prism" ? 4 : 2)
    : 0;
  const count = level === "human" ? Math.min(max, seats) : 2;
  const scores = lobby?.leaders.filter((v) => v.game === game) ?? [];
  return (
    <>
      <div className="arena-head">
        <h2>
          <Gamepad2 />
          Arena
        </h2>
        {!compact && (
          <select
            aria-label="Arena conversation"
            value={room?.id ?? ""}
            onChange={(e) => choose(e.target.value)}
          >
            {rooms.map((r) => (
              <option value={r.id} key={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        )}
        <small>{lobby?.xp ?? 0} XP</small>
      </div>
      <div className="arena-picker">
        {Game.options.map((g) => {
          const Icon = icons[g];
          return (
            <button
              key={g}
              data-game={g}
              aria-pressed={game === g}
              onClick={() => {
                select(g);
                size(2);
              }}
            >
              <Icon />
              <strong>{titles[g]}</strong>
              <span>{descriptions[g]}</span>
            </button>
          );
        })}
      </div>
      {room ? (
        <div className="matchmaking">
          <select
            aria-label="Opponent"
            value={level}
            onChange={(e) => difficulty(e.target.value as Level)}
          >
            <option value="human">Squad</option>
            <option value="easy">Easy bot</option>
            <option value="hard">
              {game === "chess" ? "Stockfish" : "Hard bot"}
            </option>
          </select>
          {level === "human" && max > 2 && (
            <select
              aria-label="Seats"
              value={count}
              onChange={(e) => size(+e.target.value)}
            >
              {[2, 3, 4]
                .filter((n) => n <= max)
                .map((n) => (
                  <option value={n} key={n}>
                    {n} seats
                  </option>
                ))}
            </select>
          )}
          <button
            className="play"
            disabled={busy || count < 2}
            onClick={() => create(game, level, count)}
          >
            <Plus />
            {level === "human" ? "Invite to play" : "Play bot"}
          </button>
        </div>
      ) : (
        <p>Open Comms and start a conversation with a Squad member to play.</p>
      )}
      <div className="arena-columns">
        <section>
          <h3>Matches</h3>
          {!lobby?.matches.length && (
            <p>Start the first match in this conversation.</p>
          )}
          {lobby?.matches.map((m) => (
            <button
              key={m.id}
              className="match-row"
              onClick={() => choose(m.room, m.id)}
            >
              <Seats players={m.players} />
              <span>
                {titles[m.game]}
                <small>
                  {m.status === "finished"
                    ? m.winner
                      ? name(m.winner) + " won"
                      : m.reason
                    : m.players.length + " / " + m.seats + " seats"}
                </small>
              </span>
              <b>
                {m.status === "finished"
                  ? "Result"
                  : m.players.includes(state.user)
                    ? "Resume"
                    : m.status === "waiting"
                      ? "Open"
                      : "Watch"}
              </b>
            </button>
          ))}
        </section>
        <section>
          <h3>
            <Trophy />
            {titles[game]} wins
          </h3>
          {scores.map((s, i) => (
            <div className="score" key={s.id}>
              <small>#{i + 1}</small>
              {name(s.id)}
              <b>{s.wins}</b>
            </div>
          ))}
          {!scores.length && (
            <p>Squad wins appear here. Bot matches award XP only.</p>
          )}
        </section>
      </div>
    </>
  );
}
