import { useState } from "react";
import { Grid2X2, PanelTop, CircleDot } from "lucide-react";
import type { Room as MediaRoom } from "livekit-client";
import type { Person } from "@orbit/shared-types";
import { Sound, Tile } from "./tile";
import type { MediaState } from "./media";
const layouts = [
  ["Grid", Grid2X2],
  ["Spotlight", PanelTop],
  ["Bubbles", CircleDot],
] as const;
type Layout = (typeof layouts)[number][0];
export function Layouts({
  room,
  media,
  people,
}: {
  room: MediaRoom;
  media: MediaState;
  people: Person[];
}) {
  const [layout, select] = useState<Layout>("Grid");
  const [pinned, pin] = useState("");
  const peers = Array.from(room.remoteParticipants.values());
  const members = [...peers, room.localParticipant];
  const cameras = members.map((p) => ({ p, screen: false, key: p.identity }));
  const screens = members
    .filter((p) => p.isScreenShareEnabled)
    .map((p) => ({ p, screen: true, key: p.identity + "-screen" }));
  const all = [...screens, ...cameras];
  const mode = screens.length ? "Spotlight" : layout;
  const chosen =
    all.find((t) => t.key === pinned) ??
    screens[0] ??
    all.find((t) => t.p === room.activeSpeakers[0]) ??
    all[0];
  const tiles =
    mode === "Spotlight" ? [chosen, ...all.filter((t) => t !== chosen)] : all;
  return (
    <>
      {peers.map((p) => (
        <Sound participant={p} key={p.sid} />
      ))}
      <div className="layout-switch" role="group" aria-label="Call layout">
        {layouts.map(([name, Icon]) => (
          <button
            key={name}
            aria-label={name}
            title={name}
            aria-pressed={mode === name}
            disabled={!!screens.length && name !== "Spotlight"}
            onClick={() => {
              select(name);
              pin("");
            }}
          >
            <Icon />
          </button>
        ))}
      </div>
      <div
        className="call-grid"
        data-layout={mode}
        data-single={tiles.length === 1}
      >
        {tiles.map(({ p, key, screen }) => (
          <Tile
            room={room}
            key={key}
            participant={p}
            screen={screen}
            hand={media.hands.includes(p.identity)}
            low={media.low}
            warn={media.warn}
            avatar={people.find((m) => m.id === p.identity)?.avatar}
            pin={() => {
              pin(pinned === key ? "" : key);
              select("Spotlight");
            }}
          />
        ))}
      </div>
    </>
  );
}
