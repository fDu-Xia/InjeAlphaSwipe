import cache from "@/data/meme-cache.json";
import { changeSince, type PriceChanges } from "../lib/memeMath";

/**
 * The Meme arena's feed: KOL posts about Injective meme tokens, one card each.
 *
 * Token market data comes from data/meme-cache.json (a bundled snapshot that
 * `npm run memes:sync` refreshes from DexScreener). The KOLs and their posts
 * are FICTIONAL: invented handles and invented text standing in for a future
 * X feed. No X/Twitter API is called.
 */

export type MemeToken = {
  symbol: string;
  name: string;
  dex: string;
  priceUsd: number;
  changes: PriceChanges;
  marketCapUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  txns24h: { buys: number; sells: number };
  pairUrl: string;
};

export type Kol = {
  id: string;
  name: string;
  handle: string;
  followers: number;
  /** Share of this KOL's past calls that were up a week later (demo). */
  hitRate: number;
};

/** call: buy now · alpha: early find · chart: technical read · fade: a warning. */
export type PostStance = "call" | "alpha" | "chart" | "fade";

export type KolPost = {
  id: string;
  kolId: string;
  symbol: string;
  stance: PostStance;
  text: string;
  minutesAgo: number;
  /** The price when the post went out, so the card can show the move since. */
  callPriceUsd: number;
  likes: number;
  reposts: number;
  replies: number;
};

export type MemeCall = KolPost & { kol: Kol; token: MemeToken; sinceCallPct: number };

export const MEME_DATA_SOURCE = cache.source as "seed" | "dexscreener";
export const MEME_DATA_FETCHED_AT = cache.fetchedAt;

export const MEME_TOKENS: MemeToken[] = cache.tokens;

export const STANCE_LABEL: Record<PostStance, string> = {
  call: "Call",
  alpha: "Alpha",
  chart: "Chart",
  fade: "Fade",
};

export const KOLS: Kol[] = [
  { id: "nina", name: "Nunchuck Nina", handle: "nunchucknina_demo", followers: 48200, hitRate: 61 },
  { id: "larry", name: "Lowcap Larry", handle: "lowcaplarry_demo", followers: 112400, hitRate: 54 },
  { id: "hound", name: "Helix Hound", handle: "helixhound_demo", followers: 31500, hitRate: 66 },
  { id: "ghost", name: "gm ghost", handle: "gmghost_demo", followers: 9800, hitRate: 48 },
  { id: "cat", name: "Cat Theory", handle: "cattheory_demo", followers: 22100, hitRate: 58 },
  { id: "monk", name: "Chain Monk", handle: "chainmonk_demo", followers: 76400, hitRate: 71 },
];

/** callAt is a multiplier on today's price, so the move-since-call stays coherent after a sync. */
const POSTS: (Omit<KolPost, "callPriceUsd"> & { callAt: number })[] = [
  {
    id: "p1", kolId: "nina", symbol: "NINJA", stance: "call", minutesAgo: 14, callAt: 0.94,
    text: "NINJA reclaimed the range high on real volume. Injective's OG dog is waking up. Bag loaded, not selling under 2x.",
    likes: 1840, reposts: 412, replies: 133,
  },
  {
    id: "p2", kolId: "larry", symbol: "NONJA", stance: "alpha", minutesAgo: 38, callAt: 0.71,
    text: "Sub-$1M cap, buyers 2:1 over sellers, chart went vertical this morning. Lowcap season on INJ starts with NONJA. NFA, size small.",
    likes: 3120, reposts: 954, replies: 402,
  },
  {
    id: "p3", kolId: "monk", symbol: "DRUGS", stance: "fade", minutesAgo: 52, callAt: 1.18,
    text: "Sellers outnumber buyers almost 2 to 1 on DRUGS and liquidity is thin. If you're up, take it. Don't be exit liquidity.",
    likes: 960, reposts: 188, replies: 77,
  },
  {
    id: "p4", kolId: "cat", symbol: "KIRA", stance: "chart", minutesAgo: 75, callAt: 1.02,
    text: "KIRA bleeding slowly into support at the weekly level. Not a buy yet. I'd want a higher low on the 4h before touching it.",
    likes: 540, reposts: 61, replies: 48,
  },
  {
    id: "p5", kolId: "hound", symbol: "SHROOM", stance: "call", minutesAgo: 22, callAt: 0.83,
    text: "SHROOM is the most traded meme on Injective today and it isn't close. 3.5K txns, steady bid. Riding this one.",
    likes: 2210, reposts: 507, replies: 196,
  },
  {
    id: "p6", kolId: "ghost", symbol: "PING", stance: "alpha", minutesAgo: 140, callAt: 1.09,
    text: "gm. PING dev just shipped the staking page. Market hasn't noticed yet. Accumulating quietly.",
    likes: 310, reposts: 44, replies: 29,
  },
  {
    id: "p7", kolId: "nina", symbol: "QUNT", stance: "chart", minutesAgo: 190, callAt: 0.97,
    text: "QUNT doing the boring thing: higher lows for five days straight. Boring charts make money.",
    likes: 720, reposts: 98, replies: 41,
  },
  {
    id: "p8", kolId: "larry", symbol: "GINGER", stance: "call", minutesAgo: 260, callAt: 0.9,
    text: "GINGER at $600K cap is the cheapest cat on Injective. Buying the floor, targeting $5M. Few understand.",
    likes: 1480, reposts: 366, replies: 210,
  },
  {
    id: "p9", kolId: "monk", symbol: "NONJA", stance: "fade", minutesAgo: 18, callAt: 0.96,
    text: "+70% in a day on under $100K liquidity. A $10K sell moves this 10%. Fine to play, but this is a casino chip, not a hold.",
    likes: 1290, reposts: 301, replies: 118,
  },
  {
    id: "p10", kolId: "hound", symbol: "NINJA", stance: "chart", minutesAgo: 95, callAt: 0.89,
    text: "NINJA 6h: clean breakout and retest. Invalidation below the retest; target is the old high. Simple.",
    likes: 860, reposts: 140, replies: 52,
  },
  {
    id: "p11", kolId: "cat", symbol: "GINGER", stance: "alpha", minutesAgo: 330, callAt: 0.93,
    text: "Two cat coins on Injective and only one is still ranging at the lows. Watching GINGER for the rotation trade.",
    likes: 410, reposts: 57, replies: 23,
  },
  {
    id: "p12", kolId: "ghost", symbol: "SHROOM", stance: "fade", minutesAgo: 8, callAt: 1.01,
    text: "Love SHROOM, but +40% in 24h with the 5m candles going parabolic? I trimmed half. Let it cool.",
    likes: 260, reposts: 31, replies: 64,
  },
];

const byId = new Map(KOLS.map((k) => [k.id, k]));
const bySymbol = new Map(MEME_TOKENS.map((t) => [t.symbol, t]));

export function getToken(symbol: string): MemeToken | undefined {
  return bySymbol.get(symbol);
}

/** Newest posts first; posts about tokens missing from the cache are dropped. */
export const MEME_CALLS: MemeCall[] = POSTS.flatMap(({ callAt, ...post }) => {
  const token = bySymbol.get(post.symbol);
  const kol = byId.get(post.kolId);
  if (!token || !kol) return [];
  const callPriceUsd = token.priceUsd * callAt;
  return [{ ...post, callPriceUsd, kol, token, sinceCallPct: changeSince(callPriceUsd, token.priceUsd) }];
}).sort((a, b) => a.minutesAgo - b.minutesAgo);

export function callsFor(symbol: string): MemeCall[] {
  return MEME_CALLS.filter((c) => c.symbol === symbol);
}
