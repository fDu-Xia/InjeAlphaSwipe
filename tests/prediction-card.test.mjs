// Run with: node --experimental-strip-types --no-warnings --test tests/prediction-card.test.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { pickNewsImage } from "../lib/news-images.ts";
import { swipeNotional, SWIPE } from "../features/perp/lib/perpMath.ts";
import { EVENT_INSIGHTS } from "../features/prediction/data/eventInsights.ts";
import { analyzeEvent, conviction, formatResolves, formatVolume } from "../features/prediction/lib/eventAnalysis.ts";
import { BUTTON_STAKE, MIN_STAKE, SWIPE_MAX_STAKE } from "../features/prediction/lib/predictionMath.ts";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const cache = JSON.parse(await read("data/prediction-cache.json"));
const market = (label, yesPrice, extra = {}) => ({
  id: label,
  conditionId: `0x${"0".repeat(64)}`,
  question: label,
  label,
  yesPrice,
  volume: 1,
  active: true,
  closed: false,
  tickSize: 0.001,
  ...extra,
});

test("swipe distance sizes the stake from $1 at the trigger to the max at a full swipe", () => {
  assert.equal(swipeNotional(SWIPE.triggerPx, SWIPE_MAX_STAKE), MIN_STAKE);
  assert.equal(swipeNotional(-SWIPE.fullSizePx, SWIPE_MAX_STAKE), SWIPE_MAX_STAKE, "left swipes size the same way");
  assert.equal(swipeNotional(SWIPE.fullSizePx * 2, SWIPE_MAX_STAKE), SWIPE_MAX_STAKE, "capped");
  const mid = swipeNotional((SWIPE.triggerPx + SWIPE.fullSizePx) / 2, SWIPE_MAX_STAKE);
  assert.ok(mid > MIN_STAKE && mid < SWIPE_MAX_STAKE, `mid swipe = ${mid}`);
  assert.ok(BUTTON_STAKE >= MIN_STAKE && BUTTON_STAKE <= SWIPE_MAX_STAKE);
});

test("every news photo the picker can return is a committed local file", () => {
  const texts = [
    "Fed Decision in December? rate hike",
    "What price will Bitcoin hit in 2026?",
    "Bitcoin and Ethereum Slide",
    "Counter-Strike: Natus Vincere vs Vitality",
    "Next French Presidential Election",
    "Prime Minister of Israel after the next election?",
    "Jensen Huang out as NVIDIA CEO",
    "Elon Musk # tweets",
    "Apple vs. ASML AAPL",
    "Meta ad stocks",
    "Tesla deliveries TSLA",
    "BNB burn",
    "Top 15 dividend stocks",
    "something unrelated",
  ];
  for (const text of texts) {
    for (const seed of ["a", "b", "c", "d"]) {
      const photo = pickNewsImage(text, seed);
      assert.match(photo.src, /^\/news-images\/[a-z-]+\.jpg$/);
      assert.ok(photo.alt.length > 10, `${photo.src} has alt text`);
      assert.ok(existsSync(new URL(`../public${photo.src}`, import.meta.url)), `${photo.src} exists`);
    }
  }
});

test("news photos follow the topic", () => {
  assert.equal(pickNewsImage("Counter-Strike: FUT Esports vs Spirit", "x").src.includes("esports"), true);
  assert.equal(pickNewsImage("Next French Presidential Election", "x").src, "/news-images/paris.jpg");
  assert.equal(pickNewsImage("Jensen Huang out as NVIDIA CEO", "x").src, "/news-images/chips.jpg");
  assert.equal(pickNewsImage("Fed Decision in December?", "x").src.match(/dollars|market-red/) !== null, true);
  assert.equal(pickNewsImage("Why Saylor won't back a freeze BTC", "x").src.includes("bitcoin"), true);
});

test("every cached event gets an authored AI analysis", () => {
  for (const event of cache.events) {
    const analysis = analyzeEvent(event, event.markets[0], EVENT_INSIGHTS);
    assert.equal(analysis.authored, true, `${event.id} ${event.title}`);
    for (const key of ["lean", "take", "yesCase", "noCase", "risk"]) {
      assert.ok(analysis[key].length > 10, `${event.id}.${key}`);
    }
    assert.ok(analysis.drivers.length >= 2, `${event.id}.drivers`);
  }
});

test("an event without an authored entry still gets an odds-based analysis", () => {
  const event = {
    id: "unknown",
    title: "Will it rain?",
    description: "Resolves YES if it rains. Otherwise NO.",
    endDate: "2030-01-01T00:00:00Z",
    volume24hr: 0,
    markets: [market("Rain", 0.62), market("Settled", 1, { closed: true })],
  };
  const analysis = analyzeEvent(event, event.markets[0], {});
  assert.equal(analysis.authored, false);
  assert.equal(analysis.favorite?.label, "Rain", "closed rows never count as the favorite");
  assert.match(analysis.lean, /Rain leads at 62%/);
  assert.match(analysis.take, /^Resolves YES if it rains\./);
  assert.equal(analysis.conviction, "Coin flip");
});

test("conviction, timing and volume labels", () => {
  assert.equal(conviction(0.94), "Priced in");
  assert.equal(conviction(0.05), "Priced in");
  assert.equal(conviction(0.5), "Coin flip");
  assert.equal(conviction(0.75), "Leaning");
  assert.equal(conviction(Number.NaN), "Coin flip");
  const now = Date.parse("2026-12-04T00:00:00Z");
  assert.equal(formatResolves("2026-12-03T00:00:00Z", now), "Resolution due");
  assert.equal(formatResolves("2026-12-04T05:00:00Z", now), "Resolves in 5h");
  assert.equal(formatResolves("2026-12-10T00:00:00Z", now), "Resolves in 6d");
  assert.equal(formatResolves("nope", now), "");
  assert.equal(formatVolume(5_403_599), "$5.4M");
  assert.equal(formatVolume(830_000), "$830K");
  assert.equal(formatVolume(0), "—");
});
