// Run with: node --experimental-strip-types --test tests/prediction-chain.test.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { MsgCreateBinaryOptionsMarketOrder } from "@injectivelabs/sdk-ts/core/modules";
import { resolveSwipe } from "../features/perp/lib/perpMath.ts";
import {
  TRADABLE_MAX,
  TRADABLE_MIN,
  defaultMarketIndex,
  formatAgo,
  formatOdds,
  isTradable,
  quoteOrder,
  swipeToSide,
  tradableReason,
} from "../features/prediction/lib/predictionMath.ts";
import {
  BO_MSG_VERSION,
  binaryOptionsScaleDecimals,
  orderTypeFor,
  toBinaryOptionsLimitOrderParams,
  toBinaryOptionsOrderParams,
  toCancelBinaryOptionsOrderParams,
  toChainDecimalString,
} from "../features/prediction/lib/boParams.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFile(path.join(ROOT, rel), "utf8");
const market = (yesPrice, extra = {}) => ({ active: true, closed: false, yesPrice, volume: 0, ...extra });
const close = (a, b) => Math.abs(a - b) < 1e-9;

test("isTradable: 0.02 and 0.98 are inclusive, just outside and closed/inactive are not", () => {
  assert.equal(TRADABLE_MIN, 0.02);
  assert.equal(TRADABLE_MAX, 0.98);
  assert.equal(isTradable(market(0.02)), true);
  assert.equal(isTradable(market(0.98)), true);
  assert.equal(isTradable(market(0.5)), true);
  assert.equal(isTradable(market(0.0199)), false);
  assert.equal(isTradable(market(0.9801)), false);
  assert.equal(isTradable(market(0.5, { closed: true })), false);
  assert.equal(isTradable(market(0.5, { active: false })), false);
  assert.equal(isTradable(market(Number.NaN)), false);
  assert.equal(tradableReason(market(0.5)), null);
  assert.equal(tradableReason(market(0.5, { closed: true })), "Closed");
  assert.equal(tradableReason(market(0.0005)), "Too lopsided to trade");
  assert.equal(tradableReason(market(0.995)), "Too lopsided to trade");
});

test("contract: perp swipe left = YES, right = NO, up = no order", () => {
  assert.equal(swipeToSide(resolveSwipe(-200, 0)), "yes");
  assert.equal(swipeToSide(resolveSwipe(200, 0)), "no");
  assert.equal(swipeToSide(resolveSwipe(0, -200)), null);
  assert.equal(swipeToSide(null), null);
});

// [p, side, worst, shares, margin] for a $10 stake, tick 0.001, 2c slippage, whole shares.
const TABLE = [
  [0.07, "yes", 0.09, 111, 9.99],
  [0.07, "no", 0.05, 10, 9.5],
  [0.29, "yes", 0.31, 32, 9.92],
  [0.29, "no", 0.27, 13, 9.49],
  [0.58, "yes", 0.6, 16, 9.6],
  [0.58, "no", 0.56, 22, 9.68],
  [0.98, "yes", 0.99, 10, 9.9],
  [0.98, "no", 0.96, 250, 10],
  [0.02, "yes", 0.04, 250, 10],
  [0.02, "no", 0.01, 10, 9.9],
];

for (const [p, side, worst, shares, margin] of TABLE) {
  test(`quoteOrder ${side.toUpperCase()} at p=${p}: worst ${worst}, ${shares} shares, margin ${margin}`, () => {
    const q = quoteOrder({ market: market(p), side, stake: 10 });
    assert.equal(q.ok, true);
    assert.equal(q.side, side);
    assert.equal(q.orderType, side === "yes" ? 1 : 2);
    assert.ok(close(q.worstPrice, worst), `worst ${q.worstPrice}`);
    assert.ok(close(q.costPerShare, side === "yes" ? worst : 1 - worst), `cost ${q.costPerShare}`);
    assert.ok(close(q.worstCostPerShare, side === "yes" ? worst : 1 - worst), `worst cost ${q.worstCostPerShare}`);
    assert.ok(q.worstCostPerShare >= q.displayPrice - 1e-9, "worst cost never beats the displayed price");
    assert.equal(q.shares, shares);
    assert.ok(close(q.margin, margin), `margin ${q.margin}`);
    assert.ok(q.margin <= 10 + 1e-9, "margin never exceeds the stake");
    assert.equal(q.payout, shares, "$1 per share");
    assert.ok(close(q.maxProfit, shares - margin), `maxProfit ${q.maxProfit}`);
    assert.ok(close(q.displayPrice, side === "yes" ? p : 1 - p), `display ${q.displayPrice}`);
  });
}

test("quantization: worst price lands on the tick, YES rounds up, NO rounds down", () => {
  const yes = quoteOrder({ market: market(0.0705), side: "yes", stake: 10 });
  const no = quoteOrder({ market: market(0.0705), side: "no", stake: 10 });
  assert.ok(close(yes.worstPrice, 0.091), `yes ${yes.worstPrice}`);
  assert.ok(close(no.worstPrice, 0.05), `no ${no.worstPrice}`);
  const coarse = quoteOrder({ market: market(0.413), side: "yes", stake: 10, tick: 0.01 });
  assert.ok(close(coarse.worstPrice, 0.44), `coarse ${coarse.worstPrice}`);
  const fractional = quoteOrder({ market: market(0.5), side: "yes", stake: 10, qTick: 0.1 });
  assert.ok(close(fractional.shares, 19.2), `shares ${fractional.shares}`);
  for (const [p] of TABLE) {
    for (const side of ["yes", "no"]) {
      const q = quoteOrder({ market: market(p), side, stake: 10 });
      assert.ok(Number.isInteger(Math.round(q.worstPrice * 1000)) && close(q.worstPrice * 1000, Math.round(q.worstPrice * 1000)));
    }
  }
});

test("quoteOrder guards: not tradable, stake below $1, less than one share", () => {
  assert.deepEqual(quoteOrder({ market: market(0.5, { closed: true }), side: "yes", stake: 10 }), { ok: false, reason: "Closed" });
  assert.deepEqual(quoteOrder({ market: market(0.99), side: "no", stake: 10 }), { ok: false, reason: "Too lopsided to trade" });
  const low = quoteOrder({ market: market(0.5), side: "yes", stake: 0.5 });
  assert.equal(low.ok, false);
  assert.match(low.reason, /\$1/);
  assert.equal(quoteOrder({ market: market(0.5), side: "yes", stake: Number.NaN }).ok, false);
  const tiny = quoteOrder({ market: market(0.98), side: "yes", stake: 1, qTick: 5 });
  assert.equal(tiny.ok, false);
  assert.match(tiny.reason, /one share/);
  assert.equal(quoteOrder({ market: market(0.98), side: "yes", stake: 1 }).shares, 1);
});

test("defaultMarketIndex picks the highest-volume tradable market", () => {
  const rows = [market(0.0005, { volume: 9e9 }), market(0.4, { volume: 10 }), market(0.6, { volume: 50 }), market(0.5, { volume: 99, closed: true })];
  assert.equal(defaultMarketIndex(rows), 2);
  assert.equal(defaultMarketIndex([market(0.001)]), -1);
});

test("formatOdds and formatAgo", () => {
  assert.equal(formatOdds(0.42), "42%");
  assert.equal(formatOdds(0.004), "<1%");
  assert.equal(formatOdds(0.996), ">99%");
  const now = Date.UTC(2026, 11, 4, 12, 0, 0);
  assert.equal(formatAgo(new Date(now - 30_000).toISOString(), now), "just now");
  assert.equal(formatAgo(new Date(now - 5 * 60_000).toISOString(), now), "5m ago");
  assert.equal(formatAgo(new Date(now - 3 * 3_600_000).toISOString(), now), "3h ago");
  assert.equal(formatAgo(new Date(now - 2 * 86_400_000).toISOString(), now), "2d ago");
  assert.equal(formatAgo("not a date", now), "");
});

test("toChainDecimalString scales with BigInt and rejects bad input", () => {
  assert.equal(toChainDecimalString(0.42, 6), "420000");
  assert.equal(toChainDecimalString(0.09, 6), "90000");
  assert.equal(toChainDecimalString(9.99, 6), "9990000");
  assert.equal(toChainDecimalString(0, 6), "0");
  assert.equal(toChainDecimalString(1, 18), "1000000000000000000");
  assert.throws(() => toChainDecimalString(-1, 6));
  assert.throws(() => toChainDecimalString(Number.NaN, 6));
});

const ACCOUNT = {
  marketId: `0x${"ab".repeat(32)}`,
  subaccountId: `0x${"cd".repeat(32)}`,
  injectiveAddress: "inj1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
};
const E18 = "0".repeat(18);

test("v1beta1 BO market order: YES = BUY, chain strings scaled ×1e18 by fromJSON", () => {
  assert.equal(BO_MSG_VERSION, "v1beta1");
  const quote = quoteOrder({ market: market(0.4), side: "yes", stake: 10 });
  const params = toBinaryOptionsOrderParams({ ...ACCOUNT, quote, scaleDecimals: 6 });
  assert.deepEqual(
    { price: params.price, margin: params.margin, quantity: params.quantity, orderType: params.orderType },
    { price: "420000", margin: "9660000", quantity: "23", orderType: 1 },
  );
  const data = MsgCreateBinaryOptionsMarketOrder.fromJSON(params).toData();
  assert.ok(data["@type"].includes("v1beta1"), data["@type"]);
  assert.equal(data["@type"], "/injective.exchange.v1beta1.MsgCreateBinaryOptionsMarketOrder");
  assert.equal(data.sender, ACCOUNT.injectiveAddress);
  assert.equal(data.order.marketId, ACCOUNT.marketId);
  assert.equal(data.order.orderType, 1);
  assert.equal(data.order.orderInfo.subaccountId, ACCOUNT.subaccountId);
  assert.equal(data.order.orderInfo.feeRecipient, ACCOUNT.injectiveAddress);
  assert.equal(data.order.orderInfo.price, `420000${E18}`);
  assert.equal(data.order.orderInfo.quantity, `23${E18}`);
  assert.equal(data.order.margin, `9660000${E18}`);
});

test("v1beta1 BO market order: NO = SELL with margin (1 − worst) × shares", () => {
  const quote = quoteOrder({ market: market(0.4), side: "no", stake: 10 });
  const params = toBinaryOptionsOrderParams({ ...ACCOUNT, quote, scaleDecimals: 6 });
  const data = MsgCreateBinaryOptionsMarketOrder.fromJSON(params).toData();
  assert.ok(data["@type"].includes("v1beta1"));
  assert.equal(data.order.orderType, 2);
  assert.equal(data.order.orderInfo.subaccountId, ACCOUNT.subaccountId);
  assert.equal(data.order.orderInfo.price, `380000${E18}`);
  assert.equal(data.order.orderInfo.quantity, `16${E18}`);
  assert.equal(data.order.margin, `9920000${E18}`);
});

test("binaryOptionsScaleDecimals uses oracleScaleFactor, then quote decimals, then 6", () => {
  assert.equal(binaryOptionsScaleDecimals({ oracleScaleFactor: 6, quoteDecimals: 18 }), 6);
  assert.equal(binaryOptionsScaleDecimals({ oracleScaleFactor: 0, quoteDecimals: 6 }), 0);
  assert.equal(binaryOptionsScaleDecimals({ oracleScaleFactor: "8", quoteDecimals: 6 }), 8);
  assert.equal(binaryOptionsScaleDecimals({ oracleScaleFactor: undefined, quoteDecimals: 18 }), 18);
  assert.equal(binaryOptionsScaleDecimals({ oracleScaleFactor: 1.5, quoteDecimals: 6 }), 6);
  assert.equal(binaryOptionsScaleDecimals({}), 6);
  const quote = quoteOrder({ market: market(0.4), side: "yes", stake: 10 });
  const scaleDecimals = binaryOptionsScaleDecimals({ oracleScaleFactor: 8, quoteDecimals: 6 });
  const params = toBinaryOptionsOrderParams({ ...ACCOUNT, quote, scaleDecimals });
  assert.equal(params.price, "42000000", "price scaled by 10^oracleScaleFactor");
});

test("limit and cancel params", () => {
  assert.equal(orderTypeFor("yes"), 1);
  assert.equal(orderTypeFor("no"), 2);
  const yes = toBinaryOptionsLimitOrderParams({ ...ACCOUNT, side: "yes", price: 0.35, shares: 20, scaleDecimals: 6 });
  assert.deepEqual([yes.price, yes.margin, yes.quantity, yes.orderType], ["350000", "7000000", "20", 1]);
  const no = toBinaryOptionsLimitOrderParams({ ...ACCOUNT, side: "no", price: 0.35, shares: 20, scaleDecimals: 6 });
  assert.deepEqual([no.price, no.margin, no.orderType], ["350000", "13000000", 2]);
  assert.throws(() => toBinaryOptionsLimitOrderParams({ ...ACCOUNT, side: "yes", price: 1, shares: 1, scaleDecimals: 6 }));
  assert.deepEqual(toCancelBinaryOptionsOrderParams({ ...ACCOUNT, orderHash: "0xhash" }), { ...ACCOUNT, orderHash: "0xhash" });
  assert.throws(() => toCancelBinaryOptionsOrderParams(ACCOUNT));
});

test("strip-types rule (A1): boParams/predictionMath have only `import type` lines", async () => {
  for (const rel of ["features/prediction/lib/boParams.ts", "features/prediction/lib/predictionMath.ts"]) {
    const runtimeImports = (await read(rel))
      .split("\n")
      .filter((line) => /^\s*import\b/.test(line) && !/^\s*import type\b/.test(line));
    assert.deepEqual(runtimeImports, [], rel);
  }
});

const BROADCAST_RE = /injective-binary-options-broadcast|broadcastBinaryOptionsMsgs|MsgBroadcaster|wallet-core\/broadcaster/;

test("import scan (A2): simulated path has no binary-options broadcast code", async () => {
  for (const rel of ["features/prediction/lib/simulatedAdapter.ts", "lib/injective-binary-options.ts"]) {
    const src = await read(rel);
    assert.doesNotMatch(src, BROADCAST_RE, rel);
    assert.doesNotMatch(src, /liveAdapter/, rel);
  }
  const exec = await read("features/prediction/lib/executePrediction.ts");
  assert.doesNotMatch(exec, BROADCAST_RE);
  const liveRefs = exec.match(/[^\n]*liveAdapter[^\n]*/g) || [];
  assert.equal(liveRefs.length, 1, "exactly one liveAdapter reference");
  assert.match(liveRefs[0], /\bimport\(\s*["']\.\/liveAdapter["']\s*\)/, "dynamic import only");
});

async function sourceFiles(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", ".next", "dist", ".omc", ".wrangler", ".claude", ".hallmark"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await sourceFiles(full, out);
    else if (/\.(?:[cm]?[jt]sx?)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test("import scan (A2): only liveAdapter.ts imports the broadcast module, and only via import()", async () => {
  const staticRe = /(?:\bfrom\s*|\bimport\s+)["'][^"']*injective-binary-options-broadcast["']/;
  const dynamicRe = /\bimport\(\s*["'][^"']*injective-binary-options-broadcast["']\s*\)/;
  const importers = [];
  for (const file of await sourceFiles(ROOT)) {
    const src = await readFile(file, "utf8");
    const rel = path.relative(ROOT, file);
    assert.doesNotMatch(src, staticRe, `${rel} imports the broadcast module statically`);
    if (dynamicRe.test(src)) importers.push(rel);
  }
  assert.deepEqual(importers, [path.join("features", "prediction", "lib", "liveAdapter.ts")]);
});

test("simulated UI copy never says 'submitted' (arena/card/list)", async (t) => {
  const files = [
    "features/prediction/PredictionArena.tsx",
    "features/prediction/components/EventCard.tsx",
    "features/prediction/components/PositionsList.tsx",
  ].filter((rel) => existsSync(path.join(ROOT, rel)));
  if (files.length < 3) t.diagnostic(`UI files present: ${files.length}/3 (rest not written yet)`);
  for (const rel of files) assert.doesNotMatch(await read(rel), /submitted/i, rel);
});
