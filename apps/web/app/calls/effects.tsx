import { Effect } from "@orbit/shared-types";
import { RoomEvent, Track, type Room } from "livekit-client";
import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";

class Voice {
  processedTrack?: MediaStreamTrack;
  private source?: AudioNode;
  constructor(public name: string) {}
  async init({
    track,
    audioContext: ctx,
  }: {
    track: MediaStreamTrack;
    audioContext: AudioContext;
  }) {
    await ctx.resume();
    const src = (this.source = ctx.createMediaStreamSource(
      new MediaStream([track]),
    ));
    const filter = ctx.createBiquadFilter(),
      out = ctx.createMediaStreamDestination();
    filter.type = this.name === "Radio" ? "bandpass" : "lowpass";
    filter.frequency.value = this.name === "Radio" ? 1450 : 420;
    src.connect(filter).connect(out);
    this.processedTrack = out.stream.getAudioTracks()[0];
  }
  async restart(options: Parameters<Voice["init"]>[0]) {
    await this.destroy();
    await this.init(options);
  }
  async destroy() {
    this.source?.disconnect();
    this.processedTrack?.stop();
  }
}
type Cue = ReturnType<typeof Effect.parse>;
function play(ctx: AudioContext, sound: string) {
  const length = sound === "pop" ? 0.12 : sound === "whoosh" ? 0.65 : 1.3;
  const buffer = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * length),
    ctx.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  let burst = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    burst = Math.random() < 0.0018 ? 1 : burst * 0.997;
    const gain =
      sound === "pop"
        ? (1 - t) ** 6
        : sound === "whoosh"
          ? Math.sin(Math.PI * t) ** 3
          : burst * (1 - t);
    samples[i] = (Math.random() - 0.5) * gain * 0.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start();
}
export function Effects({ room }: { room: Room }) {
  const [error, warn] = useState(""),
    [enabled, set] = useState(false);
  const [shot, fire] = useState("");
  const audio = useRef<AudioContext | null>(null),
    last = useRef(0);
  const me = room.localParticipant;
  const mic = me.getTrackPublication(Track.Source.Microphone)?.audioTrack;
  function show(cue: Cue) {
    if (Date.now() - last.current < 850) return;
    last.current = Date.now();
    if (cue.kind === "throw") fire(cue.object);
    else if (audio.current) play(audio.current, cue.sound);
  }
  useEffect(() => {
    function receive(
      bytes: Uint8Array,
      _peer: unknown,
      _kind: unknown,
      topic?: string,
    ) {
      if (topic !== "effects" || bytes.length > 200) return;
      try {
        show(Effect.parse(JSON.parse(new TextDecoder().decode(bytes))));
      } catch {
        return;
      }
    }
    room.on(RoomEvent.DataReceived, receive);
    return () => {
      room.off(RoomEvent.DataReceived, receive);
      void audio.current?.close();
      audio.current = null;
    };
  }, [room]);
  async function send(cue: Cue) {
    if (Date.now() - last.current < 850) return;
    try {
      show(cue);
      await me.publishData(new TextEncoder().encode(JSON.stringify(cue)), {
        topic: "effects",
        reliable: true,
      });
    } catch {
      warn("Could not share effect.");
    }
  }
  return (
    <>
      <h4>Voice & reactions</h4>
      <label>
        Voice
        <select
          disabled={!mic || !me.isMicrophoneEnabled}
          key={mic?.sid}
          defaultValue={mic?.getProcessor()?.name ?? "Natural"}
          onChange={async (e) => {
            if (!mic) return;
            const input = e.currentTarget;
            try {
              warn("");
              if (input.value === "Natural") await mic.stopProcessor();
              else await mic.setProcessor(new Voice(input.value));
            } catch {
              input.value = mic.getProcessor()?.name ?? "Natural";
              warn("Voice filter unavailable on this device.");
            }
          }}
        >
          <option>Natural</option>
          <option>Radio</option>
          <option>Underwater</option>
        </select>
      </label>
      <div className="cue-row">
        {(["tomato", "confetti"] as const).map((object) => (
          <button
            key={object}
            onClick={() => void send({ kind: "throw", object })}
          >
            {object === "tomato" ? "🍅 Tomato" : "🎉 Confetti"}
          </button>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={async (e) => {
            if (!e.target.checked) {
              void audio.current?.close();
              audio.current = null;
              set(false);
              return;
            }
            try {
              audio.current = new AudioContext();
              await audio.current.resume();
              set(true);
            } catch {
              warn("Audio playback unavailable.");
            }
          }}
        />
        Hear soundboard
      </label>
      <div className="cue-row">
        {(["pop", "whoosh", "applause"] as const).map((sound) => (
          <button
            key={sound}
            disabled={!enabled}
            onClick={() => void send({ kind: "sound", sound })}
          >
            {sound}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {shot &&
        createPortal(
          <div className="throwable" onAnimationEnd={() => fire("")}>
            {shot === "tomato" ? "🍅" : "🎊 🎉 🎊"}
          </div>,
          document.body,
        )}
    </>
  );
}
