import { useEffect, useRef, useState } from "react";
import type { Sector, WorldInput } from "@orbit/shared-types";
type Strip<T> = T extends unknown ? Omit<T, "op" | "room"> : never;
export type Change = (input: Strip<WorldInput>) => Promise<boolean>;
export function Player({
  data,
  send,
  user,
}: {
  data: Sector;
  send: Change;
  user: string;
}) {
  const [allowed, allow] = useState(false),
    [files, set] = useState<File[]>([]),
    [blocked, warn] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const clock = data.clock,
    track = data.queue.find((t) => t.id === clock?.track);
  const file = files.find(
    (f) => f.name === track?.title && f.size === track.size,
  );
  useEffect(() => {
    const v = video.current;
    if (!v || !file) return;
    const url = URL.createObjectURL(file);
    v.src = url;
    return () => {
      v.pause();
      v.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    const v = video.current;
    if (!v || !clock || !file) return;
    const sync = () => {
      const expected =
        clock.seconds +
        (clock.playing ? Math.max(0, data.now - clock.at) / 1000 : 0);
      if (expected >= v.duration) {
        v.pause();
        return;
      }
      if (Math.abs(v.currentTime - expected) > 0.65) v.currentTime = expected;
      if (clock.playing && v.paused)
        void v.play().then(
          () => warn(false),
          () => warn(true),
        );
      else if (!clock.playing) v.pause();
    };
    if (v.readyState) sync();
    v.addEventListener("loadedmetadata", sync);
    return () => v.removeEventListener("loadedmetadata", sync);
  }, [clock, file, data.now]);
  return (
    <>
      <p>
        Choose a local copy on each device. Only the filename, size, votes and
        timing are shared.
      </p>
      <label>
        <input
          type="checkbox"
          checked={allowed}
          onChange={(e) => {
            allow(e.target.checked);
            if (!e.target.checked) set([]);
          }}
        />{" "}
        I have permission to play this media here.
      </label>
      <input
        aria-label="Local media"
        type="file"
        accept="audio/*,video/*"
        disabled={!allowed}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f || !allowed) return;
          set((old) => [...old, f]);
          if (!data.queue.some((t) => t.title === f.name && t.size === f.size))
            void send({
              action: "add",
              clip: {
                title: f.name,
                size: f.size,
                kind: f.type.startsWith("video") ? "video" : "audio",
              },
            });
          e.target.value = "";
        }}
      />
      {track && (
        <strong>
          {track.title}
          {file ? "" : " · Select matching file"}
        </strong>
      )}
      <video
        playsInline
        ref={video}
        hidden={!file || track?.kind === "audio"}
      />
      {blocked && file && (
        <button
          onClick={() =>
            void video.current
              ?.play()
              .then(() => warn(false))
              .catch(() => warn(true))
          }
        >
          Enable playback
        </button>
      )}
      {track && file && (
        <div className="cluster">
          {["Play", "Pause", "Restart"].map((label) => (
            <button
              key={label}
              onClick={() =>
                void send({
                  action: "clock",
                  track: track.id,
                  seconds:
                    label === "Restart" ? 0 : (video.current?.currentTime ?? 0),
                  playing: label !== "Pause",
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {[...data.queue]
        .sort((a, b) => b.votes.length - a.votes.length)
        .map((t) => (
          <div className="cluster" key={t.id}>
            <button
              onClick={() =>
                void send({
                  action: "clock",
                  track: t.id,
                  seconds: 0,
                  playing: true,
                })
              }
            >
              ▶ {t.title}
            </button>
            <button
              aria-pressed={t.votes.includes(user)}
              onClick={() => void send({ action: "vote", track: t.id })}
            >
              ↑ {t.votes.length}
            </button>
            <button
              aria-label={"Remove " + t.title}
              onClick={() => void send({ action: "remove", track: t.id })}
            >
              ×
            </button>
          </div>
        ))}
    </>
  );
}
