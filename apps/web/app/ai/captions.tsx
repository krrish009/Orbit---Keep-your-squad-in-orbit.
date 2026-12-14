import { useInterpreter } from "./interpret";
import { useEffect, useRef, useState } from "react";
import { Captions, Settings, type Admission } from "@orbit/shared-types";
import { Track, type Room } from "livekit-client";
import { Captions as CC } from "lucide-react";
import { ai, useAI } from "./index";
import { readable } from "../comms/live";
export function Subtitles({ pass, room }: { pass: Admission; room: Room }) {
  const { token, open } = useAI();
  const [expanded, expand] = useState(false),
    [on, set] = useState(false),
    [notes, choose] = useState(false);
  const [data, show] = useState<ReturnType<typeof Captions.parse>>({
    listening: [],
    lines: [],
  });
  const [config, settings] = useState<ReturnType<typeof Settings.parse>>();
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const interpreter = useInterpreter(pass.room, data.lines);
  const mic = room.localParticipant;
  const track = mic.isMicrophoneEnabled
    ? mic.getTrackPublication(Track.Source.Microphone)?.track?.mediaStreamTrack
    : undefined;
  useEffect(() => {
    let live = true;
    async function read() {
      try {
        const result = Captions.parse(await ai(token, "/captions/" + pass.id));
        if (live) show(result);
      } catch (e) {
        if (live) warn(readable(e));
      }
    }
    void ai(token)
      .then((r) => settings(Settings.parse(r)))
      .catch((e) => warn(readable(e)));
    void read();
    const timer = setInterval(read, 3500);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [token, pass.id]);
  async function enable(value: boolean) {
    wait(true);
    warn("");
    if (!value) set(false);
    try {
      await ai(token, "/consent", {
        call: pass.id,
        enabled: value,
        notes: value && notes,
      });
      set(value);
      if (value) dialog.current?.close();
    } catch (e) {
      warn(readable(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!on || !track) return;
    let alive = true,
      rec: MediaRecorder | undefined;
    let timer: ReturnType<typeof setTimeout>;
    function capture() {
      if (!alive || !track || track.readyState !== "live") return;
      try {
        const r = new MediaRecorder(new MediaStream([track]));
        rec = r;
        r.ondataavailable = (e) => {
          if (!alive || !e.data.size || !mic.isMicrophoneEnabled) return;
          void ai(token, "/speech", e.data, {
            "x-call": pass.id,
            "x-consent": "yes",
            "x-audio": r.mimeType.split(";")[0],
          }).catch(fail);
        };
        r.onerror = () => fail(Error("Audio capture failed."));
        r.start();
        timer = setTimeout(() => {
          if (r.state === "recording") r.stop();
          capture();
        }, 5000);
      } catch (e) {
        fail(e);
      }
    }
    function fail(e: unknown) {
      if (alive) {
        void enable(false);
        warn(readable(e));
        dialog.current?.showModal();
      }
    }
    capture();
    return () => {
      alive = false;
      clearTimeout(timer);
      if (rec?.state === "recording") rec.stop();
    };
  }, [track, on, pass.id, token, mic]);
  return (
    <>
      <button
        aria-label="Captions and notes"
        title="Captions and notes"
        onClick={() => dialog.current?.showModal()}
      >
        <CC />
      </button>
      {(on || data.listening.length > 0 || expanded || interpreter.lang) && (
        <div className="subtitle-strip" aria-live="polite">
          {(on || data.listening.length > 0) && (
            <strong>
              {on && !track ? "Paused · Microphone muted" : "AI is listening"} ·{" "}
              {data.listening.join(", ") || "You"}
            </strong>
          )}
          {interpreter.lang && (
            <p>
              {interpreter.lang} ·{" "}
              {interpreter.subtitle || "Waiting for captions…"}{" "}
              {interpreter.issue}
            </p>
          )}
          {(expanded || on) &&
            data.lines.slice(-2).map((line) => (
              <p key={line.id}>
                {line.name} · {line.body}
              </p>
            ))}
          {on && (
            <button onClick={() => void enable(false)}>Stop my captions</button>
          )}
        </div>
      )}
      <dialog ref={dialog} className="ai-dialog">
        <div className="copilot">
          <h3>Captions & notes</h3>
          {config?.text && interpreter.controls}
          <p>
            Only your own unmuted microphone is sent to Deepgram in five-second
            clips. Your transcript is saved for this conversation. Members can
            search it and share it with Claude for answers and notes. Stopping
            prevents new clips.
          </p>
          <label>
            <input
              type="checkbox"
              checked={expanded}
              onChange={(e) => expand(e.target.checked)}
            />{" "}
            Show shared captions
          </label>
          {!on && config?.text && (
            <label>
              <input
                type="checkbox"
                checked={notes}
                onChange={(e) => choose(e.target.checked)}
              />{" "}
              Request Claude notes in chat when the call ends
            </label>
          )}
          {!config?.speech && <p>Deepgram is not configured.</p>}
          <button
            disabled={busy || (!on && (!config?.speech || !track))}
            onClick={() => void enable(!on)}
          >
            {on
              ? "Stop my captions"
              : track
                ? "Agree and start my captions"
                : "Unmute to start"}
          </button>
          <button
            onClick={() => {
              dialog.current?.close();
              open({ room: pass.room, call: pass.id });
            }}
          >
            Ask about this call
          </button>
          {error && <p role="alert">{error}</p>}
          <button onClick={() => dialog.current?.close()}>Done</button>
        </div>
      </dialog>
    </>
  );
}
