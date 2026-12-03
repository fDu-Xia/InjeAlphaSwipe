"use client";

import { useState } from "react";
import { Sheet } from "../../perp/components/Sheet";
import type { MemeToken } from "../data/memeFeed";
import { formatMemePrice, formatTokens, tokensFor } from "../lib/memeMath";

const PRESETS = [5, 10, 25, 50];
export const MEME_SLIPPAGE_PCT = 2;

/**
 * Demo buy ticket. Confirming adds a paper position to the Bag at today's
 * price; no swap is built, no wallet is asked to sign.
 */
export function BuySheet({
  token,
  onConfirm,
  onCancel,
}: {
  token: MemeToken;
  onConfirm: (usd: number) => void;
  onCancel: () => void;
}) {
  const [usd, setUsd] = useState(10);
  const amount = tokensFor(usd, token.priceUsd);
  const minimum = amount * (1 - MEME_SLIPPAGE_PCT / 100);

  return (
    <Sheet label={`Buy ${token.symbol}`} onClose={onCancel}>
      <div className="ticket" data-side="long">
        <h2 className="ticket-title">Buy ${token.symbol}</h2>
        <p className="ticket-sub">
          {token.name} on {token.dex}, Injective. Paper trade.
        </p>

        <div className="ticket-size">
          <span className="ticket-size-top">
            <span className="ticket-key">Spend</span>
            <span className="ticket-size-figure">${usd}</span>
          </span>
          <div className="meme-presets" role="radiogroup" aria-label="Amount to spend">
            {PRESETS.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={usd === value}
                className="theme-choice-option"
                data-autofocus={value === 10 ? "" : undefined}
                onClick={() => setUsd(value)}
              >
                ${value}
              </button>
            ))}
          </div>
        </div>

        <dl className="ticket-facts">
          <div>
            <dt>Price</dt>
            <dd>{formatMemePrice(token.priceUsd)}</dd>
          </div>
          <div>
            <dt>You get about</dt>
            <dd>
              {formatTokens(amount)} {token.symbol}
            </dd>
          </div>
          <div>
            <dt>Minimum after {MEME_SLIPPAGE_PCT}% slippage</dt>
            <dd>
              {formatTokens(minimum)} {token.symbol}
            </dd>
          </div>
          <div>
            <dt>Route</dt>
            <dd>INJ → {token.symbol}</dd>
          </div>
        </dl>

        <p className="ticket-risk">
          Demo only: this records a paper position in your Bag. Meme tokens can lose most of their value in minutes.
        </p>

        <div className="ticket-actions">
          <button type="button" className="text-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="ticket-go" onClick={() => onConfirm(usd)}>
            Paper buy ${usd}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
