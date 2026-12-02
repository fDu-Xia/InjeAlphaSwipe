import { ArrowLeft } from "lucide-react";
import type { CSSProperties } from "react";
import { ArenaArtwork } from "../home/components/ArenaArtwork";
import { getArenaConfig } from "../home/config/arenaModes";
import type { ArenaMode } from "../home/types";

const NEXT_UP: Record<ArenaMode, string> = {
  perp: "Market-moving headlines arrive as decision cards. Take a view on the move, then review size, leverage, fees and risk before anything is placed.",
  prediction: "Real-world events arrive as yes/no questions with their source and resolution rules. Every call is reviewed before it is submitted.",
  meme: "Trending tokens arrive one card at a time with the story behind them, liquidity and risk flags. Pass or buy — buys always need confirmation.",
};

/** Per-mode arena placeholder. Gestures here are explained, not wired to orders. */
export function ArenaPlaceholder({ mode, onBack }: { mode: ArenaMode; onBack: () => void }) {
  const config = getArenaConfig(mode);
  return (
    <div className="arena-screen" data-mode={mode} style={{ "--accent": config.accent } as CSSProperties}>
      <div className="arena-screen-bg" aria-hidden="true" />
      <header className="screen-header">
        <button type="button" className="lb-icon-button" aria-label="Back to lobby" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <span className="arena-screen-tag">{config.tag}</span>
        <span className="demo-badge">DEMO</span>
      </header>

      <div className="arena-screen-hero" aria-hidden="true">
        <ArenaArtwork artwork={config.artwork} uid={`screen-${mode}`} />
      </div>

      <h1 className="arena-screen-title">{config.label.toUpperCase()} ARENA</h1>
      <p className="arena-screen-headline">{config.headline}</p>
      <p className="arena-screen-copy">{NEXT_UP[mode]}</p>

      <div className="arena-gesture-legend" aria-label="How swiping works in this arena">
        <div className="legend-item" data-side="left">
          <span className="legend-arrow" aria-hidden="true">←</span>
          <span className="legend-text">Swipe left</span>
          <strong>{config.leftAction}</strong>
        </div>
        <div className="legend-item" data-side="right">
          <span className="legend-arrow" aria-hidden="true">→</span>
          <span className="legend-text">Swipe right</span>
          <strong>{config.rightAction}</strong>
        </div>
      </div>

      <p className="arena-screen-notice" role="note">
        Preview only — the decision deck is coming next. Nothing on this screen places an order, and every future
        trade will require an explicit confirmation.
      </p>
    </div>
  );
}
