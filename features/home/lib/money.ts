/**
 * Decimal-string money formatting without float arithmetic.
 * Import-free so it can be unit tested with `node --experimental-strip-types`.
 */

const DECIMAL_RE = /^([+-])?(\d+)(?:\.(\d+))?$/;

interface ParsedDecimal {
  negative: boolean;
  integer: string;
  fraction: string;
}

/** Round a decimal string half-up to `places` fraction digits. */
export function parseDecimal(value: string, places = 2): ParsedDecimal | null {
  const match = DECIMAL_RE.exec(value.trim());
  if (!match) return null;
  const [, sign, intPart, fracPart = ""] = match;
  const scaled = BigInt(intPart + fracPart.padEnd(places + 1, "0").slice(0, places + 1));
  const rounded = (scaled + BigInt(5)) / BigInt(10);
  const digits = rounded.toString().padStart(places + 1, "0");
  const integer = digits.slice(0, digits.length - places).replace(/^0+(?=\d)/, "");
  const fraction = digits.slice(digits.length - places);
  const isZero = /^0+$/.test(integer + fraction);
  return { negative: sign === "-" && !isZero, integer, fraction };
}

function groupThousands(integer: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "2486.8" → "$2,486.80". Returns "—" for unknown values. */
export function formatUsd(value: string | null | undefined): string {
  if (value == null) return "—";
  const parsed = parseDecimal(value);
  if (!parsed) return "—";
  return `${parsed.negative ? "−" : ""}$${groupThousands(parsed.integer)}.${parsed.fraction}`;
}

/** "2486.8" → "2,486.80": the amount alone, for when the currency is named in the label. */
export function formatAmount(value: string | null | undefined): string {
  if (value == null) return "—";
  const parsed = parseDecimal(value);
  if (!parsed) return "—";
  return `${parsed.negative ? "−" : ""}${groupThousands(parsed.integer)}.${parsed.fraction}`;
}

/** "126.4" → "+$126.40"; "-12" → "−$12.00". */
export function formatSignedUsd(value: string | null | undefined): string {
  if (value == null) return "—";
  const parsed = parseDecimal(value);
  if (!parsed) return "—";
  const sign = parsed.negative ? "−" : "+";
  return `${sign}$${groupThousands(parsed.integer)}.${parsed.fraction}`;
}

/** "5.36" → "+5.36%". */
export function formatSignedPercent(value: string | null | undefined): string {
  if (value == null) return "—";
  const parsed = parseDecimal(value);
  if (!parsed) return "—";
  return `${parsed.negative ? "−" : "+"}${parsed.integer}.${parsed.fraction}%`;
}

export type Direction = "up" | "down" | "flat" | "unknown";

export function directionOf(value: string | null | undefined): Direction {
  if (value == null) return "unknown";
  const parsed = parseDecimal(value);
  if (!parsed) return "unknown";
  if (/^0+$/.test(parsed.integer + parsed.fraction)) return "flat";
  return parsed.negative ? "down" : "up";
}
