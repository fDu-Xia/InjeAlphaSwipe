/**
 * Pure, framework-free math for the 3D arena carousel.
 *
 * Kept free of imports and non-erasable TypeScript syntax so it can be unit
 * tested with `node --experimental-strip-types` (see tests/home-carousel.test.mjs).
 */

export const MODE_COUNT = 3;

export const GESTURE = {
  /** Horizontal travel (CSS px ≈ dp) before the carousel claims the gesture. */
  activationPx: 12,
  /** Horizontal must dominate vertical by this factor to activate. */
  horizontalDominance: 1.2,
  /** Distance threshold as a ratio of the card spacing (≈ card width). */
  distanceRatio: 0.22,
  /** Fling threshold in px/s. */
  flingVelocity: 650,
  /** Minimum same-direction travel for a fling to count. */
  flingMinPx: 18,
  /** Max logical travel from the gesture's base before rubber-banding. */
  maxTravel: 1,
  /** Velocity sample window. */
  velocityWindowMs: 100,
} as const;

/**
 * Finger travel (as a ratio of card width) that moves the carousel one logical
 * step. Near the centre a card moves ~0.66 × width per step, so this keeps the
 * dragged card under the finger instead of lagging behind it.
 */
export const DRAG_SPACING_RATIO = 0.66;

export const SETTLE = {
  durationMs: 320,
  reducedDurationMs: 160,
  /** easeOutBack strength — small value keeps the overshoot subtle (~3%). */
  overshoot: 0.9,
} as const;

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function modeIndexOf(logicalIndex: number): number {
  return mod(logicalIndex, MODE_COUNT);
}

export type Axis = "pending" | "horizontal" | "vertical";

/** Decide which axis a not-yet-activated pointer gesture belongs to. */
export function resolveAxis(dx: number, dy: number): Axis {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax > GESTURE.activationPx && ax > ay * GESTURE.horizontalDominance) {
    return "horizontal";
  }
  if (ay > GESTURE.activationPx && ay >= ax) return "vertical";
  return "pending";
}

/**
 * Decide where a released drag should settle. A gesture moves at most one card.
 * Dragging left (dx < 0) advances to the next mode.
 */
export function getTargetPosition(
  base: number,
  dx: number,
  vx: number,
  spacing: number,
): number {
  if (!Number.isFinite(dx) || !Number.isFinite(vx) || spacing <= 0) return base;
  const byDistance = Math.abs(dx) >= spacing * GESTURE.distanceRatio;
  const byVelocity =
    Math.abs(vx) >= GESTURE.flingVelocity &&
    Math.abs(dx) >= GESTURE.flingMinPx &&
    Math.sign(dx) === Math.sign(vx);
  if (!byDistance && !byVelocity) return base;
  return base + (dx < 0 ? 1 : -1);
}

/** Convert finger travel into a carousel position, rubber-banding past one card. */
export function dragPosition(
  startPosition: number,
  base: number,
  dx: number,
  spacing: number,
): number {
  if (spacing <= 0) return startPosition;
  const raw = startPosition - dx / spacing;
  const delta = raw - base;
  const abs = Math.abs(delta);
  if (abs <= GESTURE.maxTravel) return raw;
  const damped = GESTURE.maxTravel + Math.min(0.3, (abs - GESTURE.maxTravel) * 0.25);
  return base + Math.sign(delta) * damped;
}

/** Release velocity in px/s from recent samples (oldest first). */
export function velocityFromSamples(
  samples: ReadonlyArray<{ t: number; x: number }>,
): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  let first = samples[0];
  for (const s of samples) {
    if (last.t - s.t <= GESTURE.velocityWindowMs) {
      first = s;
      break;
    }
  }
  const dt = last.t - first.t;
  if (dt <= 0) return 0;
  return ((last.x - first.x) / dt) * 1000;
}

/** Nearest logical index that shows `modeIndex`, relative to `from`. */
export function nearestLogicalFor(from: number, modeIndex: number): number {
  let d = mod(modeIndex - modeIndexOf(from), MODE_COUNT);
  if (d > MODE_COUNT / 2) d -= MODE_COUNT;
  return from + d;
}

function interpolate(value: number, stops: readonly number[], outputs: readonly number[]): number {
  if (value <= stops[0]) return outputs[0];
  for (let i = 1; i < stops.length; i++) {
    if (value <= stops[i]) {
      const t = (value - stops[i - 1]) / (stops[i] - stops[i - 1]);
      return outputs[i - 1] + (outputs[i] - outputs[i - 1]) * t;
    }
  }
  return outputs[outputs.length - 1];
}

const SHAPE_STOPS = [0, 0.5, 1, 2] as const;
const SCALE = [1, 0.92, 0.83, 0.73] as const;
const ROTATE = [0, 14, 26, 35] as const;
const TRANSLATE_Y = [0, 6, 12, 20] as const;
const TRANSLATE_X_RATIO = [0, 0.33, 0.62, 0.98] as const;
// Opacity reaches 0 by 1.5 (not 2) so that, with only three modes, the card
// leaving one side and its copy entering the other never show at the same time.
const OPACITY_STOPS = [0, 0.5, 1, 1.5] as const;
const OPACITY = [1, 0.88, 0.65, 0] as const;

export interface CardTransform {
  /** Horizontal offset as a multiple of the card's own width. */
  xRatio: number;
  y: number;
  scale: number;
  rotateY: number;
  opacity: number;
  zIndex: number;
  interactive: boolean;
  /**
   * How the visual `opacity` is actually painted: the card stays solid up to
   * one step out (so overlapping cards never show through each other) and a
   * paper-coloured dim layer inside it supplies the fade; past one step the
   * card itself fades out.
   */
  surfaceOpacity: number;
  dim: number;
}

export function getCardTransform(offset: number, reducedMotion = false): CardTransform {
  const abs = Math.abs(offset);
  const sign = offset === 0 ? 0 : Math.sign(offset);
  const rotate = reducedMotion ? 0 : interpolate(abs, SHAPE_STOPS, ROTATE);
  return {
    xRatio: sign * interpolate(abs, SHAPE_STOPS, TRANSLATE_X_RATIO),
    y: interpolate(abs, SHAPE_STOPS, TRANSLATE_Y),
    scale: interpolate(abs, SHAPE_STOPS, SCALE),
    // Left cards (offset < 0) turn their face inward with a positive rotation.
    rotateY: sign === 0 ? 0 : -sign * rotate,
    opacity: interpolate(abs, OPACITY_STOPS, OPACITY),
    zIndex: Math.max(1, Math.round(300 - abs * 100)),
    interactive: abs < 1.25,
    surfaceOpacity: abs <= 1 ? 1 : interpolate(abs, OPACITY_STOPS, OPACITY) / OPACITY[2],
    dim: 1 - interpolate(Math.min(abs, 1), OPACITY_STOPS, OPACITY),
  };
}

/** Percent translate is relative to the card's own width, so no measuring is needed. */
export function cardTransformCss(t: CardTransform): string {
  return (
    `translate3d(${(t.xRatio * 100 - 50).toFixed(3)}%, calc(-50% + ${t.y.toFixed(2)}px), 0) ` +
    `rotateY(${t.rotateY.toFixed(2)}deg) scale(${t.scale.toFixed(4)})`
  );
}

export function easeOutBack(t: number, overshoot: number = SETTLE.overshoot): number {
  const c3 = overshoot + 1;
  const p = t - 1;
  return 1 + c3 * p * p * p + overshoot * p * p;
}

export function easeOutCubic(t: number): number {
  const p = 1 - t;
  return 1 - p * p * p;
}
