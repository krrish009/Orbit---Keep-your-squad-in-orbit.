import { useEffect, useRef, useState, type RefObject } from "react";
import { RoomEvent, type Room } from "livekit-client";
import { Mark } from "@orbit/shared-types";
import { Eraser, Pencil, Pointer } from "lucide-react";
type Point = { x: number; y: number };
type Stroke = ReturnType<typeof Mark.parse>;
export function Ink({
  room,
  screen,
  video,
}: {
  room: Room;
  screen: string;
  video: RefObject<HTMLVideoElement | null>;
}) {
  const [tool, choose] = useState<"laser" | "draw" | null>(null);
  const [strokes, paint] = useState<Stroke[]>([]),
    [laser, aim] = useState<Point>();
  const [bounds, set] = useState({ width: 0, height: 0 });
  const last = useRef<Point | null>(null),
    sent = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function draw(m: Stroke) {
    if (m.tool === "clear") paint([]);
    else if (m.tool === "draw") paint((prev) => [...prev.slice(-599), m]);
    else {
      aim(m);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => aim(undefined), 850);
    }
  }
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    function resize() {
      if (!el || !el.videoWidth) return;
      const ratio = Math.min(
        el.clientWidth / el.videoWidth,
        el.clientHeight / el.videoHeight,
      );
      set({ width: el.videoWidth * ratio, height: el.videoHeight * ratio });
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    el.addEventListener("resize", resize);
    function receive(
      bytes: Uint8Array,
      _source: unknown,
      _kind: unknown,
      topic?: string,
    ) {
      if (topic !== "ink" || bytes.length > 512) return;
      try {
        const m = Mark.parse(JSON.parse(new TextDecoder().decode(bytes)));
        if (m.screen === screen) draw(m);
      } catch {
        return;
      }
    }
    room.on(RoomEvent.DataReceived, receive);
    return () => {
      observer.disconnect();
      el.removeEventListener("resize", resize);
      room.off(RoomEvent.DataReceived, receive);
      clearTimeout(timer.current);
    };
  }, [room, screen, video]);
  function send(m: Stroke) {
    draw(m);
    void room.localParticipant
      .publishData(new TextEncoder().encode(JSON.stringify(m)), {
        topic: "ink",
        reliable: m.tool !== "laser",
      })
      .catch(() => console.warn("Drawing unavailable"));
  }
  function pointer(e: React.PointerEvent<SVGSVGElement>, start = false) {
    if (
      !tool ||
      (!start && (!last.current || performance.now() - sent.current < 33))
    )
      return;
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const x = clamp((e.clientX - box.left) / box.width),
      y = clamp((e.clientY - box.top) / box.height);
    if (start) e.currentTarget.setPointerCapture(e.pointerId);
    send({
      tool,
      screen,
      x,
      y,
      x0: start ? x : (last.current?.x ?? x),
      y0: start ? y : (last.current?.y ?? y),
    });
    last.current = { x, y };
    sent.current = performance.now();
  }
  return (
    <>
      <svg
        className="ink"
        style={{ ...bounds, pointerEvents: tool ? "auto" : "none" }}
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        onPointerDown={(e) => pointer(e, true)}
        onPointerMove={(e) => pointer(e)}
        onLostPointerCapture={() => {
          last.current = null;
        }}
      >
        {strokes.map((m, i) => (
          <line
            key={i}
            x1={1000 * m.x0}
            y1={1000 * m.y0}
            x2={1000 * m.x}
            y2={1000 * m.y}
            stroke="#5ee7ff"
            strokeWidth="3"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {laser && (
          <circle
            cx={laser.x * 1000}
            cy={laser.y * 1000}
            r={12}
            fill="#ffb547"
            stroke="white"
            strokeWidth="4"
          />
        )}
      </svg>
      <div className="ink-tools">
        <button
          aria-label="Laser pointer"
          aria-pressed={tool === "laser"}
          onClick={() => choose(tool === "laser" ? null : "laser")}
        >
          <Pointer />
        </button>
        <button
          aria-label="Draw on share"
          aria-pressed={tool === "draw"}
          onClick={() => choose(tool === "draw" ? null : "draw")}
        >
          <Pencil />
        </button>
        <button
          aria-label="Erase drawing"
          onClick={() =>
            send({ tool: "clear", screen, x: 0, y: 0, x0: 0, y0: 0 })
          }
        >
          <Eraser />
        </button>
      </div>
    </>
  );
}
