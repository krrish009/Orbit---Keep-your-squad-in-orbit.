import { useRef, useEffect } from "react";
import { usePreferences } from "./preferences";
import { createAtmosphere } from "./atmosphere";

export function OrbitMap() {
  const surface = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const lite = usePreferences((s) => s.lite),
    paused = usePreferences((s) => s.paused);
  const renderer = useRef<ReturnType<typeof createAtmosphere>>(undefined);
  useEffect(() => {
    if (!surface.current || lite) return;
    const rendererInstance = createAtmosphere(surface.current);
    renderer.current = rendererInstance;
    return () => {
      rendererInstance?.dispose();
      renderer.current = undefined;
    };
  }, [lite]);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () =>
      renderer.current?.setRunning(!lite && !paused && !reduced.matches);
    update();
    reduced.addEventListener("change", update);
    return () => reduced.removeEventListener("change", update);
  }, [lite, paused]);
  function release(id: number) {
    if (pointer.current?.id !== id) return;
    pointer.current = null;
    renderer.current?.steer(null);
  }
  return (
    <div className="map" aria-hidden="true">
      <svg viewBox="0 0 600 520" aria-hidden="true">
        <defs>
          <radialGradient id="planet" cx=".24" cy=".15" r=".82">
            <stop stopColor="#e3ffff" />
            <stop offset=".12" stopColor="var(--a)" />
            <stop offset=".35" stopColor="#4294ec" />
            <stop offset=".56" stopColor="#3b44b1" />
            <stop offset=".77" stopColor="#241c64" />
            <stop offset="1" stopColor="#0a0923" />
          </radialGradient>
          <radialGradient id="halo">
            <stop stopColor="var(--v)" stopOpacity=".65" />
            <stop offset=".65" stopColor="var(--v)" stopOpacity=".23" />
            <stop offset="1" stopColor="var(--v)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ice">
            <stop stopColor="var(--a)" />
            <stop offset=".58" stopColor="#f2faff" />
            <stop offset="1" stopColor="var(--v)" />
          </linearGradient>
          <g id="ring" fill="none" stroke="url(#ice)">
            {[186, 190, 194, 196, 199, 204, 209, 211, 219, 234, 261].map(
              (r, i) => (
                <ellipse
                  key={r}
                  rx={r}
                  ry={r * 0.24}
                  opacity={i === 3 ? 1 : 0.45}
                  strokeWidth={i === 3 ? 4 : 1}
                />
              ),
            )}
          </g>
          <clipPath id="front">
            <rect x="-300" y="0" width="600" height="200" />
          </clipPath>
        </defs>
        <g transform="translate(300 260) rotate(-24)">
          <circle className="aura" r="258" fill="url(#halo)" />
          <g stroke="var(--a)" opacity=".28" fill="none">
            <circle className="orbit-track" r="172" strokeDasharray="2 6" />
            <circle r="228" />
            <circle r="236" strokeWidth="5" strokeDasharray="1 14" />
          </g>
          <use href="#ring" />
          <circle
            r="135"
            fill="url(#planet)"
            stroke="url(#ice)"
            strokeWidth="2"
          />
        </g>
      </svg>
      <canvas
        ref={surface}
        width={384}
        height={384}
        onPointerEnter={(e) => {
          if (!e.isPrimary) return;
          pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          renderer.current?.steer(0);
        }}
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0)
            e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const prev = pointer.current;
          if (!prev || prev.id !== e.pointerId) return;
          // Project the gesture onto the equator, tilted 24 degrees in CSS.
          const angle = (24 * Math.PI) / 180;
          const distance =
            (e.clientX - prev.x) * Math.cos(angle) -
            (e.clientY - prev.y) * Math.sin(angle);
          renderer.current?.steer(
            distance / (Math.PI * e.currentTarget.clientWidth),
          );
          prev.x = e.clientX;
          prev.y = e.clientY;
        }}
        onPointerLeave={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse") release(e.pointerId);
        }}
      />
      <svg viewBox="0 0 600 520">
        <g transform="translate(300 260) rotate(-24)">
          <circle r="134" fill="none" stroke="url(#ice)" strokeWidth="1.4" />
          <path
            d="M-132 24 Q0 85 132 24"
            fill="none"
            stroke="#100e34"
            opacity=".28"
            strokeWidth="8"
          />
          <use href="#ring" clipPath="url(#front)" />
          <g className="moons">
            <circle cx="204" cy="-102" r="16" fill="url(#planet)" />
            <circle cx="-196" cy="114" r="8" fill="var(--a)" />
            <circle
              cx="-196"
              cy="114"
              r="16"
              stroke="var(--a)"
              fill="none"
              opacity=".45"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
