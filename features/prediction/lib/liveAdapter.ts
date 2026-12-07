"use client";

/**
 * Live execution: broadcasts a v1beta1 binary-options market order to Injective mainnet.
 * Only for events mapped in POLYMARKET_TO_INJECTIVE; anything else is "unmapped" and
 * nothing is signed or sent. The only importer of the broadcast module, lazily.
 */

import { POLYMARKET_TO_INJECTIVE } from "../config/execution";
import {
  buildBinaryOptionsMarketOrderMsg,
  fetchBinaryOptionsMarket,
} from "@/lib/injective-binary-options";
import { quoteOrder } from "./predictionMath";
import type { PredictionExecutionResult, PredictionOrderInput } from "./executePrediction";

export async function executeLive(input: PredictionOrderInput): Promise<PredictionExecutionResult> {
  const injectiveMarketId = POLYMARKET_TO_INJECTIVE[input.market.conditionId];
  if (!injectiveMarketId) return { status: "unmapped" };

  const market = await fetchBinaryOptionsMarket(injectiveMarketId);
  // Re-quote with the real market ticks (F1: verify quote/oracle scaling on the first market).
  const quote = quoteOrder({
    market: input.market,
    side: input.side,
    stake: input.stake,
    tick: market.minPriceTickSize,
    qTick: market.minQuantityTickSize,
  });
  if (!quote.ok) return { status: "invalid", reason: quote.reason };

  const msg = await buildBinaryOptionsMarketOrderMsg({
    marketId: injectiveMarketId,
    injectiveAddress: input.connection.injectiveAddress,
    quote,
    scaleDecimals: market.scaleDecimals,
  });
  const { broadcastBinaryOptionsMsgs } = await import("@/lib/injective-binary-options-broadcast");
  const { txHash } = await broadcastBinaryOptionsMsgs({
    injectiveAddress: input.connection.injectiveAddress,
    msgs: msg,
  });

  return {
    status: "live",
    txHash,
    quote,
    position: {
      id: txHash,
      mode: "live",
      signature: "",
      accountNumberUsed: "",
      sequenceUsed: "",
      simulatedMarketId: input.market.conditionId,
      eventId: input.event.id,
      eventTitle: input.event.title,
      marketLabel: input.market.label,
      side: input.side,
      shares: quote.shares,
      avgPrice: quote.worstCostPerShare,
      cost: quote.margin,
      payout: quote.payout,
      at: new Date().toISOString(),
      txHash,
    },
  };
}
