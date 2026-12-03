import { Settings } from "lucide-react";
import { DEMO_PROFILE } from "../mocks/portfolio";

export function HomeHeader({ onSettings, onProfile }: { onSettings: () => void; onProfile: () => void }) {
  return (
    <header className="home-header">
      <span className="home-wordmark">AlphaSwipe</span>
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
