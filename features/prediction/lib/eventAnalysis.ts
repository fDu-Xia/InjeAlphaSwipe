/**
 * The AI analysis on the back of a Prediction card: an authored read when the event has
 * one (data/eventInsights.ts), otherwise one built from the odds alone. Import-free
 * (only `import type`) so `node --experimental-strip-types` can unit-test it.
 */

import type { EventInsight } from "../data/eventInsights";
import type { PredictionEvent, PredictionMarket } from "../types";

export type Conviction = "Priced in" | "Leaning" | "Coin flip";

export type EventAnalysis = EventInsight & {
  /** Where the selected market sits: near 0/100%, leaning, or near 50%. */
  conviction: Conviction;
  /** The market with the highest YES price, or null without markets. */
  favorite: Pick<PredictionMarket, "label" | "yesPrice"> | null;
  /** True when the text came from the authored insight, not the odds fallback. */
  authored: boolean;
};

export function conviction(yesPrice: number): Conviction {
  if (!Number.isFinite(yesPrice)) return "Coin flip";
  if (yesPrice >= 0.85 || yesPrice <= 0.15) return "Priced in";
  if (yesPrice >= 0.35 && yesPrice <= 0.65) return "Coin flip";
  return "Leaning";
}

function pct(yesPrice: number): string {
  return `${Math.round(yesPrice * 100)}%`;
}

function favoriteOf(markets: ReadonlyArray<PredictionMarket>): PredictionMarket | null {
  let best: PredictionMarket | null = null;
  for (const m of markets) {
    if (m.closed || !Number.isFinite(m.yesPrice) || m.yesPrice >= 1) continue;
    if (!best || m.yesPrice > best.yesPrice) best = m;
  }
  return best;
}

/** An odds-only analysis for events without an authored insight. */
function fromOdds(event: PredictionEvent, favorite: PredictionMarket | null): EventInsight {
  const open = event.markets.filter((m) => !m.closed).length;
  const lean = favorite ? `${favorite.label} leads at ${pct(favorite.yesPrice)}` : "No clear favorite yet";
  const first = event.description.split(/(?<=\.)\s/)[0]?.trim() ?? "";
  return {
    lean,
    take: `${first ? `${first} ` : ""}${open} of ${event.markets.length} markets are still open. The odds are the crowd's view at the snapshot time, not a forecast.`,
    yesCase: favorite
      ? `YES on ${favorite.label} backs the current favorite; the payout is smaller the more it is priced in.`
      : "YES backs the outcome on the selected row.",
    noCase: "NO bets the crowd is overconfident. It pays more when the YES price is high.",
    drivers: ["The news on the front of this card", "Fresh reporting before resolution", "How the market's rules define the result"],
    risk: "Thin markets can move sharply on a single order. Check the resolution rules before you trade.",
  };
}

export function analyzeEvent(
  event: PredictionEvent,
  selected: PredictionMarket | null,
  insights: Readonly<Record<string, EventInsight>>,
): EventAnalysis {
  const favorite = favoriteOf(event.markets);
  const authored = insights[event.id];
  return {
    ...(authored ?? fromOdds(event, favorite)),
    conviction: conviction(selected?.yesPrice ?? favorite?.yesPrice ?? Number.NaN),
    favorite: favorite ? { label: favorite.label, yesPrice: favorite.yesPrice } : null,
    authored: Boolean(authored),
  };
}

/** "Resolves in 3d", "Resolves in 5h", or "Resolution due" once the end date has passed. */
export function formatResolves(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const ms = t - now;
  if (ms <= 0) return "Resolution due";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "Resolves within the hour";
  if (hours < 48) return `Resolves in ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 60) return `Resolves in ${days}d`;
  return `Resolves in ${Math.round(days / 30)}mo`;
}

/** Compact USD volume: $5.4M, $830K, $900. */
export function formatVolume(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return "—";
  if (usd >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`;
  if (usd >= 1e3) return `$${Math.round(usd / 1e3)}K`;
  return `$${Math.round(usd)}`;
}
