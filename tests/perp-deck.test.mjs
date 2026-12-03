// Run with: node --experimental-strip-types --test tests/perp-deck.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import {
  MIN_NOTIONAL,
  SWIPE,
  clampNotional,
  estimateMargin,
  formatNotional,
  formatPnl,
  formatPrice,
  formatQuantity,
  resolveSwipe,
  shortAddress,
  stampStrength,
  swipeNotional,
} from "../features/perp/lib/perpMath.ts";

test("swipe right is LONG, left is SHORT, up is skip (matches the lobby card)", () => {
  assert.equal(resolveSwipe(SWIPE.triggerPx + 1, 0), "long");
  assert.equal(resolveSwipe(-(SWIPE.triggerPx + 1), 0), "short");
  assert.equal(resolveSwipe(0, -(SWIPE.skipPx + 1)), "skip");
});

test("short or ambiguous drags do nothing", () => {
  assert.equal(resolveSwipe(SWIPE.triggerPx, 0), null, "exactly the trigger is not enough");
  assert.equal(resolveSwipe(40, -40), null);
  assert.equal(resolveSwipe(0, 200), null, "pulling down never decides");
  assert.equal(resolveSwipe(100, 120), null, "vertical leads, not far enough up");
  assert.equal(resolveSwipe(Number.NaN, 0), null);
});

test("swipe size scales from $1 at the trigger to the cap at a full swipe", () => {
  assert.equal(swipeNotional(SWIPE.triggerPx, 100), MIN_NOTIONAL);
  assert.equal(swipeNotional(SWIPE.fullSizePx, 100), 100);
  assert.equal(swipeNotional(SWIPE.fullSizePx * 3, 100), 100, "never above the cap");
  assert.equal(swipeNotional(-SWIPE.fullSizePx, 250), 250, "left swipes size the same");
  const mid = swipeNotional((SWIPE.triggerPx + SWIPE.fullSizePx) / 2, 101);
  assert.equal(mid, 51);
  assert.ok(Number.isInteger(swipeNotional(150, 77)), "whole dollars");
  assert.equal(swipeNotional(500, 0), MIN_NOTIONAL, "a bad cap still yields the minimum");
});

test("stamps fade in with travel and stay within 0..1", () => {
  assert.deepEqual(stampStrength(0, 0), { long: 0, short: 0, skip: 0 });
  assert.equal(stampStrength(45, 0).long, 0.5);
  assert.equal(stampStrength(-300, 0).short, 1);
  assert.equal(stampStrength(0, -40).skip, 0.5);
});

test("ticket size is clamped to $1..cap and margin is notional / leverage", () => {
  assert.equal(clampNotional(0, 100), 1);
  assert.equal(clampNotional(250, 100), 100);
  assert.equal(clampNotional(9999, 9999), 500, "hard cap");
  assert.equal(clampNotional(Number.NaN, 100), 1);
  assert.equal(estimateMargin(100, 4), 25);
  assert.equal(estimateMargin(10, 3), 3.33);
  assert.equal(estimateMargin(10, 0), 0);
});

test("formatting never fakes values", () => {
  assert.equal(formatNotional(5), "5");
  assert.equal(formatNotional(5.5), "5.50");
  assert.equal(formatNotional(Number.NaN), "—");
  assert.equal(formatPnl(12.3), "+$12.30");
  assert.equal(formatPnl(-0.004), "−$0.004000");
  assert.equal(formatPrice(0), "—");
  assert.equal(formatPrice(1234.5), "$1,234.50");
  assert.equal(formatQuantity(0.5), "0.5");
  assert.equal(shortAddress("inj1qwertyuiopasdfghjkl"), "inj1qwe…ghjkl");
});
