import { ExternalLink, MessageCircle, X } from "lucide-react";
import type { NewsItem, SignalResearch as Research } from "@/app/news-data";

const DEGREE = { strong: "Strong", moderate: "Moderate", weak: "Weak" } as const;

function fallbackResearch(signal: NewsItem): Research {
  return {
    signal: {
      direction: "neutral",
      degree: "weak",
      label: "Neutral",
      confidence: signal.confidence,
      description: signal.summary,
    },
    macro: "The macro snapshot is loading. No further inference is made about rates, the dollar or risk appetite.",
    industry: {
      name: signal.category === "stock" ? "Company industry" : "Digital assets",
      summary: "Industry data is loading. Use the source article to judge how far the impact reaches.",
    },
    fundamentals: {
      overview: "The fundamentals snapshot is loading.",
      recentMarket: "Recent market data is loading.",
      recentEarnings:
        signal.category === "stock"
          ? "Recent earnings data is loading."
          : "Not applicable. For crypto, watch network usage, fees, supply and ecosystem activity.",
      metrics: [],
    },
    risks: [signal.risk || "A single article may not create a durable trading signal."],
    dataAsOf: signal.published,
  };
}

/** The card's back: the research behind the headline. Scrolls; never trades. */
export function SignalResearch({
  signal,
  onClose,
  onAskAi,
}: {
  signal: NewsItem;
  onClose: () => void;
  onAskAi: () => void;
}) {
  const research = signal.analysis ?? fallbackResearch(signal);
  const verdict = research.signal;

  return (
    <div className="sig-back">
      <div className="dossier-verdict" data-direction={verdict.direction}>
        <div className="dossier-verdict-top">
          <span className="dossier-verdict-label">{verdict.label}</span>
          <button type="button" className="lb-icon-button" aria-label="Close research" onClick={onClose}>
            <X aria-hidden="true" />
          </button>
        </div>
        <p className="dossier-verdict-meta">
          {DEGREE[verdict.degree]} signal, {verdict.confidence}% confidence
        </p>
        <p className="dossier-verdict-body">{verdict.description}</p>
      </div>

      <section className="dossier-section">
        <h3>Macro analysis</h3>
        <p>{research.macro}</p>
      </section>

      <section className="dossier-section">
        <h3>Industry analysis: {research.industry.name}</h3>
        <p>{research.industry.summary}</p>
      </section>

      <section className="dossier-section">
        <h3>Asset fundamentals</h3>
        <dl className="dossier-facts">
          <dt>Fundamental view</dt>
          <dd>{research.fundamentals.overview}</dd>
          <dt>Recent market</dt>
          <dd>{research.fundamentals.recentMarket}</dd>
          <dt>Recent earnings</dt>
          <dd>{research.fundamentals.recentEarnings}</dd>
        </dl>
        {research.fundamentals.metrics.length > 0 && (
          <div className="dossier-metrics">
            {research.fundamentals.metrics.map((metric) => (
              <div className="dossier-metric" key={`${metric.label}-${metric.value}`}>
                <span className="dossier-metric-label">{metric.label}</span>
                <span className="dossier-metric-value">{metric.value}</span>
                {metric.change && (
                  <span className="dossier-metric-change" data-tone={metric.tone ?? "neutral"}>
                    {metric.change}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="dossier-section">
        <h3>Risk factors</h3>
        <ul className="dossier-risks">
          {research.risks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>

      <p className="dossier-asof">Data as of {research.dataAsOf}</p>

      <div className="dossier-actions">
        <a className="text-button" href={signal.sourceUrl} target="_blank" rel="noreferrer">
          <ExternalLink aria-hidden="true" />
          Read the article
        </a>
        <button type="button" className="text-button" onClick={onAskAi}>
          <MessageCircle aria-hidden="true" />
          Ask Signal AI
        </button>
      </div>
    </div>
  );
}
