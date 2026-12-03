// Refresh data/meme-cache.json from DexScreener's public API (no key needed).
//
//   npm run memes:sync
//
// For each token already in the cache, search DexScreener by symbol, keep only
// pairs on the Injective chain whose base token matches, and take the most
// liquid one. Tokens that can't be found keep their previous values, so a
// failed or partial fetch never empties the arena. Nothing here touches X.
import { readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const PROJECT_ROOT = resolve(import.meta.dirname, "..");
const CACHE_PATH = resolve(PROJECT_ROOT, "data/meme-cache.json");
const SEARCH_URL = "https://api.dexscreener.com/latest/dex/search?q=";
const DEX_NAMES = { dojoswap: "DojoSwap", astroport: "Astroport", helix: "Helix", choice: "Choice", hydro: "Hydro" };

const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

async function findPair(symbol) {
  const response = await fetch(`${SEARCH_URL}${encodeURIComponent(symbol)}`, {
    headers: { accept: "application/json", "user-agent": "alphaswipe-meme-sync" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`DexScreener ${response.status}`);
  const { pairs = [] } = await response.json();
  return pairs
    .filter((p) => p.chainId === "injective" && p.baseToken?.symbol?.toUpperCase() === symbol.toUpperCase())
    .sort((a, b) => num(b.liquidity?.usd) - num(a.liquidity?.usd))[0];
}

function toToken(previous, pair) {
  const price = num(pair.priceUsd);
  if (!(price > 0)) return previous;
  return {
    symbol: previous.symbol,
    name: pair.baseToken?.name || previous.name,
    dex: DEX_NAMES[pair.dexId] ?? pair.dexId ?? previous.dex,
    priceUsd: price,
    changes: {
      m5: num(pair.priceChange?.m5),
      h1: num(pair.priceChange?.h1),
      h6: num(pair.priceChange?.h6),
      h24: num(pair.priceChange?.h24),
    },
    // Never fall back to the previous (possibly seeded) figures: a refreshed row is
    // all live data, and a figure DexScreener doesn't report reads as 0.
    marketCapUsd: num(pair.marketCap, num(pair.fdv)),
    liquidityUsd: num(pair.liquidity?.usd),
    volume24hUsd: num(pair.volume?.h24),
    txns24h: { buys: num(pair.txns?.h24?.buys), sells: num(pair.txns?.h24?.sells) },
    pairUrl: pair.url ?? "",
  };
}

const cache = JSON.parse(await readFile(CACHE_PATH, "utf8"));
let found = 0;
const tokens = [];
for (const token of cache.tokens) {
  try {
    const pair = await findPair(token.symbol);
    if (pair) {
      tokens.push(toToken(token, pair));
      found++;
      console.log(`✓ ${token.symbol} ${pair.dexId} $${pair.priceUsd} (${num(pair.priceChange?.h24)}% 24h)`);
    } else {
      tokens.push(token);
      console.log(`· ${token.symbol} not found on Injective, kept previous values`);
    }
  } catch (error) {
    tokens.push(token);
    console.log(`! ${token.symbol} ${error instanceof Error ? error.message : error}, kept previous values`);
  }
}

if (!found) {
  console.log("No tokens refreshed; cache left unchanged.");
  process.exit(0);
}

const next = {
  ...cache,
  source: "dexscreener",
  note: `Snapshot from DexScreener's public API (${found}/${cache.tokens.length} tokens refreshed).`,
  fetchedAt: new Date().toISOString(),
  tokens,
};
const tmp = `${CACHE_PATH}.tmp`;
await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`);
await rename(tmp, CACHE_PATH);
console.log(`Wrote ${CACHE_PATH}`);
