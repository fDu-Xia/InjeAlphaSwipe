import type { ArenaConfig } from "../types";

/** Procedural vector artwork — no external assets, so nothing can fail to load. */
export function ArenaArtwork({ artwork, uid }: { artwork: ArenaConfig["artwork"]; uid: string }) {
  const id = (name: string) => `${uid}-${name}`;

  if (artwork === "candles") {
    const candles = [
      { x: 34, top: 92, h: 34, up: false },
      { x: 62, top: 78, h: 40, up: true },
      { x: 90, top: 86, h: 26, up: false },
      { x: 118, top: 60, h: 46, up: true },
      { x: 146, top: 46, h: 38, up: true },
      { x: 174, top: 54, h: 22, up: false },
      { x: 202, top: 30, h: 44, up: true },
    ];
    return (
      <svg className="art art-candles" viewBox="0 0 240 160" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id("front")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#9FD0FF" />
            <stop offset="1" stopColor="#2F6FD6" />
          </linearGradient>
          <linearGradient id={id("dim")} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#4C5C7A" />
            <stop offset="1" stopColor="#1F2638" />
          </linearGradient>
          <radialGradient id={id("floor")} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#52A8FF" stopOpacity="0.45" />
            <stop offset="1" stopColor="#52A8FF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="120" cy="140" rx="104" ry="14" fill={`url(#${id("floor")})`} />
        <g className="art-float">
          {candles.map((c) => (
            <g key={c.x}>
              <line x1={c.x + 7} x2={c.x + 7} y1={c.top - 10} y2={c.top + c.h + 10} stroke={c.up ? "#8EC5FF" : "#5B6886"} strokeWidth="1.5" />
              <polygon points={`${c.x + 14},${c.top} ${c.x + 19},${c.top - 4} ${c.x + 19},${c.top + c.h - 4} ${c.x + 14},${c.top + c.h}`} fill={c.up ? "#1C4C99" : "#151B29"} />
              <polygon points={`${c.x},${c.top} ${c.x + 5},${c.top - 4} ${c.x + 19},${c.top - 4} ${c.x + 14},${c.top}`} fill={c.up ? "#C9E4FF" : "#6A7895"} />
              <rect x={c.x} y={c.top} width="14" height={c.h} rx="1.5" fill={`url(#${id(c.up ? "front" : "dim")})`} />
            </g>
          ))}
          <path
            className="art-trail"
            d="M20 118 C 60 112, 80 96, 110 84 S 170 50, 226 22"
            fill="none"
            stroke="#52A8FF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="6 8"
          />
          <circle cx="226" cy="22" r="4" fill="#E6F2FF" />
          <circle cx="226" cy="22" r="9" fill="#52A8FF" opacity="0.3" />
        </g>
      </svg>
    );
  }

  if (artwork === "probability-orb") {
    return (
      <svg className="art art-orb" viewBox="0 0 240 160" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={id("sphere")} cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#E7DEFF" />
            <stop offset="0.45" stopColor="#A78BFA" />
            <stop offset="1" stopColor="#2A1D5C" />
          </radialGradient>
          <linearGradient id={id("yes")} x1="0" x2="1">
            <stop offset="0" stopColor="#35D7A0" stopOpacity="0" />
            <stop offset="1" stopColor="#35D7A0" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={id("no")} x1="1" x2="0">
            <stop offset="0" stopColor="#FF707D" stopOpacity="0" />
            <stop offset="1" stopColor="#FF707D" stopOpacity="0.5" />
          </linearGradient>
          <clipPath id={id("clip")}>
            <circle cx="120" cy="80" r="46" />
          </clipPath>
        </defs>
        <g className="art-spin-slow">
          <ellipse cx="120" cy="80" rx="100" ry="26" fill="none" stroke="#A78BFA" strokeOpacity="0.35" strokeWidth="1.2" transform="rotate(-14 120 80)" />
        </g>
        <circle cx="120" cy="80" r="46" fill={`url(#${id("sphere")})`} />
        <g clipPath={`url(#${id("clip")})`}>
          <rect x="120" y="30" width="50" height="100" fill={`url(#${id("yes")})`} />
          <rect x="70" y="30" width="50" height="100" fill={`url(#${id("no")})`} />
          <line x1="120" x2="120" y1="30" y2="130" stroke="#F5F5FA" strokeOpacity="0.55" strokeWidth="1" />
        </g>
        <g className="art-orbit">
          <ellipse cx="120" cy="80" rx="82" ry="20" fill="none" stroke="#C4B5FD" strokeOpacity="0.55" strokeWidth="1.4" transform="rotate(12 120 80)" />
          <circle cx="200" cy="96" r="4" fill="#F5F5FA" />
          <circle cx="40" cy="64" r="3" fill="#C4B5FD" />
        </g>
        <text x="56" y="152" fill="#FF9AA4" fontSize="12" fontWeight="700" letterSpacing="2" textAnchor="middle">NO</text>
        <text x="184" y="152" fill="#7FF0C6" fontSize="12" fontWeight="700" letterSpacing="2" textAnchor="middle">YES</text>
      </svg>
    );
  }

  return (
    <svg className="art art-planet" viewBox="0 0 240 160" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id("planet")} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFE2B0" />
          <stop offset="0.5" stopColor="#FFB454" />
          <stop offset="1" stopColor="#7A3E0A" />
        </radialGradient>
        <radialGradient id={id("coin")} cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#FFF1D6" />
          <stop offset="1" stopColor="#D9892B" />
        </radialGradient>
        <clipPath id={id("pclip")}>
          <circle cx="120" cy="80" r="40" />
        </clipPath>
      </defs>
      {/* back half of the ring */}
      <path d="M 52 86 A 70 18 -12 0 1 188 74" fill="none" stroke="#FFB454" strokeOpacity="0.4" strokeWidth="5" />
      <g className="art-float">
        <circle cx="120" cy="80" r="40" fill={`url(#${id("planet")})`} />
        <g clipPath={`url(#${id("pclip")})`} opacity="0.35">
          <path d="M70 66 Q120 58 170 70" stroke="#7A3E0A" strokeWidth="5" fill="none" />
          <path d="M70 92 Q120 84 170 96" stroke="#FFE2B0" strokeWidth="3" fill="none" />
        </g>
      </g>
      {/* front half of the ring */}
      <path d="M 52 86 A 70 18 -12 0 0 188 74" fill="none" stroke="#FFCF8A" strokeWidth="5" strokeLinecap="round" />
      <g className="art-orbit">
        <g transform="translate(36 36)">
          <circle r="11" fill={`url(#${id("coin")})`} />
          <path d="M-4 -2 l4 -4 l4 4 l-4 8 z" fill="#7A3E0A" opacity="0.7" />
        </g>
        <g transform="translate(206 120)">
          <circle r="9" fill={`url(#${id("coin")})`} />
          <circle r="3.5" fill="#7A3E0A" opacity="0.7" />
        </g>
        <g transform="translate(204 34)">
          <circle r="6" fill={`url(#${id("coin")})`} />
        </g>
      </g>
    </svg>
  );
}
