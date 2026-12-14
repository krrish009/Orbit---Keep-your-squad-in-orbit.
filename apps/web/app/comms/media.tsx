import { VoiceText } from "../ai";
import { useState, useEffect, useRef } from "react";
import { FileDown, Mic, Square, Trash2 } from "lucide-react";
import { Media, type Item } from "@orbit/shared-types";
import { readable } from "./live";
type FileData = NonNullable<Item["file"]>;
export async function upload(
  file: File,
  room: string,
  token: string,
  peaks: number[] = [],
) {
  if (!file.size || file.size > 10485760)
    throw Error("Choose a nonempty file up to 10 MB.");
  const response = await fetch("/api/media", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "X-Orbit": "1",
      "X-Room": room,
      "X-Name": encodeURIComponent(file.name),
      "X-Type": file.type,
      "X-Peaks": peaks.join(","),
      "Content-Type": "application/octet-stream",
    },
    body: file,
  });
  if (!response.ok) throw Error("Upload failed. Check storage and try again.");
  return Media.parse(await response.json());
}
export function Attachment({ file, token }: { file: FileData; token: string }) {
  const [revealed, reveal] = useState(false);
  const [url, setUrl] = useState(""),
    [error, fail] = useState(false);
  const [load, start] = useState(file.mime.startsWith("image/"));
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    let local = "";
    void fetch("/api/media/" + file.id, {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.arrayBuffer();
        if (!controller.signal.aborted) {
          local = URL.createObjectURL(new Blob([data], { type: file.mime }));
          setUrl(local);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => {
      controller.abort();
      if (local) URL.revokeObjectURL(local);
    };
  }, [file.id, file.mime, token, load]);
  const label = file.name + " · " + Math.ceil(file.bytes / 1024) + " KB";
  if (error) return <span>Attachment unavailable</span>;
  if (!url)
    return (
      <button disabled={load} onClick={() => start(true)}>
        <FileDown size={16} />
        {load ? "Loading…" : label}
      </button>
    );
  return (
    <div className="attachment" data-revealed={revealed}>
      {/^(image|video)\//.test(file.mime) && (
        <button className="show-media" onClick={() => reveal(!revealed)}>
          {revealed ? "Hide again" : "Reveal attachment"}
        </button>
      )}
      {file.mime.startsWith("image/") ? (
        <img src={url} alt={file.name} />
      ) : file.mime.startsWith("video/") ? (
        <video controls src={url} />
      ) : file.mime.startsWith("audio/") ? (
        <>
          <Wave peaks={file.peaks ?? []} />
          <audio controls src={url} />
          <VoiceText url={url} mime={file.mime} />
        </>
      ) : null}
      <a download={file.name} href={url}>
        <FileDown size={16} />
        {label}
      </a>
    </div>
  );
}
function Wave({ peaks }: { peaks: number[] }) {
  return (
    <div className="wave" aria-hidden>
      {peaks.map((p, i) => (
        <i key={i} style={{ height: Math.max(3, p * 34) }} />
      ))}
    </div>
  );
}
export function Recorder({
  submit,
  warn,
}: {
  submit: (file: File, peaks: number[]) => void;
  warn: (value: string) => void;
}) {
  const [recording, set] = useState(false),
    [busy, wait] = useState(false),
    [peaks, draw] = useState<number[]>([]);
  const stop = useRef<(save: boolean) => void>(() => {});
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop.current(false);
    };
  }, []);
  async function begin() {
    wait(true);
    let stream: MediaStream | undefined, ctx: AudioContext | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(analyser);
      const bytes = new Uint8Array(512);
      let points: number[] = [];
      const blobs: Blob[] = [];
      let saved = false;
      recorder.ondataavailable = (e) => blobs.push(e.data);
      recorder.onstop = () => {
        if (saved && mounted.current) {
          const type = recorder.mimeType.split(";")[0];
          submit(
            new File(
              blobs,
              "Voice note." + (type === "audio/mp4" ? "m4a" : "webm"),
              { type },
            ),
            points,
          );
        }
      };
      recorder.start();
      set(true);
      const interval = setInterval(() => {
        analyser.getByteTimeDomainData(bytes);
        const value = Math.min(
          1,
          Math.max(...bytes.map((x) => Math.abs(x - 128))) / 50,
        );
        points = [...points.slice(-47), value];
        draw(points);
      }, 90);
      const limit = setTimeout(() => stop.current(true), 120000);
      stop.current = (save) => {
        saved = save;
        clearTimeout(limit);
        clearInterval(interval);
        if (recorder.state !== "inactive") recorder.stop();
        stream?.getTracks().forEach((t) => t.stop());
        void ctx?.close();
        if (mounted.current) set(false);
        stop.current = () => {};
      };
      recorder.onerror = () => {
        stop.current(false);
        warn("Recording stopped unexpectedly.");
      };
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      warn("Microphone unavailable. " + readable(e));
    } finally {
      if (mounted.current) wait(false);
    }
  }
  return recording ? (
    <div className="recording">
      <Wave peaks={peaks} />
      <button
        type="button"
        aria-label="Discard recording"
        onClick={() => stop.current(false)}
      >
        <Trash2 />
      </button>
      <button type="button" onClick={() => stop.current(true)}>
        <Square size={14} />
        Send voice note
      </button>
    </div>
  ) : (
    <button
      type="button"
      disabled={busy}
      aria-label="Record voice note"
      onClick={begin}
    >
      <Mic />
    </button>
  );
}
