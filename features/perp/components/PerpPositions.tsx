"use client";

import { LoaderCircle, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import type { DerivativePosition } from "@/lib/injective-client";
import type { PositionsState } from "../hooks/usePerpData";
import { formatClock, formatPnl, formatPrice, formatQuantity } from "../lib/perpMath";

export const positionKey = (p: DerivativePosition) => `${p.subaccountId}-${p.marketId}-${p.side}`;

const sum = (items: DerivativePosition[], pick: (p: DerivativePosition) => number) =>
  items.reduce((total, p) => total + pick(p), 0);

interface PerpPositionsProps {
  connected: boolean;
  positions: PositionsState;
  closingKey: string;
  onRefresh: () => void;
  onClose: (position: DerivativePosition) => Promise<boolean>;
  onOpenSetup: () => void;
  onOpenDeck: () => void;
}

/** Live Injective Mainnet positions; refreshes every 10s while this view is open. */
export function PerpPositions({
  connected,
  positions,
  closingKey,
  onRefresh,
  onClose,
  onOpenSetup,
  onOpenDeck,
}: PerpPositionsProps) {
  const [confirmKey, setConfirmKey] = useState("");
  const { items, busy, error, updatedAt } = positions;

  if (!connected) {
    return (
      <div className="perp-pane">
        <div className="panel">
          <p className="empty-title">Connect Phantom to see positions</p>
          <p className="empty-body">
            Positions are read live from your Injective Mainnet account. Phantom approves every order and every close.
          </p>
          <button type="button" className="text-button perp-pane-action" onClick={onOpenSetup}>
            Open Setup
          </button>
        </div>
      </div>
    );
  }

  const pnl = sum(items, (p) => p.unrealizedPnl);
  const value = sum(items, (p) => p.quantity * p.markPrice);
  const margin = sum(items, (p) => p.margin);

  return (
    <div className="perp-pane">
      <section className="panel" aria-label="Positions summary">
        <p className="panel-title">Unrealized PnL</p>
        <p className="perp-pnl-figure" data-direction={pnl < 0 ? "down" : "up"}>
          {updatedAt ? formatPnl(pnl) : "—"}
        </p>
        <dl className="perp-summary">
          <div>
            <dt>Open</dt>
            <dd>{updatedAt ? items.length : "—"}</dd>
          </div>
          <div>
            <dt>Value</dt>
            <dd>{updatedAt ? `$${value.toFixed(2)}` : "—"}</dd>
          </div>
          <div>
            <dt>Margin</dt>
            <dd>{updatedAt ? `$${margin.toFixed(2)}` : "—"}</dd>
          </div>
        </dl>
      </section>

      <div className="perp-refresh-row">
        <p className="perp-refresh-text">
          Updated {formatClock(updatedAt)}, refreshes every 10s
        </p>
        <button type="button" className="lb-icon-button" aria-label="Refresh positions" disabled={busy} onClick={onRefresh}>
          <RefreshCw className={busy ? "spin" : undefined} aria-hidden="true" />
        </button>
      </div>

      {busy && !updatedAt ? (
        <div className="panel" role="status">
          <p className="empty-title">Loading positions</p>
          <p className="empty-body">Reading your Injective Mainnet subaccounts.</p>
        </div>
      ) : error ? (
        <div className="panel" role="alert">
          <p className="empty-title">Couldn’t load positions</p>
          <p className="empty-body">{error}</p>
          <button type="button" className="text-button perp-pane-action" onClick={onRefresh}>
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="panel">
          <p className="empty-title">No open positions</p>
          <p className="empty-body">Swipe a signal right to go long or left to go short. Every order is confirmed first.</p>
          <button type="button" className="text-button perp-pane-action" onClick={onOpenDeck}>
            Back to the deck
          </button>
        </div>
      ) : (
        <ul className="perp-positions">
          {items.map((position) => {
            const key = positionKey(position);
            const confirming = confirmKey === key;
            const closing = closingKey === key;
            return (
              <li className="panel perp-position" key={key} data-side={position.side}>
                <div className="perp-position-head">
                  <span className="perp-side">{position.side === "long" ? "Long" : "Short"}</span>
                  <span className="perp-position-name">
                    <span className="perp-ticker">{position.ticker}</span>
                    <span className="perp-lev">{position.leverage.toFixed(1)}× leverage</span>
                  </span>
                  <span className="perp-position-pnl" data-direction={position.unrealizedPnl < 0 ? "down" : "up"}>
                    {formatPnl(position.unrealizedPnl)}
                  </span>
                </div>
                <dl className="perp-position-facts">
                  <div>
                    <dt>Quantity</dt>
                    <dd>{formatQuantity(position.quantity)}</dd>
                  </div>
                  <div>
                    <dt>Entry</dt>
                    <dd>{formatPrice(position.entryPrice)}</dd>
                  </div>
                  <div>
                    <dt>Mark</dt>
                    <dd>{formatPrice(position.markPrice)}</dd>
                  </div>
                  <div>
                    <dt>Liquidation</dt>
                    <dd>{formatPrice(position.liquidationPrice)}</dd>
                  </div>
                </dl>
                {confirming ? (
                  <div className="perp-close-confirm" role="group" aria-label={`Close ${position.ticker}`}>
                    <p className="perp-close-text">
                      Close the whole position at market, reduce only, {position.quantityText} units.
                    </p>
                    <div className="perp-close-actions">
                      <button
                        type="button"
                        className="text-button"
                        disabled={closing}
                        onClick={() => setConfirmKey("")}
                      >
                        Keep it
                      </button>
                      <button
                        type="button"
                        className="text-button perp-close-go"
                        disabled={closing}
                        onClick={() =>
                          void onClose(position).then((ok) => {
                            if (ok) setConfirmKey("");
                          })
                        }
                      >
                        {closing ? <LoaderCircle className="spin" aria-hidden="true" /> : null}
                        {closing ? "Confirm in Phantom" : "Confirm close"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="text-button perp-close"
                    disabled={Boolean(closingKey)}
                    onClick={() => setConfirmKey(key)}
                  >
                    <X aria-hidden="true" />
                    Close position
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
