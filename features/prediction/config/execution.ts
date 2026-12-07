import type { PredictionMode } from "../types";

/**
 * How a confirmed swipe executes.
 * - "simulated" (default): Phantom signs a real v1beta1 MsgCreateBinaryOptionsMarketOrder,
 *   it is never broadcast, and the fill is simulated locally.
 * - "live": broadcast to Injective mainnet, only for events mapped below.
 * Injective mainnet has no binary-options markets yet (2026-12-04), so keep "simulated".
 */
export const PREDICTION_EXECUTION: PredictionMode = "simulated";

/**
 * Polymarket conditionId (0x + 64 hex) -> Injective binary-options marketId.
 * Empty until mainnet BO markets exist (ADR follow-up F1). In live mode an unmapped
 * market returns `{ status: "unmapped" }` and nothing is signed or broadcast.
 */
export const POLYMARKET_TO_INJECTIVE: Readonly<Record<string, string>> = {};
