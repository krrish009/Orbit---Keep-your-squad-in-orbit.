export function OrbitMap() {
  return (
    <svg className="map" viewBox="0 0 600 520" aria-hidden="true">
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
        <clipPath id="sphere">
          <circle r="134" />
        </clipPath>
        <filter id="currents" x="-50%" y="-50%" width="200%" height="200%">
          <feTurbulence
            baseFrequency=".008 .035"
            numOctaves="4"
            seed="18"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="38"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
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
        <circle r="258" fill="url(#halo)" />
        <g stroke="var(--a)" opacity=".28" fill="none">
          <circle r="172" strokeDasharray="2 6" />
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
        <g clipPath="url(#sphere)">
          <g filter="url(#currents)">
            {Array.from({ length: 58 }, (_, i) => (
              <path
                key={i}
                d={"M-180 " + (i * 5 - 145) + " q160 60 360 0"}
                fill="none"
                stroke={i % 3 ? "#abcaff" : "#221260"}
                strokeWidth={(i % 6) + 1}
                opacity={0.05 + (i % 4) * 0.043}
              />
            ))}
          </g>
        </g>
        <use href="#ring" clipPath="url(#front)" />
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
    </svg>
  );
}
