// Run with: node --experimental-strip-types --test tests/meme-feed.test.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { SWIPE, swipeNotional } from "../features/perp/lib/perpMath.ts";
import {
  BUTTON_BUY,
  RANGE_MINUTES,
  SWIPE_MAX_BUY,
  buildSeries,
  changeSince,
  formatCompactUsd,
  formatMemePrice,
  formatPct,
  seriesStats,
  sliceRange,
} from "../features/meme/lib/memeMath.ts";

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);
const CHANGES = { m5: 0.4, h1: 2.1, h6: 7.2, h24: 18.4 };
const close = (a, b, tol = 1e-9) => Math.abs(a - b) / b < tol;

test("the reconstructed curve passes exactly through every DEX anchor", () => {
  const s = buildSeries("NINJA", 0.01234, CHANGES, NOW);
  assert.equal(s.length, RANGE_MINUTES["24h"] + 1, "one point per minute for 24h");
  assert.equal(s.at(-1).t, NOW);
  assert.ok(close(s.at(-1).p, 0.01234), "ends at today's price");
  assert.ok(close(s[0].p, 0.01234 / 1.184), "24h ago matches the 24h change");
  assert.ok(close(s.at(-361).p, 0.01234 / 1.072), "6h ago matches the 6h change");
  assert.ok(close(s.at(-61).p, 0.01234 / 1.021), "1h ago matches the 1h change");
  assert.ok(close(s.at(-6).p, 0.01234 / 1.004), "5m ago matches the 5m change");
  assert.ok(s.every((pt) => pt.p > 0 && Number.isFinite(pt.p)), "always a positive price");
});

test("the same token always draws the same line, different tokens differ", () => {
  const a = buildSeries("KIRA", 0.0041, CHANGES, NOW);
  const b = buildSeries("KIRA", 0.0041, CHANGES, NOW);
  const c = buildSeries("PING", 0.0041, CHANGES, NOW);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((p) => p.p), c.map((p) => p.p));
});

test("ranges slice from the end and keep the newest point", () => {
  const s = buildSeries("SHROOM", 0.0044, CHANGES, NOW);
  for (const range of ["1h", "6h", "24h"]) {
    const pts = sliceRange(s, range);
    assert.equal(pts.at(-1), s.at(-1), `${range} ends now`);
    assert.equal(pts[0].t, NOW - RANGE_MINUTES[range] * 60_000, `${range} starts at the window edge`);
    assert.ok(pts.length <= 145, `${range} stays drawable`);
  }
  const day = seriesStats(sliceRange(s, "24h"));
  assert.ok(close(day.changePct, 18.4, 1e-6), "the 24h view reports the 24h change");
});

test("empty or invalid input never throws", () => {
  assert.deepEqual(buildSeries("X", 0, CHANGES, NOW), []);
  assert.deepEqual(sliceRange([], "1h"), []);
  assert.equal(seriesStats([]).changePct, 0);
  assert.equal(changeSince(0, 1), 0);
});

test("meme prices read at every scale", () => {
  assert.equal(formatMemePrice(1.5), "$1.50");
  assert.equal(formatMemePrice(0.01234), "$0.01234");
  assert.equal(formatMemePrice(0.1), "$0.1");
  assert.equal(formatMemePrice(0.099999), "$0.1", "rounding carries into the next digit");
  assert.equal(formatMemePrice(0.0006041), "$0.0006041");
  assert.equal(formatMemePrice(0.00000892), "$0.0₅892", "long zero runs collapse to a subscript");
  assert.equal(formatMemePrice(0.000001214), "$0.0₅1214");
  assert.equal(formatMemePrice(0), "—");
  assert.equal(formatCompactUsd(12_340_000), "$12.3M");
  assert.equal(formatCompactUsd(892_000), "$892K");
  assert.equal(formatPct(18.4), "+18.4%");
  assert.equal(formatPct(-6.3), "−6.3%");
});

test("the bundled snapshot only lists tokens with usable market data", async () => {
  const cache = JSON.parse(await readFile(new URL("../data/meme-cache.json", import.meta.url), "utf8"));
  assert.ok(cache.tokens.length >= 6);
  const symbols = new Set();
  for (const t of cache.tokens) {
    // A live refresh can report 0 liquidity / cap for a dormant pair; price must exist.
    assert.ok(t.priceUsd > 0 && t.liquidityUsd >= 0 && t.marketCapUsd >= 0, t.symbol);
    for (const k of ["m5", "h1", "h6", "h24"]) assert.ok(Number.isFinite(t.changes[k]), `${t.symbol} ${k}`);
    assert.ok(!symbols.has(t.symbol), `duplicate ${t.symbol}`);
    symbols.add(t.symbol);
  }
});

test("a buy swipe sizes the buy from $1 at the trigger to the max at a full swipe", async () => {
  assert.equal(swipeNotional(SWIPE.triggerPx, SWIPE_MAX_BUY), 1);
  assert.equal(swipeNotional(SWIPE.fullSizePx, SWIPE_MAX_BUY), SWIPE_MAX_BUY);
  assert.ok(BUTTON_BUY >= 1 && BUTTON_BUY <= SWIPE_MAX_BUY);
  const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
  const [arena, card] = await Promise.all([read("features/meme/MemeArena.tsx"), read("features/meme/components/MemeCard.tsx")]);
  assert.match(card, /onDecision\("buy", swipeNotional\(dx, SWIPE_MAX_BUY\)\)/);
  // The feed buys straight from the swipe; only the chart's Buy button opens the ticket.
  assert.match(arena, /void buy\(token, usd\)\.then/);
  assert.match(arena, /signOrderTicket\(/);
  assert.equal((arena.match(/setBuying\(detailToken\)/g) ?? []).length, 1);
  assert.doesNotMatch(arena, /setBuying\(current/);
});
