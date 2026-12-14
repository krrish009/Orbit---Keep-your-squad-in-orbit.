import { useContext } from "react";
import { CallContext } from "./index";
import { CameraTools } from "./camera";
import { Effects } from "./effects";
import { StudioTools, useStudio } from "./studio";
import { Subtitles } from "../ai/captions";
import { Arena } from "../arena";
import { useArena } from "../arena/session";
import { Gamepad2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Hand,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  PhoneOff,
  Smile,
  Radio,
  Volume2,
  X,
} from "lucide-react";
import type { Room, Admission, Call } from "@orbit/shared-types";
import { emojis } from "@orbit/shared-types";
import { useMedia } from "./media";
import { Layouts } from "./layout";
export function duration(seconds: number) {
  const n = Math.max(0, Math.floor(seconds));
  return (
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0")
  );
}
function Clock({ start }: { start: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <time>{duration((now - start) / 1000)}</time>;
}
export default function Stage({
  pass,
  conversation,
  active,
  leave,
}: {
  pass: Admission;
  conversation?: Room;
  active?: Call;
  leave: (reason?: string) => void;
}) {
  const arena = useArena();
  const studio = useStudio(pass, useContext(CallContext));
  const media = useMedia(pass, leave);
  const { room, status, low, setLow, hands, warning, warn, signal, act } =
    media;
  const [picker, pick] = useState(false);
  const me = room?.localParticipant;
  const hand = me && hands.includes(me.identity);
  const ringing =
    status === "Connected" &&
    !active?.answered &&
    !room?.remoteParticipants.size;
  return (
    <section
      className="call-stage"
      data-gaming={arena.panel}
      data-mode={studio.data?.mood}
      role="dialog"
      aria-modal="true"
      aria-label="Live call"
    >
      <div className="call-top">
        <div>
          <b>{conversation?.title || "Squad call"}</b>
          <span role="status">
            {ringing ? "Ringing…" : status} ·{" "}
            {(room?.remoteParticipants.size ?? 0) + 1} in room
          </span>
        </div>
        <button
          aria-label="In-call games"
          aria-pressed={arena.panel}
          onClick={() => {
            if (!arena.panel) arena.choose(pass.room);
            arena.toggle(!arena.panel);
          }}
        >
          <Gamepad2 />
          {arena.panel ? "Close" : "Arena"}
        </button>
        {room && (
          <StudioTools room={room} pass={pass} studio={studio}>
            <CameraTools room={room} />
            <Effects room={room} />
          </StudioTools>
        )}
        {room && <Subtitles room={room} pass={pass} />}
        {active?.answered && <Clock start={active.answered} />}
      </div>
      {room ? (
        <Layouts
          room={room}
          people={conversation?.members ?? []}
          media={media}
        />
      ) : (
        <div className="dial">
          <Radio />
          Connecting to LiveKit…
        </div>
      )}
      {arena.panel && <Arena compact />}
      {warning && (
        <div className="call-warning" role="alert">
          {warning}
          <button aria-label="Dismiss call warning" onClick={() => warn("")}>
            <X />
          </button>
        </div>
      )}
      {room && !room.canPlaybackAudio && (
        <button
          className="enable-audio"
          onClick={() => void act(() => room.startAudio())}
        >
          <Volume2 />
          Enable audio
        </button>
      )}
      <div className="call-bursts" aria-live="polite">
        {media.bursts.map((b) => (
          <div key={b.id}>
            {b.icon} <small>{b.name}</small>
          </div>
        ))}
      </div>
      <div className="call-controls">
        {me && (
          <>
            <button
              disabled={me.permissions?.canPublish === false}
              title="Microphone"
              aria-label={me.isMicrophoneEnabled ? "Mute" : "Unmute"}
              aria-pressed={me.isMicrophoneEnabled}
              onClick={() =>
                void act(() => me.setMicrophoneEnabled(!me.isMicrophoneEnabled))
              }
            >
              {me.isMicrophoneEnabled ? <Mic /> : <MicOff />}
            </button>
            <button
              title={low ? "Disable low data to use camera" : "Camera"}
              disabled={low || me.permissions?.canPublish === false}
              aria-label={me.isCameraEnabled ? "Stop camera" : "Start camera"}
              aria-pressed={me.isCameraEnabled}
              onClick={() =>
                void act(() => me.setCameraEnabled(!me.isCameraEnabled))
              }
            >
              {me.isCameraEnabled ? <Video /> : <VideoOff />}
            </button>
            <button
              disabled={me.permissions?.canPublish === false}
              title="Screen sharing"
              aria-label={
                me.isScreenShareEnabled ? "Stop sharing" : "Share screen"
              }
              aria-pressed={me.isScreenShareEnabled}
              onClick={() =>
                void act(() =>
                  me.setScreenShareEnabled(!me.isScreenShareEnabled, {
                    audio: false,
                  }),
                )
              }
            >
              {me.isScreenShareEnabled ? <MonitorOff /> : <MonitorUp />}
            </button>
            <button
              title="Raise hand"
              aria-label={hand ? "Lower hand" : "Raise hand"}
              aria-pressed={hand}
              onClick={() => signal({ kind: "hand", up: !hand })}
            >
              <Hand />
            </button>
            <button
              aria-label="Reactions"
              title="Reactions"
              aria-expanded={picker}
              onClick={() => pick(!picker)}
            >
              <Smile />
            </button>
            {picker && (
              <div className="reaction-picker">
                {emojis.map((icon) => (
                  <button
                    key={icon}
                    onClick={() => {
                      signal({ kind: "reaction", icon });
                      pick(false);
                    }}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            )}
            <button
              title="Low data"
              aria-label="Low data"
              aria-pressed={low}
              onClick={() => setLow(!low)}
            >
              <Radio />
            </button>
          </>
        )}
        <button
          className="hangup"
          title="End call"
          aria-label="End call"
          onClick={() => leave()}
        >
          <PhoneOff />
        </button>
      </div>
      {low && <small className="low-label">Low data · Cameras paused</small>}
    </section>
  );
}
