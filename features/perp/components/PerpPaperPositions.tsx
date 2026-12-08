"use client";

import { useEffect, useState } from "react";
import { perpDemoMark, perpPaperPnl, type PerpPaperPosition } from "@/lib/paper-trades";
import { formatNotional, formatPnl, formatPrice } from "../lib/perpMath";

/**
 * Demo perp positions: signed in Phantom (never broadcast) or paper (no wallet).
 * The mark is a demo price that drifts every few seconds.
 */
export function PerpPaperPositions({
  positions,
  busyId = "",
  onClose,
}: {
  positions: PerpPaperPosition[];
  busyId?: string;
  onClose: (position: PerpPaperPosition, mark: number) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <ul className="perp-positions">
      {positions.map((p) => {
        const mark = perpDemoMark(p.symbol, now);
        const pnl = perpPaperPnl(p, mark);
        return (
          <li key={p.id} className="panel perp-position" data-side={p.side}>
            <div className="perp-position-head">
              <span className="perp-side">{p.side === "long" ? "Long" : "Short"}</span>
              <span className="perp-position-name">
                <span className="perp-ticker">{p.marketLabel}</span>
                <span className="perp-lev">
                  {p.leverage}x · {p.signature ? "signed in Phantom, demo fill" : "paper trade"}
                </span>
              </span>
              <span className="perp-position-pnl" data-direction={pnl < 0 ? "down" : "up"}>
                {formatPnl(pnl)}
              </span>
            </div>
            <dl className="perp-position-facts">
              <div>
                <dt>Size</dt>
                <dd>${formatNotional(p.notional)}</dd>
              </div>
              <div>
                <dt>Margin</dt>
                <dd>${(p.notional / p.leverage).toFixed(2)}</dd>
              </div>
              <div>
                <dt>Entry</dt>
                <dd>{formatPrice(p.entryPrice)}</dd>
              </div>
              <div>
                <dt>Demo mark</dt>
                <dd>{formatPrice(mark)}</dd>
              </div>
            </dl>
            <div className="perp-close-actions">
              <button
                type="button"
                className="text-button"
                disabled={Boolean(busyId)}
                onClick={() => onClose(p, mark)}
              >
                {busyId === p.id ? "Approve in Phantom" : p.signature ? "Close" : "Paper close"}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
