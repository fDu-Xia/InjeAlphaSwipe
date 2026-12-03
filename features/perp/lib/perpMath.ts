/**
 * Perp arena gesture + money helpers. Import-free so `node --experimental-strip-types`
 * can unit-test them directly.
 *
 * Direction matches the lobby card: swipe right = LONG, swipe left = SHORT, up = skip.
 */

export type SwipeDecision = "long" | "short" | "skip";

export const SWIPE = {
  /** Horizontal travel that arms a long/short. */
  triggerPx: 88,
  /** Horizontal travel that sizes up to the max notional. */
  fullSizePx: 220,
  /** Upward travel that skips. */
  skipPx: 76,
  /** A press shorter than this, moving less than tapSlopPx, is a tap. */
  tapMs: 360,
  tapSlopPx: 9,
  /** Moving further than this cancels the long press. */
  longPressSlopPx: 10,
  longPressMs: 560,
} as const;

export const MIN_NOTIONAL = 1;
export const MAX_NOTIONAL_CAP = 500;
export const MAX_LEVERAGE = 10;
export const POSITION_REFRESH_MS = 10_000;

/** Linear size between $1 at the trigger and the cap at a full swipe, in whole dollars. */
export function swipeNotional(distance: number, maxNotional: number): number {
  const cap = Math.max(MIN_NOTIONAL, Number.isFinite(maxNotional) ? maxNotional : MIN_NOTIONAL);
  const d = Number.isFinite(distance) ? Math.abs(distance) : 0;
  const progress = Math.min(1, Math.max(0, (d - SWIPE.triggerPx) / (SWIPE.fullSizePx - SWIPE.triggerPx)));
  return Math.max(MIN_NOTIONAL, Math.round(MIN_NOTIONAL + (cap - MIN_NOTIONAL) * progress));
}

/** What a released drag means. Horizontal wins only when it leads the vertical. */
export function resolveSwipe(dx: number, dy: number): SwipeDecision | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dx) > SWIPE.triggerPx && Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "long" : "short";
  if (dy < -SWIPE.skipPx && Math.abs(dy) > Math.abs(dx) * 0.75) return "skip";
  return null;
}

/** 0..1 strength of each stamp while dragging. */
export function stampStrength(dx: number, dy: number) {
  return {
    long: clamp01(dx / 90),
    short: clamp01(-dx / 90),
    skip: clamp01(-dy / 80),
  };
}

export function clampNotional(value: number, maxNotional: number): number {
  const cap = Math.min(MAX_NOTIONAL_CAP, Math.max(MIN_NOTIONAL, maxNotional));
  if (!Number.isFinite(value)) return MIN_NOTIONAL;
  return Math.round(Math.min(cap, Math.max(MIN_NOTIONAL, value)));
}

/** Margin the order locks: notional / leverage. */
export function estimateMargin(notional: number, leverage: number): number {
  if (!Number.isFinite(notional) || !Number.isFinite(leverage) || leverage <= 0) return 0;
  return Math.round((notional / leverage) * 100) / 100;
}

export function formatNotional(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Number.isInteger(value) || value >= 100 ? value.toFixed(0) : value.toFixed(2);
}

export function formatPnl(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const decimals = abs > 0 && abs < 0.01 ? 6 : 2;
  return `${value < 0 ? "−" : "+"}$${abs.toFixed(decimals)}`;
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
}

export function formatClock(timestamp: number): string {
  if (!timestamp) return "not yet";
  return new Date(timestamp).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function shortAddress(address: string): string {
  return address.length > 14 ? `${address.slice(0, 7)}…${address.slice(-5)}` : address;
}

function clamp01(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
