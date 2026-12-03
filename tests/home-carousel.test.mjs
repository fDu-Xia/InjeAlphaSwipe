// Run with: node --experimental-strip-types --test tests/home-carousel.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import {
  GESTURE,
  dragPosition,
  easeOutBack,
  getCardTransform,
  getTargetPosition,
  mod,
  modeIndexOf,
  nearestLogicalFor,
  resolveAxis,
  velocityFromSamples,
} from "../features/home/lib/carouselMath.ts";
import {
  directionOf,
  formatAmount,
  formatSignedPercent,
  formatSignedUsd,
  formatUsd,
} from "../features/home/lib/money.ts";

const MODES = ["perp", "prediction", "meme"];
const W = 280; // typical card width in CSS px

test("logical indices wrap Perp → Prediction → Meme → Perp in both directions", () => {
  assert.equal(mod(-1, 3), 2);
  assert.equal(mod(-4, 3), 2);
  assert.equal(mod(3, 3), 0);
  // H02 / H03
  assert.equal(MODES[modeIndexOf(0 + 1)], "prediction");
  assert.equal(MODES[modeIndexOf(0 - 1)], "meme");
  // H04: 30 consecutive left swipes stay in order and end where they should
  let pos = 0;
  const seen = [];
  for (let i = 0; i < 30; i++) {
    pos = getTargetPosition(pos, -W, -1200, W);
    seen.push(MODES[modeIndexOf(pos)]);
  }
  assert.equal(pos, 30);
  assert.deepEqual(seen.slice(0, 4), ["prediction", "meme", "perp", "prediction"]);
  assert.equal(seen.at(-1), MODES[modeIndexOf(30)]);
});

test("distance threshold is 22% of card width", () => {
  const threshold = W * GESTURE.distanceRatio; // 61.6
  assert.equal(getTargetPosition(0, -(threshold - 1), 0, W), 0, "H05: short slow drag snaps back");
  assert.equal(getTargetPosition(0, -threshold, 0, W), 1);
  assert.equal(getTargetPosition(0, threshold, 0, W), -1);
});

test("fling switches one card only when velocity and same-direction travel both qualify", () => {
  assert.equal(getTargetPosition(0, -20, -700, W), 1, "H06");
  assert.equal(getTargetPosition(0, -17, -2000, W), 0, "below min travel");
  assert.equal(getTargetPosition(0, -30, -600, W), 0, "below fling velocity");
  assert.equal(getTargetPosition(0, -30, 900, W), 0, "velocity opposes displacement");
  // Distance wins over an opposing fling.
  assert.equal(getTargetPosition(0, -100, 900, W), 1);
  // A huge drag still moves exactly one card.
  assert.equal(getTargetPosition(5, -10 * W, -5000, W), 6);
});

test("invalid inputs never move the carousel", () => {
  assert.equal(getTargetPosition(2, Number.NaN, 0, W), 2);
  assert.equal(getTargetPosition(2, -200, Number.POSITIVE_INFINITY, W), 2);
  assert.equal(getTargetPosition(2, -200, 0, 0), 2);
});

test("axis resolution yields to vertical scroll and needs a clear horizontal lead", () => {
  assert.equal(resolveAxis(5, 3), "pending");
  assert.equal(resolveAxis(13, 2), "horizontal");
  assert.equal(resolveAxis(13, 12), "pending", "not clearly horizontal yet");
  assert.equal(resolveAxis(4, 13), "vertical");
  assert.equal(resolveAxis(-20, 3), "horizontal");
});

test("drag position follows the finger and rubber-bands past one card", () => {
  const spacing = 200;
  assert.equal(dragPosition(0, 0, -100, spacing), 0.5);
  assert.equal(dragPosition(0, 0, 100, spacing), -0.5);
  const far = dragPosition(0, 0, -1000, spacing);
  assert.ok(far > 1 && far <= 1.3, `rubber band capped, got ${far}`);
});

test("velocity uses the most recent ~100 ms of samples", () => {
  const samples = [
    { t: 0, x: 0 },
    { t: 200, x: 10 },
    { t: 250, x: 40 },
    { t: 300, x: 90 },
  ];
  assert.equal(Math.round(velocityFromSamples(samples)), 800); // (90 - 10) px over 100 ms
  assert.equal(velocityFromSamples([{ t: 0, x: 0 }]), 0);
});

test("pagination picks the nearest logical copy of a mode", () => {
  assert.equal(nearestLogicalFor(0, 2), -1);
  assert.equal(nearestLogicalFor(0, 1), 1);
  assert.equal(nearestLogicalFor(7, modeIndexOf(7)), 7);
  assert.equal(modeIndexOf(nearestLogicalFor(-5, 0)), 0);
});

test("card transforms match the spec at rest positions", () => {
  const centre = getCardTransform(0);
  assert.deepEqual(
    { x: centre.xRatio, s: centre.scale, r: centre.rotateY, o: centre.opacity, y: centre.y },
    { x: 0, s: 1, r: 0, o: 1, y: 0 },
  );
  const left = getCardTransform(-1);
  assert.ok(Math.abs(left.xRatio + 0.62) < 1e-9);
  assert.equal(left.scale, 0.83);
  assert.equal(left.rotateY, 26);
  assert.equal(left.opacity, 0.65);
  assert.equal(left.y, 12);
  const right = getCardTransform(1);
  assert.equal(right.rotateY, -26);
  assert.ok(centre.zIndex > left.zIndex);
  // Hidden copies are invisible and non-interactive → no visible duplicate cards.
  const hidden = getCardTransform(2);
  assert.equal(hidden.opacity, 0);
  assert.equal(hidden.interactive, false);
  assert.equal(getCardTransform(1.5).opacity, 0);
  // Cards within one step are painted solid; the fade is an inner dim layer.
  assert.equal(centre.surfaceOpacity, 1);
  assert.equal(centre.dim, 0);
  assert.equal(left.surfaceOpacity, 1);
  assert.ok(Math.abs(left.dim - 0.35) < 1e-9);
  assert.equal(getCardTransform(0.5).surfaceOpacity, 1, "no see-through mid-drag");
  assert.equal(getCardTransform(1.5).surfaceOpacity, 0);
  // Reduced motion removes 3D rotation.
  assert.equal(getCardTransform(-1, true).rotateY, 0);
});

test("settle easing ends exactly at the target with a slight overshoot", () => {
  assert.ok(Math.abs(easeOutBack(0)) < 1e-12);
  assert.equal(easeOutBack(1), 1);
  let peak = 0;
  for (let t = 0; t <= 1; t += 0.01) peak = Math.max(peak, easeOutBack(t));
  assert.ok(peak > 1 && peak < 1.06, `overshoot ${peak}`);
});

test("money formatting uses decimal strings and never fakes zero", () => {
  assert.equal(formatUsd("2486.8"), "$2,486.80");
  assert.equal(formatAmount("2486.8"), "2,486.80");
  assert.equal(formatAmount("-12"), "−12.00");
  assert.equal(formatAmount(null), "—");
  assert.equal(formatUsd("1234567.005"), "$1,234,567.01");
  assert.equal(formatUsd(null), "—");
  assert.equal(formatUsd("not-a-number"), "—");
  assert.equal(formatSignedUsd("126.40"), "+$126.40");
  assert.equal(formatSignedUsd("-12"), "−$12.00");
  assert.equal(formatSignedUsd("-0.001"), "+$0.00");
  assert.equal(formatSignedPercent("5.36"), "+5.36%");
  assert.equal(directionOf("126.40"), "up");
  assert.equal(directionOf("-1"), "down");
  assert.equal(directionOf("0.00"), "flat");
  assert.equal(directionOf(null), "unknown");
});
