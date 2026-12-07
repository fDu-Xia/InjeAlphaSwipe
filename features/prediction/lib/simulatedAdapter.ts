"use client";

/**
 * Simulated execution: Phantom signs a real v1beta1 MsgCreateBinaryOptionsMarketOrder,
 * the signed order is never sent anywhere, and the fill is simulated locally at the
 * displayed price (shares come from the slippage-padded worst price, so the signed
 * margin always covers the fill).
 */

import {
  buildBinaryOptionsMarketOrderMsg,
  signBinaryOptionsOrder,
} from "@/lib/injective-binary-options";
import { quoteOrder } from "./predictionMath";
import type { PredictionExecutionResult, PredictionOrderInput } from "./executePrediction";

/** Polymarket's tick, whole shares, 6-decimal (USDT-like) quote. */
export const SIM_MARKET = { tick: 0.001, qTick: 1, scaleDecimals: 6 } as const;

function newPositionId() {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return cryptoApi?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function executeSimulated(input: PredictionOrderInput): Promise<PredictionExecutionResult> {
  const quote = quoteOrder({
    market: input.market,
    side: input.side,
    stake: input.stake,
    tick: SIM_MARKET.tick,
    qTick: SIM_MARKET.qTick,
  });
  if (!quote.ok) return { status: "invalid", reason: quote.reason };

  // The Polymarket conditionId stands in for a market id. It is not an Injective market.
  const simulatedMarketId = input.market.conditionId;
  const msg = await buildBinaryOptionsMarketOrderMsg({
    marketId: simulatedMarketId,
    injectiveAddress: input.connection.injectiveAddress,
    quote,
    scaleDecimals: SIM_MARKET.scaleDecimals,
  });
  const signed = await signBinaryOptionsOrder({ connection: input.connection, msgs: msg });

  const avgPrice = quote.displayPrice;
  return {
    status: "simulated",
    quote,
    position: {
      id: newPositionId(),
      mode: "simulated",
      signature: signed.signature,
      accountNumberUsed: signed.accountNumberUsed,
      sequenceUsed: signed.sequenceUsed,
      simulatedMarketId,
      eventId: input.event.id,
      eventTitle: input.event.title,
      marketLabel: input.market.label,
      side: input.side,
      shares: quote.shares,
      avgPrice,
      cost: Math.round(quote.shares * avgPrice * 1e6) / 1e6,
      payout: quote.payout,
      at: new Date().toISOString(),
    },
  };
}
