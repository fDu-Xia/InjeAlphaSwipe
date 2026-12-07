/**
 * Demo paper trading for visitors without Phantom. Every arena keeps its own list in
 * localStorage; the lobby's Positions screen reads them all back through here.
 * Nothing in this file signs, sends or connects anything.
 */

/** Phantom injects `window.phantom.ethereum` (extension and in-app browser). */
export function hasPhantom(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as Window & { phantom?: { ethereum?: unknown } };
  return Boolean(w.phantom?.ethereum);
}

export const STORAGE_KEYS = {
  perp: "alphaswipe.perp.paper.v1",
  prediction: "alphaswipe.prediction.positions.v1",
  meme: "alphaswipe.meme.bag.v1",
} as const;

export function readList<T>(key: string, isItem: (x: unknown) => x is T): T[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter(isItem) : [];
  } catch {
    return [];
  }
}

export function writeList<T>(key: string, items: T[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Storage can be unavailable; the list still lives for this visit.
  }
}

export function newId(prefix: string): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return `${prefix}-${cryptoApi?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
}

/* ------------------------------------------------------------ perp */

export type PerpPaperPosition = {
  id: string;
  symbol: string;
  marketLabel: string;
  side: "long" | "short";
  notional: number;
  leverage: number;
  entryPrice: number;
  at: number;
};

export function isPerpPaper(x: unknown): x is PerpPaperPosition {
  const p = x as Partial<PerpPaperPosition> | null;
  return (
    typeof p === "object" &&
    p !== null &&
    typeof p.id === "string" &&
    typeof p.symbol === "string" &&
    (p.side === "long" || p.side === "short") &&
    typeof p.notional === "number" &&
    p.notional > 0 &&
    typeof p.leverage === "number" &&
    p.leverage > 0 &&
    typeof p.entryPrice === "number" &&
    p.entryPrice > 0 &&
    typeof p.at === "number"
  );
}

/** Demo reference prices (early Dec 2026 snapshot), used only for paper fills. */
const DEMO_PRICES: Record<string, number> = {
  BTC: 47_120,
  ETH: 1_448,
  BNB: 512,
  INJ: 8.4,
  META: 688,
  NVDA: 139,
  AAPL: 231,
  TSLA: 334,
};

/**
 * A demo mark that drifts a little around the reference price, so open paper positions
 * show a moving PnL. Deterministic per symbol and minute; it is not market data.
 */
export function perpDemoMark(symbol: string, now: number = Date.now()): number {
  const base = DEMO_PRICES[symbol] ?? 100;
  const seed = [...symbol].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 1000;
  const t = now / 60_000 + seed;
  const drift = 0.006 * Math.sin(t / 7) + 0.003 * Math.sin(t / 2.3);
  return Math.round(base * (1 + drift) * 100) / 100;
}

/** Unrealized PnL in USD: notional times the signed price move. */
export function perpPaperPnl(p: PerpPaperPosition, mark: number): number {
  const move = (mark - p.entryPrice) / p.entryPrice;
  return Math.round(p.notional * (p.side === "long" ? move : -move) * 100) / 100;
}
