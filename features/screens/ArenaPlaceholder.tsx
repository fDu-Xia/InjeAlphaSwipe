import { ArrowLeft } from "lucide-react";
import { ArenaVersus } from "../home/components/ArenaVersus";
import { getArenaConfig } from "../home/config/arenaModes";
import type { ArenaMode } from "../home/types";

const NEXT_UP: Record<ArenaMode, string> = {
  perp: "Market-moving headlines arrive as decision cards. Take a view on the move, then review size, leverage, fees and risk before anything is placed.",
  prediction: "Real-world events arrive as yes or no questions with their source and resolution rules. Every call is reviewed before it is submitted.",
  meme: "Trending tokens arrive one card at a time with the story behind them, liquidity and risk flags. Pass or buy; a buy always needs confirmation.",
};

/** Per-mode arena placeholder. Gestures here are explained, not wired to orders. */
export function ArenaPlaceholder({ mode, onBack }: { mode: ArenaMode; onBack: () => void }) {
  const config = getArenaConfig(mode);
  return (
    <div className="arena-screen" data-mode={mode}>
      <header className="screen-header">
        <button type="button" className="lb-icon-button" aria-label="Back to lobby" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <span className="arena-screen-count">
          Arena {config.index + 1} of 3
        </span>
        <span className="demo-badge">Demo</span>
      </header>

      <div className="arena-screen-body">
        <h1 className="arena-screen-title">{config.label} arena</h1>
        <p className="arena-screen-headline">{config.headline}</p>
        <p className="arena-screen-copy">{NEXT_UP[mode]}</p>

        <section aria-label="How swiping works in this arena">
          <ArenaVersus config={config} className="arena-screen-versus" />
        </section>

        <p className="arena-screen-notice" role="note">
          Preview only. The decision deck comes next; nothing on this screen places an order, and every future trade
          needs an explicit confirmation.
        </p>
      </div>
    </div>
  );
}
