/** Shared Prediction arena domain types. Type-only: safe to `import type` anywhere. */

export type Side = "yes" | "no";

export type NewsVia = "bing" | "google" | "gdelt" | "cache" | "polymarket";

export type NewsArticle = {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  via: NewsVia;
};

export type PredictionMarket = {
  id: string;
  /** Polymarket condition id (0x + 64 hex). Never an Injective market id. */
  conditionId: string;
  question: string;
  /** Short row label (Gamma groupItemTitle, falls back to the question). */
  label: string;
  /** YES price in dollars, 0..1. */
  yesPrice: number;
  volume: number;
  active: boolean;
  closed: boolean;
  tickSize: number;
};

export type PredictionEvent = {
  id: string;
  slug: string;
  title: string;
  description: string;
  endDate: string;
  volume24hr: number;
  news: NewsArticle;
  markets: PredictionMarket[];
};

export type PredictionCache = {
  source: "seed" | "live";
  fetchedAt: string;
  note: string;
  events: PredictionEvent[];
};

/** A priced order for one side of one market (see predictionMath.quoteOrder). */
export type Quote = {
  ok: true;
  side: Side;
  /** YES price p. */
  yesPrice: number;
  /** Displayed price per share: p for YES, 1 - p for NO. */
  displayPrice: number;
  /** Worst acceptable order price (slippage-padded, tick-aligned). */
  worstPrice: number;
  costPerShare: number;
  stake: number;
  shares: number;
  margin: number;
  payout: number;
  maxProfit: number;
  /** Chain order type: 1 = BUY (YES), 2 = SELL (NO). */
  orderType: 1 | 2;
};

export type QuoteRejection = { ok: false; reason: string };

/** "paper": no wallet, recorded locally only (demo for visitors without Phantom). */
export type PredictionMode = "simulated" | "live" | "paper";

export type PredictionPosition = {
  id: string;
  mode: PredictionMode;
  signature: string;
  accountNumberUsed: string;
  sequenceUsed: string;
  /** Polymarket conditionId in simulated mode; labelled "Simulated market (Polymarket id)". */
  simulatedMarketId: string;
  eventId: string;
  eventTitle: string;
  marketLabel: string;
  side: Side;
  shares: number;
  avgPrice: number;
  cost: number;
  payout: number;
  /** ISO timestamp. */
  at: string;
  txHash?: string;
};
