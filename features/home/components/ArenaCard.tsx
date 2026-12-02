import type { CSSProperties, MouseEvent, Ref } from "react";
import { cardTransformCss, getCardTransform } from "../lib/carouselMath";
import type { ArenaConfig } from "../types";
import { ArenaArtwork } from "./ArenaArtwork";

export type ArenaCardRole = "center" | "side" | "hidden";

interface ArenaCardProps {
  config: ArenaConfig;
  /** Offset from the committed centre, used for the first paint only. */
  initialOffset: number;
  role: ArenaCardRole;
  modeCount: number;
  uid: string;
  cardRef: Ref<HTMLButtonElement>;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

/** One skeleton for all three arenas: colour, artwork and copy come from config. */
export function ArenaCard({ config, initialOffset, role, modeCount, uid, cardRef, onClick }: ArenaCardProps) {
  // Render-time style is only a first-paint fallback (SSR / new window nodes);
  // the carousel overwrites it in a layout effect from the live position.
  const t = getCardTransform(initialOffset);
  const style = {
    "--accent": config.accent,
    transform: cardTransformCss(t),
    opacity: t.opacity,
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
      <span className="arena-card-glow" aria-hidden="true" />
      <span className="arena-card-tag" aria-hidden="true">
        {config.tag}
      </span>
      <span className="arena-card-art" aria-hidden="true">
        <ArenaArtwork artwork={config.artwork} uid={uid} />
      </span>
      <span className="arena-card-copy" aria-hidden="true">
        <span className="arena-card-title">{config.label.toUpperCase()}</span>
        <span className="arena-card-headline">{config.headline}</span>
        <span className="arena-card-description">{config.description}</span>
      </span>
      <span className="arena-card-hint" aria-hidden="true">
        <span>← {config.leftAction}</span>
        <span className="arena-card-hint-dot">·</span>
        <span>{config.rightAction} →</span>
      </span>
    </button>
  );
}
