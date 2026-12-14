import { useState } from "react";
import { Track, type Room } from "livekit-client";
class Camera {
  processedTrack?: MediaStreamTrack;
  private clean = () => {};
  constructor(
    public name: string,
    private fail: () => void,
  ) {}
  async init({ track }: { track: MediaStreamTrack }) {
    const video = document.createElement("video"),
      canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d")!;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = new MediaStream([track]);
    const worker = new Worker("/effects-worker.js");
    let done = false,
      ready = false,
      timer = 0;
    this.clean = () => {
      done = true;
      clearTimeout(timer);
      worker.terminate();
      video.srcObject = null;
      this.processedTrack?.stop();
    };
    await new Promise<void>((resolve, reject) => {
      function failed() {
        if (done) return;
        if (ready) {
          clearTimeout(timer);
          worker.terminate();
          video.srcObject = null;
          ctx.fillStyle = "#101121";
          ctx.fillRect(0, 0, 640, 360);
          report();
        } else reject(Error("Camera filter unavailable"));
      }
      const report = this.fail;
      const frame = async () => {
        if (done) return;
        try {
          const scale = Math.max(
            640 / video.videoWidth,
            360 / video.videoHeight,
          );
          const w = 640 / scale,
            h = 360 / scale;
          const bitmap = await createImageBitmap(
            video,
            (video.videoWidth - w) / 2,
            (video.videoHeight - h) / 2,
            w,
            h,
            { resizeWidth: 640, resizeHeight: 360 },
          );
          if (done) {
            bitmap.close();
            return;
          }
          worker.postMessage({ frame: bitmap }, [bitmap]);
        } catch {
          failed();
        }
      };
      timer = window.setTimeout(failed, 15000);
      worker.onerror = failed;
      worker.onmessage = ({ data }) => {
        if (data === "failed") return failed();
        if (data === "ready") {
          void video.play().then(frame, failed);
          return;
        }
        ctx.drawImage(data, 0, 0);
        data.close();
        if (!ready) {
          clearTimeout(timer);
          try {
            this.processedTrack = canvas.captureStream(20).getVideoTracks()[0];
            ready = true;
            resolve();
          } catch {
            failed();
            return;
          }
        }
        timer = window.setTimeout(frame, 50);
      };
      worker.postMessage({ name: this.name });
    }).catch((error) => {
      this.clean();
      throw error;
    });
  }
  async restart(options: { track: MediaStreamTrack }) {
    await this.destroy();
    await this.init(options);
  }
  async destroy() {
    this.clean();
  }
}
export function CameraTools({ room }: { room: Room }) {
  const [busy, set] = useState(false),
    [error, warn] = useState("");
  const me = room.localParticipant,
    camera = me.getTrackPublication(Track.Source.Camera)?.videoTrack;
  return (
    <>
      <label>
        Camera effect
        <select
          aria-label="Camera effect"
          key={camera?.sid}
          disabled={busy || !camera || !me.isCameraEnabled}
          defaultValue={camera?.getProcessor()?.name ?? "Original"}
          onChange={async (e) => {
            const input = e.currentTarget;
            if (!camera) return;
            set(true);
            warn("");
            try {
              if (input.value === "Original") await camera.stopProcessor();
              else
                await camera.setProcessor(
                  new Camera(input.value, () =>
                    warn(
                      "Camera effect stopped. Choose Original to restore your video.",
                    ),
                  ),
                );
            } catch {
              input.value = camera.getProcessor()?.name ?? "Original";
              warn(
                "Check browser support and run pnpm vision for face and background effects.",
              );
            } finally {
              set(false);
            }
          }}
        >
          {["Original", "Mono", "Blur", "Orbit", "Glasses", "Avatar"].map(
            (label) => (
              <option key={label}>{label}</option>
            ),
          )}
        </select>
      </label>
      {busy && <small role="status">Preparing effect locally…</small>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
