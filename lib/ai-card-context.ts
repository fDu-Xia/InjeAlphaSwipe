import { MEME_CALLS } from "@/features/meme/data/memeFeed";
import { EVENT_INSIGHTS } from "@/features/prediction/data/eventInsights";
import { PREDICTION_EVENTS } from "@/features/prediction/data/predictionFeed";

/**
 * Server-side context for Signal AI on Prediction and Meme cards. The client only
 * sends `{ arena, id }`; everything the model sees comes from the bundled data, so a
 * request can't smuggle its own "facts" into the prompt.
 */
export type CardContext = Record<string, unknown> & { arena: "prediction" | "meme" };

export function resolveCardContext(value: unknown): CardContext | null {
  if (!value || typeof value !== "object") return null;
  const { arena, id } = value as { arena?: unknown; id?: unknown };
  if (typeof id !== "string") return null;

  if (arena === "prediction") {
    const event = PREDICTION_EVENTS.find((e) => e.id === id);
    if (!event) return null;
    return {
      arena,
      event: event.title,
      resolutionRules: event.description.slice(0, 1200),
      endDate: event.endDate,
      volume24hUsd: Math.round(event.volume24hr),
      news: { title: event.news.title, source: event.news.source, publishedAt: event.news.publishedAt },
      markets: event.markets.slice(0, 12).map((m) => ({
        outcome: m.label,
        yesProbability: m.yesPrice,
        closed: m.closed,
      })),
      demoAnalysis: EVENT_INSIGHTS[event.id] ?? null,
    };
  }

  if (arena === "meme") {
    const call = MEME_CALLS.find((c) => c.id === id);
    if (!call) return null;
    const { token, kol } = call;
    return {
      arena,
      note: "The KOL and the post are fictional demo content. Token market data is a DEX snapshot.",
      kol: { name: kol.name, followers: kol.followers, demoHitRate: kol.hitRate },
      post: { stance: call.stance, text: call.text, minutesAgo: call.minutesAgo, changeSincePostPct: call.sinceCallPct },
      token: {
        symbol: token.symbol,
        name: token.name,
        dex: token.dex,
        priceUsd: token.priceUsd,
        changePct: token.changes,
        marketCapUsd: token.marketCapUsd,
        liquidityUsd: token.liquidityUsd,
        volume24hUsd: token.volume24hUsd,
        trades24h: token.txns24h,
      },
    };
  }

  return null;
}
