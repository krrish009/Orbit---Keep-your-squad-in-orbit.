import { Ink } from "./ink";
import { useEffect, useRef, useState } from "react";
import { Track, type Participant } from "livekit-client";
import { Hand, MicOff, PictureInPicture2, Pin, Signal } from "lucide-react";
export function Sound({ participant }: { participant: Participant }) {
  const ref = useRef<HTMLAudioElement>(null);
  const track = participant.getTrackPublication(Track.Source.Microphone)?.track;
  useEffect(() => {
    const element = ref.current;
    if (!track || !element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);
  return track ? (
    <audio autoPlay ref={ref} data-speaker={participant.identity} />
  ) : null;
}
type TileProps = {
  room: import("livekit-client").Room;
  participant: Participant;
  screen: boolean;
  hand: boolean;
  avatar?: string;
  pin: () => void;
  low: boolean;
  warn: (message: string) => void;
};
export function Tile({
  room,
  participant: p,
  screen,
  hand,
  avatar,
  pin,
  low,
  warn,
}: TileProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [level, set] = useState(0);
  const source = screen ? Track.Source.ScreenShare : Track.Source.Camera;
  const pub = p.getTrackPublication(source);
  const track = pub && !pub.isMuted && (screen || !low) ? pub.track : undefined;
  const [revealed, reveal] = useState(false);
  useEffect(() => reveal(false), [track]);
  const name = p.isLocal ? "You" : p.name || "Squad member";
  useEffect(() => {
    const el = video.current;
    if (!el || !track) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  useEffect(() => {
    if (!p.isSpeaking) {
      set(0);
      return;
    }
    const timer = setInterval(() => set(Math.min(1, p.audioLevel * 3)), 120);
    return () => clearInterval(timer);
  }, [p, p.isSpeaking]);
  async function pop() {
    try {
      if (document.pictureInPictureElement)
        await document.exitPictureInPicture();
      else if (video.current?.requestPictureInPicture)
        await video.current.requestPictureInPicture();
      else warn("Picture-in-picture is unavailable on this browser.");
    } catch {
      warn("Play the video before opening picture-in-picture.");
    }
  }
  return (
    <article
      className="participant"
      data-revealed={revealed}
      data-local={p.isLocal}
      data-screen={screen}
      data-speaking={p.isSpeaking}
      style={
        p.isSpeaking
          ? { boxShadow: "0 0 " + (8 + level * 22) + "px #5ee7ff70" }
          : undefined
      }
    >
      {track ? (
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          aria-label={name + (screen ? " screen" : " camera")}
        />
      ) : (
        <div
          className="voice-avatar"
          style={{ transform: "scale(" + (1 + level * 0.12) + ")" }}
        >
          {avatar || name.slice(0, 1)}
        </div>
      )}
      {screen && track && <Ink room={room} screen={p.identity} video={video} />}
      {track && !p.isLocal && (
        <button className="show-media" onClick={() => reveal(!revealed)}>
          {revealed
            ? "Hide again"
            : screen
              ? "Reveal shared screen"
              : "Reveal video"}
        </button>
      )}
      <div className="quality" title={p.connectionQuality}>
        <Signal size={15} />
        {p.connectionQuality}
      </div>
      <div className="tile-actions">
        {track && (
          <button
            title="Picture in picture"
            aria-label={"Picture in picture " + name}
            onClick={pop}
          >
            <PictureInPicture2 />
          </button>
        )}
        <button
          title="Spotlight"
          aria-label={"Spotlight " + name}
          onClick={pin}
        >
          <Pin />
        </button>
      </div>
      <div className="tile-label">
        {!p.isMicrophoneEnabled && <MicOff size={15} />} {name}
        {screen ? " · Screen" : ""}
        {hand && <Hand aria-label="Hand raised" size={16} />}
      </div>
    </article>
  );
}
