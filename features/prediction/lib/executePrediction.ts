"use client";

/**
 * Single entry point for a confirmed swipe. Dispatches on PREDICTION_EXECUTION:
 * "simulated" signs only (never broadcast); "live" loads the live module lazily so the
 * broadcast path is never part of the simulated bundle.
 */

import type { PhantomWalletConnection } from "@/lib/injective-client";
import { isUserRejectionError, normalizeBinaryOptionsError } from "@/lib/injective-binary-options";
import { PREDICTION_EXECUTION } from "../config/execution";
import type {
  PredictionEvent,
  PredictionMarket,
  PredictionMode,
  PredictionPosition,
  Quote,
  Side,
} from "../types";
import { executeSimulated } from "./simulatedAdapter";

export type PredictionOrderInput = {
  connection: PhantomWalletConnection;
  event: Pick<PredictionEvent, "id" | "title">;
  market: PredictionMarket;
  side: Side;
  /** Stake in USD. */
  stake: number;
};

export type PredictionExecutionResult =
  | { status: "simulated"; quote: Quote; position: PredictionPosition }
  | { status: "live"; txHash: string; quote: Quote; position: PredictionPosition }
  /** Live mode, no Injective market mapped: nothing signed or sent. */
  | { status: "unmapped" }
  /** The user declined in Phantom. Nothing was placed. */
  | { status: "rejected"; message: string }
  /** Quote guard failed (not tradable, stake too small). */
  | { status: "invalid"; reason: string }
  | { status: "error"; message: string };

export async function executePrediction(
  input: PredictionOrderInput,
  mode: PredictionMode = PREDICTION_EXECUTION,
): Promise<PredictionExecutionResult> {
  try {
    if (mode === "live") {
      const { executeLive } = await import("./liveAdapter");
      return await executeLive(input);
    }
    return await executeSimulated(input);
  } catch (error) {
    if (isUserRejectionError(error)) {
      return { status: "rejected", message: "Signature rejected. Nothing was placed." };
    }
    return { status: "error", message: normalizeBinaryOptionsError(error) };
  }
}
