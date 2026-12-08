/**
 * Demo paper trading for visitors without Phantom. Every arena keeps its own list in
 * localStorage; the lobby's Positions screen reads them all back through here.
 * Positions whose order was signed in Phantom (never broadcast) carry the signature.
 * Nothing in this file signs, sends or connects anything.
 */

type MaybeProvider = { isPhantom?: boolean } | undefined;
type WalletWindow = Window & {
  phantom?: { ethereum?: unknown; solana?: unknown };
  ethereum?: MaybeProvider & { providers?: MaybeProvider[] };
};

/** Phantom's EVM provider as announced over EIP-6963 (rdns "app.phantom"). */
let announcedPhantom = false;
if (typeof window !== "undefined") {
  window.addEventListener("eip6963:announceProvider", (event) => {
    const detail = (event as CustomEvent<{ info?: { rdns?: string; name?: string } }>).detail;
    if (detail?.info?.rdns === "app.phantom" || /phantom/i.test(detail?.info?.name ?? "")) announcedPhantom = true;
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

/**
 * True when Phantom's Ethereum provider is reachable on this page: the
 * `window.phantom.ethereum` global, an `isPhantom` provider on `window.ethereum`
 * (or its `providers` list), or an EIP-6963 announcement.
 */
export function hasPhantom(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as WalletWindow;
  return Boolean(
    w.phantom?.ethereum ||
      w.ethereum?.isPhantom ||
      w.ethereum?.providers?.some((p) => p?.isPhantom) ||
      announcedPhantom,
  );
}

/**
 * Why Phantom cannot sign on this page, or "" when it can (or when no Phantom
 * is installed at all, which is a plain paper-trading visitor).
 */
export function phantomBlockedReason(): string {
  if (typeof window === "undefined" || hasPhantom()) return "";
  const w = window as WalletWindow;
  if (w.phantom?.solana) {
    return "Phantom is installed but its Ethereum network is off. Turn on Ethereum in Phantom settings, reload, and swipe again.";
  }
  if (!window.isSecureContext) {
    return "Phantom was not detected on this page. Wallets may not load on plain http; open the app over https and swipe again.";
  }
  return "";
}

/** Phones and tablets: no browser extension can inject a wallet there. */
export function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/**
 * On a phone browser without a wallet, reopen this page inside Phantom's in-app
 * browser (Phantom's universal link), where Phantom can sign. Returns true when
 * it navigated away, so the caller must not record anything.
 */
export function openInPhantom(): boolean {
  if (typeof window === "undefined" || hasPhantom() || !isMobileBrowser()) return false;
  const here = window.location.href;
  window.location.href = `https://phantom.app/ul/browse/${encodeURIComponent(here)}?ref=${encodeURIComponent(
    window.location.origin,
  )}`;
  return true;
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
  /** Phantom signature of the order, when one was signed (demo: never broadcast). */
  signature?: string;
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
