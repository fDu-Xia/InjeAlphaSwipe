import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ArenaConfig } from "../types";

/**
 * The market's one decision as a two-column quote: the left swipe and the right
 * swipe, each in its market colour (set per mode in lobby.css).
 */
export function ArenaVersus({ config, className = "" }: { config: ArenaConfig; className?: string }) {
  return (
    <div className={`versus ${className}`.trim()} aria-hidden={className.includes("arena-card") || undefined}>
      <div className="versus-side" data-side="left">
        <ArrowLeft className="versus-arrow" aria-hidden="true" />
        <span className="versus-label">Swipe left</span>
        <span className="versus-action">{config.leftAction}</span>
      </div>
      <div className="versus-side" data-side="right">
        <ArrowRight className="versus-arrow" aria-hidden="true" />
        <span className="versus-label">Swipe right</span>
        <span className="versus-action">{config.rightAction}</span>
      </div>
    </div>
  );
}
