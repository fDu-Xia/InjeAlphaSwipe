/**
 * Meme arena helpers. Import-free so `node --experimental-strip-types` can
 * unit-test them directly.
 *
 * Public DEX APIs give a token's price now and its change over a few windows
 * (5m, 1h, 6h, 24h) but no history. `buildSeries` reconstructs a believable
 * 24h curve that passes exactly through those anchors: log-price is
 * interpolated between anchors and roughened with a seeded Brownian bridge, so
 * the same token always draws the same line.
 */

export type PriceChanges = { m5: number; h1: number; h6: number; h24: number };
export type PricePoint = { t: number; p: number };
export type ChartRange = "1h" | "6h" | "24h";

export const RANGE_MINUTES: Record<ChartRange, number> = { "1h": 60, "6h": 360, "24h": 1440 };
/** Points drawn per range, whatever the source resolution. */
const RANGE_POINTS: Record<ChartRange, number> = { "1h": 60, "6h": 120, "24h": 144 };

/** A full-length buy swipe spends this much; shorter swipes scale down to $1. */
export const SWIPE_MAX_BUY = 100;
/** Spend for the right arrow key, which has no swipe distance. */
export const BUTTON_BUY = 10;

const MINUTE_MS = 60_000;

/** FNV-1a: a stable 32-bit seed from a string. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: small, fast, deterministic. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** Price `minutesAgo` before now implied by a % change over that window. */
function pastPrice(now: number, changePct: number): number {
  const factor = 1 + changePct / 100;
  return factor > 0.01 ? now / factor : now * 100;
}

/**
 * One point per minute for the last 24h, oldest first, ending at `price` at
 * `nowMs`. Anchors at -24h, -6h, -1h and -5m match the given % changes.
 */
export function buildSeries(seedKey: string, price: number, changes: PriceChanges, nowMs: number): PricePoint[] {
  const total = RANGE_MINUTES["24h"];
  if (!(price > 0)) return [];
  const anchors: [number, number][] = [
    [0, pastPrice(price, changes.h24)],
    [total - 360, pastPrice(price, changes.h6)],
    [total - 60, pastPrice(price, changes.h1)],
    [total - 5, pastPrice(price, changes.m5)],
    [total, price],
  ];
  const rand = seededRandom(hashSeed(seedKey));
  // Meme coins are jumpy: per-minute volatility grows with the day's move.
  const sigma = 0.0022 + Math.min(Math.abs(changes.h24), 150) / 100 * 0.0035;
  const logs = new Array<number>(total + 1);

  for (let s = 0; s < anchors.length - 1; s++) {
    const [i0, p0] = anchors[s];
    const [i1, p1] = anchors[s + 1];
    const n = i1 - i0;
    const a = Math.log(p0);
    const b = Math.log(p1);
    const walk = [0];
    for (let k = 1; k <= n; k++) walk.push(walk[k - 1] + gaussian(rand) * sigma);
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      // Brownian bridge: pinned to a at k=0 and b at k=n.
      logs[i0 + k] = a + (b - a) * f + (walk[k] - f * walk[n]);
    }
  }

  const start = nowMs - total * MINUTE_MS;
  return logs.map((l, i) => ({ t: start + i * MINUTE_MS, p: Math.exp(l) }));
}

/** The last `range` of a series, evenly thinned to a drawable count; always keeps the newest point. */
export function sliceRange(series: PricePoint[], range: ChartRange): PricePoint[] {
  if (!series.length) return [];
  const window = series.slice(-(RANGE_MINUTES[range] + 1));
  const want = RANGE_POINTS[range];
  if (window.length <= want + 1) return window;
  const step = (window.length - 1) / want;
  const out: PricePoint[] = [];
  for (let i = 0; i <= want; i++) out.push(window[Math.round(i * step)]);
  return out;
}

export function seriesStats(points: PricePoint[]) {
  if (!points.length) return { first: 0, last: 0, high: 0, low: 0, changePct: 0 };
  let high = -Infinity;
  let low = Infinity;
  for (const { p } of points) {
    if (p > high) high = p;
    if (p < low) low = p;
  }
  const first = points[0].p;
  const last = points[points.length - 1].p;
  return { first, last, high, low, changePct: first > 0 ? ((last - first) / first) * 100 : 0 };
}

/** % move from a KOL's call price to now. */
export function changeSince(callPrice: number, price: number): number {
  if (!(callPrice > 0) || !Number.isFinite(price)) return 0;
  return ((price - callPrice) / callPrice) * 100;
}

/* ------------------------------------------------------------ formatting */

/**
 * Meme prices run from dollars to millionths. Four significant digits; below
 * 0.0001 the run of zeros is written as a subscript count: $0.0₅4210.
 */
export function formatMemePrice(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  // Round to 4 significant digits first, so 0.099999 becomes 0.1, not 0.0(1)0000.
  const v = Number(value.toPrecision(4));
  if (v >= 1) return `$${v.toLocaleString("en-US", { maximumFractionDigits: 3, minimumFractionDigits: 2 })}`;
  // Zeros between the point and the first significant digit: 0.1 → 0, 0.0123 → 1.
  const zeros = Math.ceil(-Math.log10(v) - 1e-9) - 1;
  const digits = Math.round(v * 10 ** (zeros + 4)).toString().slice(0, 4).replace(/0+$/, "") || "0";
  if (zeros >= 4) {
    const sub = String(zeros).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);
    return `$0.0${sub}${digits}`;
  }
  return `$0.${"0".repeat(zeros)}${digits}`;
}

export function formatCompactUsd(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value >= 1e9) return `$${trim(value / 1e9)}B`;
  if (value >= 1e6) return `$${trim(value / 1e6)}M`;
  if (value >= 1e3) return `$${trim(value / 1e3)}K`;
  return `$${value.toFixed(0)}`;
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value >= 1e6) return `${trim(value / 1e6)}M`;
  if (value >= 1e3) return `${trim(value / 1e3)}K`;
  return value.toFixed(0);
}

function trim(value: number): string {
  return value >= 100 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, "");
}

/** Signed % with a true minus sign: +18.4%, −6.3%. */
export function formatPct(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const text = abs >= 100 ? abs.toFixed(0) : abs.toFixed(1);
  return `${value < 0 ? "−" : "+"}${text}%`;
}

export function formatAgo(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 1) return "now";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}

/** Whole tokens for a USD amount, for the buy ticket. */
export function tokensFor(usd: number, price: number): number {
  if (!(usd > 0) || !(price > 0)) return 0;
  return usd / price;
}

export function formatTokens(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "0";
  if (amount >= 1e6) return `${trim(amount / 1e6)}M`;
  if (amount >= 1e3) return amount.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return amount.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
