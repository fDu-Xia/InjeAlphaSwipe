import { Settings } from "lucide-react";
import { DEMO_PROFILE } from "../mocks/portfolio";

export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="brand-mark-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#52A8FF" />
          <stop offset="0.5" stopColor="#A78BFA" />
          <stop offset="1" stopColor="#FFB454" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="26" height="26" rx="8" fill="url(#brand-mark-grad)" />
      <path d="M8 18.5 L12.5 9 L15.5 15 L17.5 12 L20.5 18.5" fill="none" stroke="#09090F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HomeHeader({ onSettings, onProfile }: { onSettings: () => void; onProfile: () => void }) {
  return (
    <header className="home-header">
      <div className="home-brand">
        <BrandMark />
        <span>AlphaSwipe</span>
      </div>
      <div className="home-header-actions">
        <button type="button" className="lb-icon-button" aria-label="Settings" onClick={onSettings}>
          <Settings aria-hidden="true" />
        </button>
        <button type="button" className="avatar-button" aria-label={`Profile: ${DEMO_PROFILE.name}`} onClick={onProfile}>
          <span aria-hidden="true">{DEMO_PROFILE.initials}</span>
        </button>
      </div>
    </header>
  );
}
