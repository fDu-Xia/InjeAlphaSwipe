import type { ArenaConfig, ArenaMode } from "../types";
import { homeDesignTokens } from "./homeDesignTokens";

export const ARENA_MODES: readonly ArenaConfig[] = [
  {
    id: "perp",
    index: 0,
    tag: "01 / PERP",
    label: "Perp",
    headline: "Trade the Move",
    description: "Go long or short on market moves.",
    accent: homeDesignTokens.color.perpAccent,
    leftAction: "SHORT",
    rightAction: "LONG",
    ctaLabel: "ENTER PERP",
    artwork: "candles",
  },
  {
    id: "prediction",
    index: 1,
    tag: "02 / PREDICTION",
    label: "Prediction",
    headline: "Make Your Call",
    description: "Take a view on real-world events.",
    accent: homeDesignTokens.color.predictionAccent,
    leftAction: "NO",
    rightAction: "YES",
    ctaLabel: "ENTER PREDICTION",
    artwork: "probability-orb",
  },
  {
    id: "meme",
    index: 2,
    tag: "03 / MEME",
    label: "Meme",
    headline: "Discover the Trend",
    description: "Explore tokens behind the trends.",
    accent: homeDesignTokens.color.memeAccent,
    leftAction: "PASS",
    rightAction: "BUY",
    ctaLabel: "ENTER MEME",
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
