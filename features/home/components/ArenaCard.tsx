import type { CSSProperties, MouseEvent, Ref } from "react";
import { cardTransformCss, getCardTransform } from "../lib/carouselMath";
import type { ArenaConfig } from "../types";
import { ArenaVersus } from "./ArenaVersus";

export type ArenaCardRole = "center" | "side" | "hidden";

interface ArenaCardProps {
  config: ArenaConfig;
  /** Offset from the committed centre, used for the first paint only. */
  initialOffset: number;
  role: ArenaCardRole;
  modeCount: number;
  cardRef: Ref<HTMLButtonElement>;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

/** One skeleton for all three arenas: the name, the line and the decision come from config. */
export function ArenaCard({ config, initialOffset, role, modeCount, cardRef, onClick }: ArenaCardProps) {
  // Render-time style is only a first-paint fallback (SSR / new window nodes);
  // the carousel overwrites it in a layout effect from the live position.
  const t = getCardTransform(initialOffset);
  const style = {
    "--dim": t.dim,
    transform: cardTransformCss(t),
    opacity: t.surfaceOpacity,
    zIndex: t.zIndex,
    visibility: t.opacity < 0.01 ? "hidden" : "visible",
  } as CSSProperties;

  const position = `${config.index + 1} of ${modeCount}`;
  const label =
    role === "center"
      ? `${config.label}, ${position}. ${config.headline}. Enter ${config.label} arena`
      : `Show ${config.label}, ${position}`;

  return (
    <button
      ref={cardRef}
      type="button"
      className="arena-card"
      data-mode={config.id}
      data-role={role}
      style={style}
      aria-label={role === "hidden" ? undefined : label}
      aria-hidden={role === "hidden" ? true : undefined}
      tabIndex={role === "center" ? 0 : -1}
      onClick={onClick}
    >
      <span className="arena-card-copy" aria-hidden="true">
        <span className="arena-card-title">{config.label}</span>
        <span className="arena-card-headline">{config.headline}</span>
        <span className="arena-card-description">{config.description}</span>
      </span>
      <ArenaVersus config={config} className="arena-card-versus" />
      <span className="arena-card-dim" aria-hidden="true" />
    </button>
  );
}
