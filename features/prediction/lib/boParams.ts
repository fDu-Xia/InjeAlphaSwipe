/**
 * Pure builders for Injective Binary Options message params. Import-free (only
 * `import type`) so `node --experimental-strip-types` can unit-test them directly.
 *
 * Pinned to the v1beta1 messages (`MsgCreateBinaryOptionsMarketOrder`, not `...V2`):
 * v1beta1 `fromJSON` takes chain-scaled integer strings (price/margin in quote base
 * units) and applies the ×1e18 decimal scaling itself, exactly like Perp's
 * `MsgCreateDerivativeMarketOrder`. The V2 messages take human-readable units instead;
 * mixing the two would misprice orders by orders of magnitude.
 */

import type { Quote, Side } from "../types";

export const BO_MSG_VERSION = "v1beta1";

/** Chain order types shared with derivatives: 1 = BUY (YES), 2 = SELL (NO). */
export function orderTypeFor(side: Side): 1 | 2 {
  return side === "yes" ? 1 : 2;
}

/**
 * Decimals for chain-scaled BO prices/margins. Injective binary-options markets scale
 * prices by 10^oracleScaleFactor (not the quote token decimals, unlike derivatives),
 * so use it when it is a valid integer; fall back to quote decimals, then 6.
 */
export function binaryOptionsScaleDecimals(market: {
  oracleScaleFactor?: number | string | null;
  quoteDecimals?: number | string | null;
}): number {
  for (const candidate of [market.oracleScaleFactor, market.quoteDecimals]) {
    if (candidate === null || candidate === undefined || candidate === "") continue;
    const n = Number(candidate);
    if (Number.isInteger(n) && n >= 0 && n <= 30) return n;
  }
  return 6;
}

/**
 * `value × 10^decimals` as an integer string, built with BigInt (rounded half-up at the
 * last digit by `toFixed`). Throws on a negative or non-finite value.
 */
export function toChainDecimalString(value: number, decimals: number): string {
  if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid chain amount: ${value}`);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 30) {
    throw new Error(`Invalid decimals: ${decimals}`);
  }
  const fixed = value.toFixed(decimals);
  return BigInt(fixed.replace(".", "")).toString();
}

/** Human quantity as a plain decimal string (no exponent, no trailing zeros). */
function toQuantityString(shares: number): string {
  if (!Number.isFinite(shares) || shares <= 0) throw new Error(`Invalid quantity: ${shares}`);
  if (Number.isInteger(shares)) return BigInt(shares).toString();
  return shares.toFixed(9).replace(/0+$/, "").replace(/\.$/, "");
}

type AccountParams = {
  marketId: string;
  subaccountId: string;
  injectiveAddress: string;
  feeRecipient?: string;
  cid?: string;
};

/** Plain object shaped like `MsgCreateBinaryOptionsMarketOrder.Params`. */
export type BinaryOptionsOrderParams = {
  marketId: string;
  subaccountId: string;
  injectiveAddress: string;
  orderType: 1 | 2;
  triggerPrice: string;
  feeRecipient: string;
  price: string;
  margin: string;
  quantity: string;
  cid?: string;
};

export type BinaryOptionsCancelParams = {
  marketId: string;
  subaccountId: string;
  injectiveAddress: string;
  orderHash?: string;
  cid?: string;
};

function orderParams(
  account: AccountParams,
  side: Side,
  price: number,
  margin: number,
  shares: number,
  scaleDecimals: number,
): BinaryOptionsOrderParams {
  const params: BinaryOptionsOrderParams = {
    marketId: account.marketId,
    subaccountId: account.subaccountId,
    injectiveAddress: account.injectiveAddress,
    orderType: orderTypeFor(side),
    triggerPrice: "0",
    feeRecipient: account.feeRecipient || account.injectiveAddress,
    price: toChainDecimalString(price, scaleDecimals),
    margin: toChainDecimalString(margin, scaleDecimals),
    quantity: toQuantityString(shares),
  };
  if (account.cid) params.cid = account.cid;
  return params;
}

/**
 * Market order at the quote's worst price. `scaleDecimals` is the quote token decimals
 * (simulated 6; live reads the market).
 */
export function toBinaryOptionsOrderParams(
  input: AccountParams & {
    quote: Pick<Quote, "side" | "worstPrice" | "margin" | "shares">;
    scaleDecimals: number;
  },
): BinaryOptionsOrderParams {
  const { quote, scaleDecimals, ...account } = input;
  return orderParams(account, quote.side, quote.worstPrice, quote.margin, quote.shares, scaleDecimals);
}

/** Limit order at `price` (YES price, 0..1). Margin: YES price × shares, NO (1 − price) × shares. */
export function toBinaryOptionsLimitOrderParams(
  input: AccountParams & {
    side: Side;
    price: number;
    shares: number;
    scaleDecimals: number;
  },
): BinaryOptionsOrderParams {
  const { side, price, shares, scaleDecimals, ...account } = input;
  if (!Number.isFinite(price) || price <= 0 || price >= 1) throw new Error(`Invalid limit price: ${price}`);
  const perShare = side === "yes" ? price : 1 - price;
  const margin = Math.round(perShare * shares * 1e9) / 1e9;
  return orderParams(account, side, price, margin, shares, scaleDecimals);
}

export function toCancelBinaryOptionsOrderParams(input: BinaryOptionsCancelParams): BinaryOptionsCancelParams {
  if (!input.orderHash && !input.cid) throw new Error("Cancel needs an orderHash or cid.");
  const params: BinaryOptionsCancelParams = {
    marketId: input.marketId,
    subaccountId: input.subaccountId,
    injectiveAddress: input.injectiveAddress,
  };
  if (input.orderHash) params.orderHash = input.orderHash;
  if (input.cid) params.cid = input.cid;
  return params;
}
