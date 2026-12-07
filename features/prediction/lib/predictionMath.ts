/**
 * Prediction arena pricing + gesture helpers. Import-free (only `import type`, which is
 * erased) so `node --experimental-strip-types` can unit-test them directly.
 *
 * YES = buy at p, NO = sell with margin (1 - p) per share. Fully collateralized, $1 payout.
 */

import type { SwipeDecision } from "../../perp/lib/perpMath";
import type { PredictionMarket, Quote, QuoteRejection, Side } from "../types";

/** Tradable band for the YES price, both ends inclusive. Mirrored in scripts/sync-predictions.mjs. */
export const TRADABLE_MIN = 0.02;
export const TRADABLE_MAX = 0.98;

/** Default slippage added to (YES) or removed from (NO) the YES price for the worst order price. */
export const DEFAULT_SLIPPAGE = 0.02;
/** Simulated price tick (Polymarket's 0.001) and share tick. */
export const DEFAULT_TICK = 0.001;
export const DEFAULT_QTICK = 1;
export const MIN_STAKE = 1;
/** A full-length swipe stakes this much; shorter swipes scale down to MIN_STAKE. */
export const SWIPE_MAX_STAKE = 100;
/** Stake for the left / right arrow keys, which have no swipe distance. */
export const BUTTON_STAKE = 10;
/** Order-price clamps so a padded order never asks for 0 or 1. */
const WORST_MAX = 0.99;
const WORST_MIN = 0.01;

type TradableInput = Pick<PredictionMarket, "active" | "closed" | "yesPrice">;

export function isTradable(market: TradableInput): boolean {
  return (
    market.active === true &&
    market.closed === false &&
    Number.isFinite(market.yesPrice) &&
    market.yesPrice >= TRADABLE_MIN &&
    market.yesPrice <= TRADABLE_MAX
  );
}

/** Why a row is disabled, or null when it is tradable. */
export function tradableReason(market: TradableInput): string | null {
  if (market.closed !== false || market.active !== true) return "Closed";
  if (!isTradable(market)) return "Too lopsided to trade";
  return null;
}

/** Left (perp "short") = YES, right (perp "long") = NO, up/none = no order. */
export function swipeToSide(decision: SwipeDecision | null): Side | null {
  if (decision === "short") return "yes";
  if (decision === "long") return "no";
  return null;
}

/** Strips float noise (e.g. 0.09000000000000001) before a floor/ceil. */
function snap(x: number): number {
  return Math.round(x * 1e9) / 1e9;
}

/** Number of ticks per unit, as an integer (0.001 -> 1000). */
function ticksPerUnit(tick: number): number {
  return Math.round(1 / tick);
}

function ceilToTick(x: number, tick: number): number {
  const n = ticksPerUnit(tick);
  return Math.ceil(snap(x * n)) / n;
}

function floorToTick(x: number, tick: number): number {
  const n = ticksPerUnit(tick);
  return Math.floor(snap(x * n)) / n;
}

export type QuoteInput = {
  market: TradableInput;
  side: Side;
  /** Stake in USD. */
  stake: number;
  /** Price tick in human units (simulated 0.001). */
  tick?: number;
  /** Quantity tick (simulated 1 share). */
  qTick?: number;
  slippage?: number;
};

/**
 * A quote plus `worstCostPerShare` (YES: worst; NO: 1 − worst), the per-share cost the
 * signed margin is sized at. `margin` and `maxProfit` are at that worst price, so they
 * are the max cost and the min profit; the displayed price is `displayPrice`.
 */
export type PricedQuote = Quote & { worstCostPerShare: number };

export function quoteOrder(input: QuoteInput): PricedQuote | QuoteRejection {
  const { market, side, stake } = input;
  const tick = input.tick && input.tick > 0 ? input.tick : DEFAULT_TICK;
  const qTick = input.qTick && input.qTick > 0 ? input.qTick : DEFAULT_QTICK;
  const slip = Number.isFinite(input.slippage) ? Math.max(0, input.slippage as number) : DEFAULT_SLIPPAGE;

  const reason = tradableReason(market);
  if (reason) return { ok: false, reason };
  if (!Number.isFinite(stake) || stake < MIN_STAKE) {
    return { ok: false, reason: `Minimum stake is $${MIN_STAKE}.` };
  }

  const p = market.yesPrice;
  const worstPrice =
    side === "yes"
      ? ceilToTick(Math.min(WORST_MAX, p + slip), tick)
      : floorToTick(Math.max(WORST_MIN, p - slip), tick);
  const costPerShare = snap(side === "yes" ? worstPrice : 1 - worstPrice);

  const qUnits = Math.floor(snap(stake / costPerShare / qTick));
  const shares = snap(qUnits * qTick);
  if (shares < qTick) {
    return { ok: false, reason: "Stake is too small for one share." };
  }

  const margin = snap(shares * costPerShare);
  const payout = shares;
  return {
    ok: true,
    side,
    yesPrice: p,
    displayPrice: snap(side === "yes" ? p : 1 - p),
    worstPrice,
    costPerShare,
    worstCostPerShare: costPerShare,
    stake,
    shares,
    margin,
    payout,
    maxProfit: snap(payout - margin),
    orderType: side === "yes" ? 1 : 2,
  };
}

/** Index of the highest-volume tradable market, or -1 when none is tradable. */
export function defaultMarketIndex(markets: ReadonlyArray<TradableInput & { volume: number }>): number {
  let best = -1;
  for (let i = 0; i < markets.length; i += 1) {
    if (!isTradable(markets[i])) continue;
    if (best === -1 || (markets[i].volume || 0) > (markets[best].volume || 0)) best = i;
  }
  return best;
}

/** YES price as a whole-percent label. */
export function formatOdds(yesPrice: number): string {
  if (!Number.isFinite(yesPrice)) return "—";
  const pct = yesPrice * 100;
  if (pct > 0 && pct < 1) return "<1%";
  if (pct > 99 && pct < 100) return ">99%";
  return `${Math.round(pct)}%`;
}

/** Relative time like "5m ago". Empty string for an unparseable date. */
export function formatAgo(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const seconds = Math.max(0, Math.floor((now - t) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}
