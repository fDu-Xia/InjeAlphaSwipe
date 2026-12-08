"use client";

/**
 * Sign-only order execution for demos: every trade opens a real Phantom signature
 * request, and nothing is ever broadcast. No funds move.
 *
 * Every arena signs one standard EIP-712 "Order" (eth_signTypedData_v4). Injective's
 * own EIP-712 tx format declares the domain's `verifyingContract` and `salt` as
 * `string`; Phantom validates the domain strictly and rejects that request as
 * "Missing or invalid parameters" before showing any popup (the SDK then reports it
 * as a MetaMask error). So the Injective order details travel inside the Order
 * instead: Perp includes the Mainnet market id, price and quantity it would trade.
 */

import { buildDerivativeMarketOrder, type OrderSide, type PhantomWalletConnection } from "@/lib/injective-client";
import {
  assertBinaryOptionsSigner,
  getBinaryOptionsWalletStrategy,
  isUserRejectionError,
  loadBinaryOptionsModules,
  normalizeBinaryOptionsError,
} from "@/lib/injective-binary-options";

export { isUserRejectionError };

export type OrderTicket = {
  action: string;
  market: string;
  side: string;
  amountUsd: number;
  price: number;
  /** Venue specifics, e.g. the Injective market id and quantity. */
  details?: string;
};

/** The typed data Phantom is asked to sign; standard EIP-712 domain only. */
export function buildOrderTypedData(ticket: OrderTicket, account: string, chainId: number, nowMs = Date.now()) {
  return {
    types: {
      EIP712Domain: [
        { name: "name", type: "string" },
        { name: "version", type: "string" },
        { name: "chainId", type: "uint256" },
      ],
      Order: [
        { name: "action", type: "string" },
        { name: "market", type: "string" },
        { name: "side", type: "string" },
        { name: "amountUsd", type: "string" },
        { name: "price", type: "string" },
        { name: "details", type: "string" },
        { name: "account", type: "string" },
        { name: "note", type: "string" },
        { name: "timestamp", type: "uint256" },
      ],
    },
    primaryType: "Order",
    domain: { name: "AlphaSwipe", version: "1", chainId },
    message: {
      action: ticket.action,
      market: ticket.market,
      side: ticket.side,
      amountUsd: ticket.amountUsd.toFixed(2),
      price: String(ticket.price),
      details: ticket.details ?? "",
      account,
      note: "Demo order. Signature only, never broadcast. No funds move.",
      timestamp: String(Math.floor(nowMs / 1000)),
    },
  };
}

/** Signs an order with eth_signTypedData_v4. Returns the signature only. */
export async function signOrderTicket(connection: PhantomWalletConnection, ticket: OrderTicket): Promise<string> {
  const modules = await loadBinaryOptionsModules();
  // Same Phantom account as connected, and Phantom on Ethereum Mainnet (chain 1).
  const signer = await assertBinaryOptionsSigner(modules, connection.injectiveAddress);
  const typedData = buildOrderTypedData(ticket, signer.injectiveAddress, Number(modules.EvmChainId.Mainnet));
  const strategy = await getBinaryOptionsWalletStrategy(modules);
  try {
    return String(await strategy.signEip712TypedData(JSON.stringify(typedData), signer.ethereumAddress));
  } catch (error) {
    if (isUserRejectionError(error)) throw error;
    throw new Error(normalizeBinaryOptionsError(error));
  }
}

export type SignedPerpOrder = {
  signature: string;
  /** The notional in the signed order (the market's tick/minimum can adjust the swipe size). */
  notional: number;
  /** True when the order was priced from a live Injective Mainnet market. */
  injectiveMarket: boolean;
  ticker: string;
};

export async function signPerpOrder(input: {
  connection: PhantomWalletConnection;
  marketQuery: string;
  marketLabel: string;
  side: OrderSide;
  notional: number;
  maxNotional: number;
  leverage: number;
  /** Used when no Mainnet market can be priced. */
  displayPrice: number;
}): Promise<SignedPerpOrder> {
  let order: Awaited<ReturnType<typeof buildDerivativeMarketOrder>> | null = null;
  try {
    order = await buildDerivativeMarketOrder({
      injectiveAddress: input.connection.injectiveAddress,
      marketQuery: input.marketQuery,
      side: input.side,
      notional: input.notional,
      maxNotional: input.maxNotional,
      leverage: input.leverage,
    });
  } catch (error) {
    // The user's own per-trade cap is a real refusal, not a market-data gap.
    if (error instanceof Error && /per-trade cap/.test(error.message)) throw error;
    console.warn("Perp order could not be priced from Mainnet data; signing at the demo price.", error);
    order = null;
  }

  const notional = order ? order.notional : input.notional;
  const signature = await signOrderTicket(input.connection, {
    action: `Open ${input.leverage}x perp`,
    market: order ? order.ticker : input.marketLabel,
    side: input.side === "long" ? "Long" : "Short",
    amountUsd: notional,
    price: order ? order.price : input.displayPrice,
    details: order
      ? `Injective Mainnet market ${order.marketId}, quantity ${order.quantity}, margin $${(notional / input.leverage).toFixed(2)}`
      : `Injective perp, margin $${(notional / input.leverage).toFixed(2)}`,
  });
  return { signature, notional, injectiveMarket: Boolean(order), ticker: order ? order.ticker : input.marketLabel };
}
