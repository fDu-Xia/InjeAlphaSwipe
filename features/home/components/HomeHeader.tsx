import { Moon, Settings, Sun } from "lucide-react";
import { DEMO_PROFILE } from "../mocks/portfolio";
import type { ResolvedTheme } from "../types";

export function HomeHeader({
  theme,
  onToggleTheme,
  onSettings,
  onProfile,
}: {
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onSettings: () => void;
  onProfile: () => void;
}) {
  const next = theme === "dark" ? "light" : "dark";
  return (
    <header className="home-header">
      <span className="home-wordmark">AlphaSwipe</span>
      <div className="home-header-actions">
        {/* The icon shows where the press goes: a sun in the dark, a moon in the light. */}
        <button type="button" className="lb-icon-button" aria-label={`Switch to ${next} theme`} onClick={onToggleTheme}>
          {next === "light" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </button>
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
