// Run with: node --experimental-strip-types --test tests/prediction-feed.test.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { decodeBingLink, parseBingRss, parseGoogleRss } from "../scripts/lib/newsParsers.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const seed = JSON.parse(await read("data/prediction-cache.json"));
const TRADABLE_MIN = 0.02;
const TRADABLE_MAX = 0.98;
const tradable = (m) => m.active === true && m.closed === false && m.yesPrice >= TRADABLE_MIN && m.yesPrice <= TRADABLE_MAX;
const isReal = (n) => !["seed", "Polymarket"].includes(n.source) && /^https?:\/\//.test(n.url);

test("decodeBingLink extracts the real article URL from an apiclick redirect", () => {
  const link =
    "http://www.bing.com/news/apiclick.aspx?ref=FexRss&aid=&url=https%3a%2f%2fexample.test%2fa%3fx%3d1%26y%3d2&c=1";
  assert.equal(decodeBingLink(link), "https://example.test/a?x=1&y=2");
  assert.equal(decodeBingLink("https://example.test/plain"), "https://example.test/plain", "no url= keeps the raw link");
});

test("parseBingRss reads the synthetic fixture (fake outlets)", async () => {
  const items = parseBingRss(await read("tests/fixtures/bing-news.xml"));
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    title: "Fixture headline one & more",
    url: "https://example.test/story-one?a=1&b=2",
    source: "Example Wire",
    publishedAt: "2025-12-04T10:30:00.000Z",
  });
  assert.equal(items[1].source, "Fixture Daily");
  assert.equal(items[1].url, "https://fixture-daily.test/two");
});

test("parseBingRss and parseGoogleRss return [] for non-XML input", () => {
  assert.deepEqual(parseBingRss("<html>Sorry, rate limited</html>"), []);
  assert.deepEqual(parseBingRss(""), []);
  assert.deepEqual(parseGoogleRss("Sorry..."), []);
});

test("parseGoogleRss strips the ' - Source' title suffix", () => {
  const xml = `<rss><channel><item><title>Headline here - Example Wire</title>
    <link>https://news.example.test/x</link><pubDate>Thu, 04 Dec 2025 10:30:00 GMT</pubDate>
    <source url="https://example.test">Example Wire</source></item></channel></rss>`;
  const [item] = parseGoogleRss(xml);
  assert.equal(item.title, "Headline here");
  assert.equal(item.source, "Example Wire");
  assert.equal(item.url, "https://news.example.test/x");
});

test("the committed seed has the AC1 shape", () => {
  assert.equal(seed.source, "seed");
  assert.ok(!Number.isNaN(Date.parse(seed.fetchedAt)));
  assert.ok(seed.events.length >= 6, "at least 6 events");
  for (const e of seed.events) {
    for (const k of ["id", "slug", "title", "description", "endDate"]) assert.equal(typeof e[k], "string", `${e.id} ${k}`);
    assert.equal(typeof e.volume24hr, "number");
    assert.match(e.news.url, /^https?:\/\//);
    assert.ok(["bing", "google", "gdelt", "cache", "polymarket"].includes(e.news.via));
    assert.ok(e.markets.length >= 1);
    assert.ok(e.markets.some(tradable), `${e.title} has a tradable market`);
    for (const m of e.markets) {
      for (const k of ["id", "conditionId", "question", "label"]) assert.equal(typeof m[k], "string");
      for (const k of ["yesPrice", "volume", "tickSize"]) assert.equal(typeof m[k], "number");
      assert.equal(typeof m.active, "boolean");
      assert.equal(typeof m.closed, "boolean");
    }
  }
});

test("the committed seed has at least 50% real news", () => {
  const ratio = seed.events.filter((e) => isReal(e.news)).length / seed.events.length;
  assert.ok(ratio >= 0.5, `real-news ratio ${ratio}`);
});

test("sync-predictions.mjs keeps its env override and exact messages", async () => {
  const src = await read("scripts/sync-predictions.mjs");
  for (const needle of ["PREDICTIONS_GAMMA_URL", "PREDICTIONS_BING_URL", "WARNING: real-news", "cache left unchanged."]) {
    assert.ok(src.includes(needle), needle);
  }
});

test(".mjs and .ts tradable constants agree", async (t) => {
  const ts = "features/prediction/lib/predictionMath.ts";
  if (!existsSync(new URL(`../${ts}`, import.meta.url))) return t.skip("predictionMath.ts not present yet");
  const pick = (src, name) => Number(src.match(new RegExp(`${name}\\s*(?::\\s*number\\s*)?=\\s*([0-9.]+)`))?.[1]);
  const [mjs, tsSrc] = [await read("scripts/sync-predictions.mjs"), await read(ts)];
  assert.equal(pick(mjs, "TRADABLE_MIN"), TRADABLE_MIN);
  assert.equal(pick(mjs, "TRADABLE_MAX"), TRADABLE_MAX);
  assert.equal(pick(tsSrc, "TRADABLE_MIN"), pick(mjs, "TRADABLE_MIN"));
  assert.equal(pick(tsSrc, "TRADABLE_MAX"), pick(mjs, "TRADABLE_MAX"));
});
