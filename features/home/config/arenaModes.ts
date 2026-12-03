import type { ArenaConfig, ArenaMode } from "../types";
import { homeDesignTokens } from "./homeDesignTokens";

export const ARENA_MODES: readonly ArenaConfig[] = [
  {
    id: "perp",
    index: 0,
    label: "Perp",
    headline: "Trade the move",
    description: "Go long or short on market moves.",
    accent: homeDesignTokens.color.accent,
    leftAction: "SHORT",
    rightAction: "LONG",
    ctaLabel: "Enter Perp",
    artwork: "candles",
  },
  {
    id: "prediction",
    index: 1,
    label: "Prediction",
    headline: "Make your call",
    description: "Take a view on real-world events.",
    accent: homeDesignTokens.color.accent,
    leftAction: "NO",
    rightAction: "YES",
    ctaLabel: "Enter Prediction",
    artwork: "probability-orb",
  },
  {
    id: "meme",
    index: 2,
    label: "Meme",
    headline: "Discover the trend",
    description: "Explore tokens behind the trends.",
    accent: homeDesignTokens.color.accent,
    leftAction: "PASS",
    rightAction: "BUY",
    ctaLabel: "Enter Meme",
    artwork: "meme-planet",
  },
];

export const ARENA_MODE_IDS: readonly ArenaMode[] = ARENA_MODES.map((m) => m.id);

export function getArenaConfig(mode: ArenaMode): ArenaConfig {
  return ARENA_MODES.find((m) => m.id === mode) ?? ARENA_MODES[0];
}

export function isArenaMode(value: string): value is ArenaMode {
  return (ARENA_MODE_IDS as readonly string[]).includes(value);
}
