"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import type { NewsItem } from "@/app/news-data";
import type { OrderSide } from "@/lib/injective-client";
import { MIN_NOTIONAL, clampNotional, estimateMargin, formatNotional } from "../lib/perpMath";
import { Sheet } from "./Sheet";

interface TradeConfirmSheetProps {
  signal: NewsItem;
  side: OrderSide;
  initialNotional: number;
  maxNotional: number;
  leverage: number;
  connected: boolean;
  walletBusy: boolean;
  submitting: boolean;
  error: string;
  onConnect: () => void;
  onConfirm: (notional: number) => void;
  onCancel: () => void;
}

/**
 * The only door to a real order. A swipe or button lands here; the order is
 * built only after "Approve in Phantom", and Phantom asks again before it
 * signs. Cancel always returns the card untouched.
 */
export function TradeConfirmSheet({
  signal,
  side,
  initialNotional,
  maxNotional,
  leverage,
  connected,
  walletBusy,
  submitting,
  error,
  onConnect,
  onConfirm,
  onCancel,
}: TradeConfirmSheetProps) {
  const [notional, setNotional] = useState(() => clampNotional(initialNotional, maxNotional));
  const margin = estimateMargin(notional, leverage);
  const sideLabel = side === "long" ? "Long" : "Short";

  return (
    <Sheet label={`Confirm ${sideLabel} ${signal.marketQuery}`} locked={submitting} onClose={onCancel}>
      <div className="ticket" data-side={side}>
        <h2 className="ticket-title">
          {sideLabel} {signal.marketQuery}
        </h2>
        <p className="ticket-sub">{signal.marketLabel} perpetual on Injective Mainnet, market order</p>

        <label className="ticket-size">
          <span className="ticket-size-top">
            <span className="ticket-key">Size</span>
            <span className="ticket-size-figure">${formatNotional(notional)}</span>
          </span>
          <input
            type="range"
            min={MIN_NOTIONAL}
            max={Math.max(MIN_NOTIONAL, maxNotional)}
            step="1"
            value={notional}
            disabled={submitting}
            onChange={(event) => setNotional(clampNotional(Number(event.target.value), maxNotional))}
            aria-valuetext={`${formatNotional(notional)} dollars`}
          />
          <span className="ticket-hint">
            Your swipe set ${formatNotional(clampNotional(initialNotional, maxNotional))}. The cap is $
            {formatNotional(maxNotional)}, change it in Setup.
          </span>
        </label>

        <dl className="ticket-facts">
          <div>
            <dt>Leverage</dt>
            <dd>{leverage}×</dd>
          </div>
          <div>
            <dt>Margin used</dt>
            <dd>${formatNotional(margin)}</dd>
          </div>
          <div>
            <dt>Fees</dt>
            <dd>Market taker fee, shown in Phantom</dd>
          </div>
        </dl>

        <p className="ticket-risk" role="note">
          Real funds. Leverage magnifies losses and the position can be liquidated. The fill price can differ from
          the last trade. News and AI notes are research, not advice.
        </p>

        {error ? (
          <p className="ticket-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="ticket-actions">
          <button type="button" className="text-button" onClick={onCancel} disabled={submitting} data-autofocus>
            Cancel
          </button>
          {connected ? (
            <button
              type="button"
              className="ticket-go"
              disabled={submitting}
              onClick={() => onConfirm(notional)}
            >
              {submitting ? <LoaderCircle className="spin" aria-hidden="true" /> : null}
              {submitting ? "Confirm in Phantom" : "Approve in Phantom"}
            </button>
          ) : (
            <button type="button" className="ticket-go" disabled={walletBusy} onClick={onConnect}>
              {walletBusy ? <LoaderCircle className="spin" aria-hidden="true" /> : null}
              Connect Phantom
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
