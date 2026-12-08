"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/features/meme/data/memeFeed";
import { formatMemePrice, formatPct, formatTokens } from "@/features/meme/lib/memeMath";
import { formatPnl } from "@/features/perp/lib/perpMath";
import { formatAgo, formatOdds } from "@/features/prediction/lib/predictionMath";
import type { PredictionPosition } from "@/features/prediction/types";
import {
  STORAGE_KEYS,
  isPerpPaper,
  perpDemoMark,
  perpPaperPnl,
  readList,
  type PerpPaperPosition,
} from "@/lib/paper-trades";
import { EmptyState, ScreenHeader } from "./ScreenHeader";

type MemeEntry = { id: string; symbol: string; usd: number; entryPrice: number; tokens: number; at: number };
const isMeme = (e: unknown): e is MemeEntry => {
  const x = e as Partial<MemeEntry> | null;
  return typeof x?.id === "string" && typeof x.symbol === "string" && (x.usd ?? 0) > 0 && (x.entryPrice ?? 0) > 0;
};
const isPrediction = (e: unknown): e is PredictionPosition => {
  const x = e as Partial<PredictionPosition> | null;
  return typeof x?.id === "string" && (x.side === "yes" || x.side === "no") && typeof x.marketLabel === "string";
};

const usd = (n: number) => `$${n.toFixed(2)}`;

/** Every arena's positions in one place. Read from this browser's storage after mount. */
export function PositionsScreen() {
  const [perp, setPerp] = useState<PerpPaperPosition[]>([]);
  const [meme, setMeme] = useState<MemeEntry[]>([]);
  const [predictions, setPredictions] = useState<PredictionPosition[]>([]);
  const [now, setNow] = useState(0);

  useEffect(() => {
    // Read after mount so server and first client render agree.
    /* eslint-disable react-hooks/set-state-in-effect */
    setPerp(readList(STORAGE_KEYS.perp, isPerpPaper));
    setMeme(readList(STORAGE_KEYS.meme, isMeme));
    setPredictions(readList(STORAGE_KEYS.prediction, isPrediction));
    setNow(Date.now());
    /* eslint-enable react-hooks/set-state-in-effect */
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const open = perp.length + meme.length;

  return (
    <div className="tab-screen">
      <ScreenHeader title="Positions" trailing={<span className="demo-badge">Demo</span>} />

      <section className="panel" aria-labelledby="pos-open">
        <h2 id="pos-open" className="panel-title">
          Open positions{open ? ` (${open})` : ""}
        </h2>
        {open ? (
          <ul className="pos-list">
            {perp.map((p) => {
              const pnl = perpPaperPnl(p, perpDemoMark(p.symbol, now || p.at));
              return (
                <li key={p.id} className="pos-row">
                  <span className="pos-tag" data-arena="perp">
                    Perp
                  </span>
                  <span className="pos-main">
                    <span className="pos-title">
                      {p.side === "long" ? "Long" : "Short"} {p.symbol} · {p.leverage}x
                    </span>
                    <span className="pos-sub">${p.notional} size · paper</span>
                  </span>
                  <span className="pos-pnl" data-direction={pnl < 0 ? "down" : "up"}>
                    {formatPnl(pnl)}
                  </span>
                </li>
              );
            })}
            {meme.map((e) => {
              const price = getToken(e.symbol)?.priceUsd ?? e.entryPrice;
              const pct = ((price - e.entryPrice) / e.entryPrice) * 100;
              return (
                <li key={e.id} className="pos-row">
                  <span className="pos-tag" data-arena="meme">
                    Meme
                  </span>
                  <span className="pos-main">
                    <span className="pos-title">
                      {formatTokens(e.tokens)} ${e.symbol}
                    </span>
                    <span className="pos-sub">
                      {usd(e.usd)} at {formatMemePrice(e.entryPrice)} · paper
                    </span>
                  </span>
                  <span className="pos-pnl" data-direction={pct < 0 ? "down" : "up"}>
                    {formatPct(pct)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No open positions" body="Swipe right on a Perp or Meme card to open one." />
        )}
      </section>

      <section className="panel" aria-labelledby="pos-predictions">
        <h2 id="pos-predictions" className="panel-title">
          Awaiting settlement{predictions.length ? ` (${predictions.length})` : ""}
        </h2>
        {predictions.length ? (
          <ul className="pos-list">
            {predictions.map((p) => (
              <li key={p.id} className="pos-row">
                <span className="pos-tag" data-arena="prediction">
                  {p.side === "yes" ? "YES" : "NO"}
                </span>
                <span className="pos-main">
                  <span className="pos-title">{p.marketLabel}</span>
                  <span className="pos-sub">
                    {p.eventTitle} · {formatAgo(p.at)}
                  </span>
                </span>
                <span className="pos-pnl pos-pnl-plain">
                  {usd(p.cost)}
                  <span className="pos-sub">
                    pays {usd(p.payout)} · {formatOdds(p.avgPrice)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No predictions awaiting settlement" body="Your YES / NO calls will show here until their events resolve." />
        )}
      </section>
    </div>
  );
}
