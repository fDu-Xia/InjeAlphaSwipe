// Refresh data/prediction-cache.json from Polymarket's public Gamma API plus a news chain.
//
//   npm run predictions:sync            refresh the cache (fresher odds beat a strict news ratio)
//   node scripts/sync-predictions.mjs --seed   write the committed seed snapshot; exit 1 if <50% real news
//
// News per event, first hit wins: Bing News RSS -> Google News RSS -> GDELT DOC 2.0
// -> the previous cache article -> a labelled Polymarket "market context" fallback.
// Each source gets at most 3 attempts per event (waits 1s, 3s); the run is capped at 60
// news requests. Offline / failed Gamma never touches the cache.
//
// Env overrides (Node fetch ignores HTTPS_PROXY, so these simulate outages):
//   PREDICTIONS_GAMMA_URL, PREDICTIONS_BING_URL, PREDICTIONS_GOOGLE_URL, PREDICTIONS_GDELT_URL
import { readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseBingRss, parseGoogleRss } from "./lib/newsParsers.mjs";

const PROJECT_ROOT = resolve(import.meta.dirname, "..");
const CACHE_PATH = resolve(PROJECT_ROOT, "data/prediction-cache.json");
const GAMMA_URL = process.env.PREDICTIONS_GAMMA_URL ?? "https://gamma-api.polymarket.com/events";
const BING_URL = process.env.PREDICTIONS_BING_URL ?? "https://www.bing.com/news/search";
const GOOGLE_URL = process.env.PREDICTIONS_GOOGLE_URL ?? "https://news.google.com/rss/search";
const GDELT_URL = process.env.PREDICTIONS_GDELT_URL ?? "https://api.gdeltproject.org/api/v2/doc/doc";

// Keep in sync with features/prediction/lib/predictionMath.ts (a unit test asserts it).
const TRADABLE_MIN = 0.02;
const TRADABLE_MAX = 0.98;

const KEEP_EVENTS = 12;
const MAX_MARKETS = 12;
const MAX_NEWS_REQUESTS = 60;
const BACKOFF_MS = [1000, 3000];
const GDELT_SPACING_MS = 6000;
const EVENT_SPACING_MS = 300;
const MIN_REAL_RATIO = 0.5;
const UA = { "user-agent": "alphaswipe-prediction-sync", accept: "*/*" };

const seed = process.argv.includes("--seed");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const safeJsonArray = (value) => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const isTradable = (m) => m.active === true && m.closed === false && m.yesPrice >= TRADABLE_MIN && m.yesPrice <= TRADABLE_MAX;
const isReal = (news) => !["seed", "Polymarket"].includes(news.source) && /^https?:\/\//.test(news.url);

function toMarket(raw) {
  const outcomes = safeJsonArray(raw.outcomes).map((o) => String(o).toLowerCase());
  const prices = safeJsonArray(raw.outcomePrices).map(Number);
  const yesIndex = Math.max(0, outcomes.indexOf("yes"));
  const yesPrice = prices[yesIndex];
  if (!raw.id || !raw.question || !Number.isFinite(yesPrice) || yesPrice < 0 || yesPrice > 1) return null;
  return {
    id: String(raw.id),
    conditionId: String(raw.conditionId ?? ""),
    question: String(raw.question),
    label: String(raw.groupItemTitle || raw.question),
    yesPrice,
    volume: num(raw.volume),
    active: raw.active === true,
    closed: raw.closed === true,
    tickSize: num(raw.orderPriceMinTickSize, 0.001) || 0.001,
  };
}

async function fetchGamma() {
  const base = new URL(GAMMA_URL);
  for (const [k, v] of Object.entries({ active: "true", closed: "false", order: "volume24hr", ascending: "false", limit: "30" })) {
    if (!base.searchParams.has(k)) base.searchParams.set(k, v);
  }
  const response = await fetch(base, { headers: { ...UA, accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Gamma ${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Gamma returned a non-array");
  return rows
    .flatMap((e) => {
      if (!e?.id || !e.slug || !e.title) return [];
      const markets = (Array.isArray(e.markets) ? e.markets : [])
        .map(toMarket)
        .filter(Boolean)
        .sort((a, b) => b.volume - a.volume)
        .slice(0, MAX_MARKETS);
      if (!markets.some(isTradable)) return [];
      return [{
        id: String(e.id),
        slug: String(e.slug),
        title: String(e.title),
        description: String(e.description ?? ""),
        endDate: String(e.endDate ?? ""),
        volume24hr: num(e.volume24hr),
        markets,
      }];
    })
    .slice(0, KEEP_EVENTS);
}

// ---- news chain ----
let newsRequests = 0;
let gdeltBlocked = false;
let lastGdelt = 0;

/** Up to 3 attempts; `accept(text)` decides whether the body is usable. Returns text or null. */
async function fetchWithRetry(url, accept) {
  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
    if (newsRequests >= MAX_NEWS_REQUESTS) return null;
    newsRequests++;
    try {
      const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12_000) });
      if (response.status === 429) return { rateLimited: true };
      if (response.ok) {
        const text = await response.text();
        if (accept(text)) return { text };
      }
    } catch {
      // network error: fall through to retry
    }
    if (attempt < BACKOFF_MS.length) await sleep(BACKOFF_MS[attempt]);
  }
  return null;
}

const withParams = (base, params) => {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url;
};
const looksRss = (text) => /<rss[\s>]|<channel[\s>]/i.test(text);

async function fromBing(title) {
  const res = await fetchWithRetry(withParams(BING_URL, { q: title, format: "rss" }), looksRss);
  const hit = res?.text ? parseBingRss(res.text)[0] : null;
  return hit ? { ...hit, via: "bing" } : null;
}

async function fromGoogle(title) {
  const url = withParams(GOOGLE_URL, { q: title, hl: "en-US", gl: "US", ceid: "US:en" });
  const res = await fetchWithRetry(url, looksRss);
  const hit = res?.text ? parseGoogleRss(res.text)[0] : null;
  return hit ? { ...hit, via: "google" } : null;
}

async function fromGdelt(title) {
  if (gdeltBlocked) return null;
  const wait = lastGdelt + GDELT_SPACING_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastGdelt = Date.now();
  const url = withParams(GDELT_URL, { query: title, mode: "artlist", format: "json", maxrecords: "1", sort: "datedesc" });
  const res = await fetchWithRetry(url, (t) => t.trim().startsWith("{"));
  if (res?.rateLimited) {
    gdeltBlocked = true;
    return null;
  }
  if (!res?.text) return null;
  try {
    const article = JSON.parse(res.text).articles?.[0];
    if (!article?.title || !/^https?:\/\//.test(article.url ?? "")) return null;
    const d = String(article.seendate ?? "").match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/);
    const publishedAt = d ? `${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}:${d[6]}Z` : "";
    return { title: article.title, url: article.url, source: article.domain || "GDELT", publishedAt, via: "gdelt" };
  } catch {
    return null;
  }
}

async function findNews(event, previous, fetchedAt) {
  for (const source of [fromBing, fromGoogle, fromGdelt]) {
    const hit = await source(event.title);
    if (hit) return { ...hit, publishedAt: hit.publishedAt || fetchedAt };
  }
  if (previous && isReal(previous)) return { ...previous, via: "cache" };
  return {
    title: event.title,
    source: "Polymarket",
    url: `https://polymarket.com/event/${event.slug}`,
    publishedAt: fetchedAt,
    via: "polymarket",
  };
}

// ---- main ----
let previousEvents = [];
try {
  previousEvents = JSON.parse(await readFile(CACHE_PATH, "utf8")).events ?? [];
} catch {
  // first run: no cache yet
}
const previousNews = new Map(previousEvents.map((e) => [e.id, e.news]));

let gamma = [];
try {
  gamma = await fetchGamma();
} catch (error) {
  console.log(`! ${error instanceof Error ? error.message : error}`);
}
if (!gamma.length) {
  console.log("No events fetched from Polymarket; cache left unchanged.");
  process.exit(0);
}

const fetchedAt = new Date().toISOString();
const events = [];
for (const event of gamma) {
  const news = await findNews(event, previousNews.get(event.id), fetchedAt);
  events.push({ ...event, news });
  console.log(`${isReal(news) ? "✓" : "·"} ${event.title} [${news.via}] ${news.source}`);
  await sleep(EVENT_SPACING_MS);
}

const real = events.filter((e) => isReal(e.news)).length;
const ratio = real / events.length;
const pct = Math.round(ratio * 100);
const via = {};
for (const e of events) via[e.news.via] = (via[e.news.via] ?? 0) + 1;
console.log(`events ${events.length}, real-news ${real} (${pct}%), via ${JSON.stringify(via)}, news requests ${newsRequests}`);

if (ratio < MIN_REAL_RATIO) {
  console.log(`WARNING: real-news ${pct}% is below the 50% target.`);
  if (seed) process.exit(1);
}

const date = fetchedAt.slice(0, 10);
const next = {
  source: seed ? "seed" : "live",
  fetchedAt,
  note: seed
    ? `Committed snapshot of a real sync run on ${date}; refresh with npm run predictions:sync`
    : `Snapshot from Polymarket Gamma API on ${date} (${real}/${events.length} events with real news).`,
  events,
};
const tmp = `${CACHE_PATH}.tmp`;
await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`);
await rename(tmp, CACHE_PATH);
console.log(`Wrote ${CACHE_PATH}`);
