import cache from "@/data/prediction-cache.json";
import type { NewsArticle, PredictionEvent, PredictionMarket } from "../types";

/**
 * The Prediction arena's feed: Polymarket events with a recent news story each.
 *
 * Read from data/prediction-cache.json (a bundled snapshot that
 * `npm run predictions:sync` refreshes from Polymarket's Gamma API + news RSS).
 * Rows that fail validation are dropped so a bad sync never breaks the deck.
 */

const VIA = new Set(["bing", "google", "gdelt", "cache", "polymarket"]);

const isMarket = (m: PredictionMarket): boolean =>
  typeof m.id === "string" &&
  typeof m.question === "string" &&
  Number.isFinite(m.yesPrice) &&
  m.yesPrice >= 0 &&
  m.yesPrice <= 1 &&
  typeof m.active === "boolean" &&
  typeof m.closed === "boolean";

const isNews = (n: NewsArticle): boolean =>
  typeof n?.title === "string" && /^https?:\/\//.test(n.url ?? "") && VIA.has(n.via);

export const PREDICTION_DATA_SOURCE = cache.source as "seed" | "live";
export const PREDICTION_FETCHED_AT: string = cache.fetchedAt;

export const PREDICTION_EVENTS: PredictionEvent[] = (cache.events as PredictionEvent[]).flatMap((event) => {
  const markets = event.markets.filter(isMarket);
  if (!event.id || !event.title || !isNews(event.news) || !markets.length) return [];
  return [{ ...event, markets }];
});
