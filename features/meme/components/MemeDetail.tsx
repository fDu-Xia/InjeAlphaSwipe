"use client";

import { ArrowLeft, ShoppingCart } from "lucide-react";
import { useMemo, useState } from "react";
import { STANCE_LABEL, callsFor, type MemeToken } from "../data/memeFeed";
import {
  formatAgo,
  formatCompactUsd,
  formatCount,
  formatMemePrice,
  formatPct,
  seriesStats,
  sliceRange,
  type ChartRange,
  type PricePoint,
} from "../lib/memeMath";
import { PriceChart } from "./PriceChart";

const RANGES: { id: ChartRange; label: string }[] = [
  { id: "1h", label: "1H" },
  { id: "6h", label: "6H" },
  { id: "24h", label: "24H" },
];

/** Plain-language flags from the numbers on screen; never a verdict. */
function riskFlags(token: MemeToken): string[] {
  const flags: string[] = [];
  const turnover = token.liquidityUsd > 0 ? token.volume24hUsd / token.liquidityUsd : 0;
  if (token.liquidityUsd < 150_000) flags.push(`Thin liquidity (${formatCompactUsd(token.liquidityUsd)}): a few thousand dollars can move the price several percent.`);
  if (turnover > 1.5) flags.push(`Volume is ${turnover.toFixed(1)}× liquidity today: heavy churn, expect sharp swings.`);
  if (token.txns24h.sells > token.txns24h.buys * 1.3) flags.push("Sells outnumber buys today.");
  if (Math.abs(token.changes.h24) > 40) flags.push(`Moved ${formatPct(token.changes.h24)} in 24h. Late entries after big moves often give some back.`);
  return flags;
}

interface MemeDetailProps {
  token: MemeToken;
  series: PricePoint[];
  onBack: () => void;
  onBuy: () => void;
}

export function MemeDetail({ token, series, onBack, onBuy }: MemeDetailProps) {
  const [range, setRange] = useState<ChartRange>("24h");
  const points = useMemo(() => sliceRange(series, range), [series, range]);
  const stats = seriesStats(points);
  const calls = callsFor(token.symbol);
  const flags = riskFlags(token);
  const { buys, sells } = token.txns24h;
  const buyShare = buys + sells > 0 ? Math.round((buys / (buys + sells)) * 100) : 50;

  return (
    <div className="meme-detail">
      <div className="meme-detail-top">
        <button type="button" className="lb-icon-button" aria-label="Back to feed" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <span className="meme-detail-dex">{token.dex} · Injective</span>
      </div>

      <div className="meme-detail-head">
        <h2 className="meme-detail-symbol">${token.symbol}</h2>
        <p className="meme-detail-name">{token.name}</p>
        <p className="meme-detail-price">{formatMemePrice(token.priceUsd)}</p>
        <p className="meme-change meme-detail-change" data-direction={stats.changePct >= 0 ? "up" : "down"}>
          {formatPct(stats.changePct)} over {RANGES.find((r) => r.id === range)?.label}
        </p>
      </div>

      <div className="meme-ranges" role="radiogroup" aria-label="Chart range">
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={range === r.id}
            className="theme-choice-option"
            onClick={() => setRange(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <PriceChart points={points} range={range} symbol={token.symbol} />
      <p className="meme-chart-note">
        Curve rebuilt from the 5m / 1h / 6h / 24h price changes; not tick data.
      </p>

      <dl className="meme-stats">
        <div>
          <dt>Market cap</dt>
          <dd>{formatCompactUsd(token.marketCapUsd)}</dd>
        </div>
        <div>
          <dt>Liquidity</dt>
          <dd>{formatCompactUsd(token.liquidityUsd)}</dd>
        </div>
        <div>
          <dt>24h volume</dt>
          <dd>{formatCompactUsd(token.volume24hUsd)}</dd>
        </div>
        <div>
          <dt>24h high / low</dt>
          <dd>
            {formatMemePrice(seriesStats(series).high)} / {formatMemePrice(seriesStats(series).low)}
          </dd>
        </div>
      </dl>

      <section className="meme-flow" aria-label="Buys and sells in the last 24 hours">
        <div className="meme-flow-top">
          <span>{formatCount(buys)} buys</span>
          <span>{formatCount(sells)} sells</span>
        </div>
        <div className="meme-flow-bar" aria-hidden="true">
          <span style={{ width: `${buyShare}%` }} />
        </div>
      </section>

      {flags.length ? (
        <section className="meme-flags" aria-labelledby="meme-flags-title">
          <h3 id="meme-flags-title">Watch out</h3>
          <ul>
            {flags.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="meme-calls" aria-labelledby="meme-calls-title">
        <h3 id="meme-calls-title">KOL posts on ${token.symbol}</h3>
        {calls.length ? (
          <ul>
            {calls.map((c) => (
              <li key={c.id}>
                <div className="meme-call-head">
                  <span className="meme-kol-name">{c.kol.name}</span>
                  <span className="meme-stance" data-stance={c.stance}>
                    {STANCE_LABEL[c.stance]}
                  </span>
                  <span className="meme-call-ago">{formatAgo(c.minutesAgo)}</span>
                </div>
                <p>{c.text}</p>
                <p className="meme-since" data-direction={c.sinceCallPct >= 0 ? "up" : "down"}>
                  {formatPct(c.sinceCallPct)} since post · {c.kol.hitRate}% past hit rate
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-body">No KOL posts on this token yet.</p>
        )}
      </section>

      <button type="button" className="ticket-go meme-detail-buy" onClick={onBuy}>
        <ShoppingCart aria-hidden="true" />
        Buy ${token.symbol}
      </button>
    </div>
  );
}
