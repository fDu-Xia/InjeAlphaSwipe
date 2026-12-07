import { ExternalLink, Sparkles, X } from "lucide-react";
import type { NewsImage } from "@/lib/news-images";
import { EVENT_INSIGHTS } from "../data/eventInsights";
import { analyzeEvent, formatResolves, formatVolume } from "../lib/eventAnalysis";
import { formatAgo, formatOdds } from "../lib/predictionMath";
import type { PredictionEvent, PredictionMarket } from "../types";

/** The card's back: the full news story, then the AI read on the event. Scrolls; never trades. */
export function EventBack({
  event,
  market,
  photo,
  onClose,
}: {
  event: PredictionEvent;
  market: PredictionMarket | null;
  photo: NewsImage;
  onClose: () => void;
}) {
  const analysis = analyzeEvent(event, market, EVENT_INSIGHTS);
  const ago = formatAgo(event.news.publishedAt);
  const resolves = formatResolves(event.endDate);

  return (
    <div className="sig-back pred-back">
      <div className="pred-back-top">
        <span className="pred-back-kicker">News</span>
        <button type="button" className="lb-icon-button" aria-label="Close details" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element -- local photos are pre-sized to 960x600 */}
      <img className="pred-back-photo" src={photo.src} alt={photo.alt} draggable={false} decoding="async" />
      <p className="pred-news-meta">
        <span className="sig-source">{event.news.source}</span>
        {ago ? <span className="sig-published">{ago}</span> : null}
      </p>
      <h2 className="pred-back-headline">{event.news.title}</h2>

      <div className="dossier-verdict pred-verdict">
        <p className="pred-ai-kicker">
          <Sparkles aria-hidden="true" />
          AI analysis
        </p>
        <span className="dossier-verdict-label">{analysis.lean}</span>
        <p className="dossier-verdict-meta">
          {analysis.conviction}
          {market ? ` · ${market.label} at ${formatOdds(market.yesPrice)} YES` : ""}
        </p>
        <p className="dossier-verdict-body">{analysis.take}</p>
      </div>

      <section className="dossier-section">
        <h3>Case for YES</h3>
        <p>{analysis.yesCase}</p>
      </section>
      <section className="dossier-section">
        <h3>Case for NO</h3>
        <p>{analysis.noCase}</p>
      </section>
      <section className="dossier-section">
        <h3>What moves it</h3>
        <ul className="dossier-risks">
          {analysis.drivers.map((driver) => (
            <li key={driver}>{driver}</li>
          ))}
        </ul>
      </section>
      <section className="dossier-section">
        <h3>Risk</h3>
        <p>{analysis.risk}</p>
      </section>

      <section className="dossier-section">
        <h3>How it resolves</h3>
        <p className="pred-back-event">{event.title}</p>
        <p className="pred-back-rules">{event.description}</p>
      </section>

      <dl className="pred-proof pred-back-facts">
        {analysis.favorite ? (
          <div>
            <dt>Favorite</dt>
            <dd>
              {analysis.favorite.label} · {formatOdds(analysis.favorite.yesPrice)}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>24h volume</dt>
          <dd>{formatVolume(event.volume24hr)}</dd>
        </div>
        {resolves ? (
          <div>
            <dt>Timing</dt>
            <dd>{resolves}</dd>
          </div>
        ) : null}
      </dl>

      <p className="dossier-asof">
        {analysis.authored ? "AI summary for this demo snapshot." : "Built from the current odds."} Not
        financial advice.
      </p>

      <div className="dossier-actions">
        <a className="text-button" href={event.news.url} target="_blank" rel="noreferrer">
          <ExternalLink aria-hidden="true" />
          Read the article
        </a>
      </div>
    </div>
  );
}
