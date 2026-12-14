import { useState, useEffect, useRef } from "react";
export function Recap({ initial }: { initial: string }) {
  const [draft, edit] = useState(initial),
    [message, set] = useState(""),
    [link, save] = useState(""),
    [busy, wait] = useState(false);
  const cancel = useRef(() => {});
  useEffect(
    () => () => {
      cancel.current();
    },
    [],
  );
  useEffect(
    () => () => {
      if (link) URL.revokeObjectURL(link);
    },
    [link],
  );
  function render() {
    const slides = draft
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean);
    if (
      !slides.length ||
      slides.length > 8 ||
      slides.some((t) => t.length > 140)
    ) {
      set("Use 1–8 lines, up to 140 characters each.");
      return;
    }
    if (
      !confirm(
        "Export only these lines as a silent video? Confirm you have permission to include them.",
      )
    )
      return;
    save("");
    set("");
    wait(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const c = canvas.getContext("2d")!,
        stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream),
        parts: Blob[] = [];
      let frame = 0,
        live = true;
      cancel.current = () => {
        live = false;
        cancelAnimationFrame(frame);
        if (recorder.state !== "inactive") recorder.stop();
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (!live) return;
        wait(false);
        const blob = new Blob(parts, { type: recorder.mimeType });
        if (blob.size) save(URL.createObjectURL(blob));
        else set("No frames recorded. Keep the tab visible.");
      };
      recorder.onerror = () => {
        cancel.current();
        set("Recording failed.");
        wait(false);
      };
      const start = performance.now();
      function draw(now: number) {
        const t = (now - start) / 3000,
          i = Math.floor(t);
        if (i >= slides.length) {
          recorder.stop();
          return;
        }
        const g = c.createRadialGradient(1010, 200, 0, 1010, 200, 970);
        g.addColorStop(0, "#42297e");
        g.addColorStop(1, "#070b19");
        c.fillStyle = g;
        c.fillRect(0, 0, 1280, 720);
        c.strokeStyle = "#a799ff66";
        c.lineWidth = 2;
        for (let j = 0; j < 8; j++) {
          c.beginPath();
          c.ellipse(
            1090,
            175,
            150 + j * 14,
            50 + j * 13,
            t * 0.17 - 0.8,
            0,
            Math.PI * 2,
          );
          c.stroke();
        }
        c.font = "bold 26px monospace";
        c.fillStyle = "#73f6ed";
        c.fillText(
          "ORBIT   /   RECAP     0" + (i + 1) + "  OF  0" + slides.length,
          86,
          112,
        );
        c.font = "bold 48px sans-serif";
        c.fillStyle = "white";
        let line = "",
          y = 244;
        for (const char of slides[i]) {
          if (c.measureText(line + char).width > 1090) {
            c.fillText(line, 86, y);
            line = "";
            y += 58;
          }
          line += char;
        }
        c.fillText(line, 86, y);
        c.fillStyle = "#73f6ed";
        c.fillRect(86, 640, (1100 * t) / slides.length, 6);
        frame = requestAnimationFrame(draw);
      }
      recorder.start();
      draw(start);
    } catch {
      cancel.current();
      wait(false);
      set("Video export requires browser canvas recording.");
    }
  }
  return (
    <details>
      <summary>Recap video</summary>
      <p>
        Review each highlight. Each line becomes a three-second slide. No call
        audio or camera footage is captured.
      </p>
      <textarea
        aria-label="Recap highlights"
        value={draft}
        maxLength={1128}
        disabled={busy}
        onChange={(e) => edit(e.target.value)}
      />
      <button disabled={busy} onClick={render}>
        {busy ? "Rendering locally…" : "Export recap"}
      </button>
      {message && <p role="status">{message}</p>}
      {link && (
        <>
          <video controls src={link} style={{ width: "100%" }} />
          <a download={link && "orbit-recap"} href={link}>
            Download video
          </a>
        </>
      )}
    </details>
  );
}
