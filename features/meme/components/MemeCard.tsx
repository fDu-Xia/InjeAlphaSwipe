"use client";

import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { SWIPE, formatNotional, resolveSwipe, swipeNotional } from "../../perp/lib/perpMath";
import { STANCE_LABEL, type MemeCall } from "../data/memeFeed";
import {
  SWIPE_MAX_BUY,
  formatAgo,
  formatCompactUsd,
  formatCount,
  formatMemePrice,
  formatPct,
  type PricePoint,
} from "../lib/memeMath";
import { Sparkline } from "./PriceChart";

export type MemeDecision = "buy" | "pass";

type Gesture = {
  pointerId: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  startedAt: number;
  timer: number;
  longPressed: boolean;
};
const IDLE: Gesture = { pointerId: -1, x: 0, y: 0, dx: 0, dy: 0, startedAt: 0, timer: 0, longPressed: false };

interface MemeCardProps {
  call: MemeCall;
  spark: PricePoint[];
  exit: MemeDecision | null;
  locked: boolean;
  onOpen: () => void;
  /** Hold the card to ask Signal AI about this post. */
  onLongPress: () => void;
  hapticsEnabled: boolean;
  /** For a buy, `usd` is the swipe-sized spend. */
  onDecision: (decision: MemeDecision, usd: number) => void;
}

/**
 * One KOL post. Drag right to BUY (the farther, the bigger the paper buy), left or
 * up to PASS, tap to open the token's chart.
 */
export function MemeCard({ call, spark, exit, locked, onOpen, onLongPress, hapticsEnabled, onDecision }: MemeCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture>({ ...IDLE });
  const amountRef = useRef<HTMLSpanElement>(null);

  const paint = (dx: number, dy: number, dragging: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--sx", dx.toFixed(1));
    el.style.setProperty("--sy", dy.toFixed(1));
    if (dragging) el.dataset.dragging = "true";
    else delete el.dataset.dragging;
    const label = `$${formatNotional(swipeNotional(dx, SWIPE_MAX_BUY))}`;
    if (amountRef.current && amountRef.current.textContent !== label) amountRef.current.textContent = label;
  };

  const clearTimer = () => {
    if (gesture.current.timer) window.clearTimeout(gesture.current.timer);
    gesture.current.timer = 0;
  };

  const reset = () => {
    clearTimer();
    gesture.current = { ...IDLE };
    paint(0, 0, false);
  };

  useEffect(() => () => clearTimer(), []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (locked || exit) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (gesture.current.pointerId !== -1) return reset();
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dx: 0,
      dy: 0,
      startedAt: event.timeStamp,
      timer: window.setTimeout(() => {
        gesture.current.timer = 0;
        gesture.current.longPressed = true;
        paint(0, 0, false);
        if (hapticsEnabled) {
          try {
            navigator.vibrate?.(28);
          } catch {
            // Haptics are best effort.
          }
        }
        onLongPress();
      }, SWIPE.longPressMs),
      longPressed: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers can't always be captured.
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event.pointerId || g.longPressed) return;
    g.dx = event.clientX - g.x;
    g.dy = event.clientY - g.y;
    if (Math.hypot(g.dx, g.dy) > SWIPE.longPressSlopPx) clearTimer();
    paint(g.dx, g.dy, true);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event.pointerId) return;
    const { dx, dy, longPressed } = g;
    const elapsed = event.timeStamp - g.startedAt;
    reset();
    if (longPressed || locked) return;
    if (Math.hypot(dx, dy) < SWIPE.tapSlopPx && elapsed < SWIPE.tapMs) return onOpen();
    const swipe = resolveSwipe(dx, dy);
    if (swipe === "long") onDecision("buy", swipeNotional(dx, SWIPE_MAX_BUY));
    else if (swipe) onDecision("pass", 0);
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLElement>) => {
    if (gesture.current.pointerId === event.pointerId) reset();
  };

  const { kol, token } = call;
  const initials = kol.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const dayDirection = token.changes.h24 >= 0 ? "up" : "down";
  const sinceDirection = call.sinceCallPct >= 0 ? "up" : "down";
  const trades = token.txns24h.buys + token.txns24h.sells;
  const buyShare = trades > 0 ? Math.round((token.txns24h.buys / trades) * 100) : 50;
  const frames = [
    ["5m", token.changes.m5],
    ["1h", token.changes.h1],
    ["6h", token.changes.h6],
    ["24h", token.changes.h24],
  ] as const;

  return (
    <article
      ref={cardRef}
      className="sig-card meme-card"
      data-exit={exit === "buy" ? "long" : exit === "pass" ? "short" : undefined}
      tabIndex={0}
      aria-label={`${kol.name} on ${token.symbol}: ${call.text} Press Enter for the chart.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="meme-front">
        <div className="meme-kol">
          <span className="meme-avatar" aria-hidden="true">
            {initials}
          </span>
          <span className="meme-kol-text">
            <span className="meme-kol-name">{kol.name}</span>
            <span className="meme-kol-meta">
              @{kol.handle} · {formatCount(kol.followers)} followers
            </span>
            <span className="meme-kol-meta meme-hit">{Math.round(kol.hitRate * 100)}% of past calls up a week later</span>
          </span>
          <span className="meme-stance" data-stance={call.stance}>
            {STANCE_LABEL[call.stance]}
          </span>
        </div>

        <p className="meme-post">{call.text}</p>

        <div className="meme-token meme-token-panel">
          <div className="meme-token-head">
            <span className="meme-token-id">
              <span className="meme-token-symbol">${token.symbol}</span>
              <span className="meme-token-name">
                {token.name} · {token.dex}
              </span>
            </span>
            <span className="meme-token-price">
              <span className="meme-token-figure">{formatMemePrice(token.priceUsd)}</span>
              <span className="meme-change" data-direction={dayDirection}>
                {formatPct(token.changes.h24)} 24h
              </span>
            </span>
          </div>

          <Sparkline points={spark} width={300} height={56} area className="sparkline meme-chart" />

          <ul className="meme-frames" aria-label="Price change">
            {frames.map(([label, pct]) => (
              <li key={label} data-direction={pct >= 0 ? "up" : "down"}>
                <span className="meme-frame-label">{label}</span>
                <span className="meme-frame-pct">{formatPct(pct)}</span>
              </li>
            ))}
          </ul>

          <div className="meme-pressure" aria-label={`24h trades: ${token.txns24h.buys} buys, ${token.txns24h.sells} sells`}>
            <span className="meme-pressure-bar" aria-hidden="true">
              <span style={{ width: `${buyShare}%` }} />
            </span>
            <span className="meme-pressure-text">
              <span data-side="buy">{buyShare}% buys</span>
              <span>{formatCount(trades)} trades 24h</span>
              <span data-side="sell">{100 - buyShare}% sells</span>
            </span>
          </div>

          <dl className="meme-stats">
            <div>
              <dt>Mkt cap</dt>
              <dd>{formatCompactUsd(token.marketCapUsd)}</dd>
            </div>
            <div>
              <dt>Liquidity</dt>
              <dd>{formatCompactUsd(token.liquidityUsd)}</dd>
            </div>
            <div>
              <dt>24h vol</dt>
              <dd>{formatCompactUsd(token.volume24hUsd)}</dd>
            </div>
          </dl>
        </div>

        <div className="meme-foot">
          <span className="meme-engage" aria-label={`${call.likes} likes, ${call.reposts} reposts, ${call.replies} replies`}>
            <span>
              <Heart aria-hidden="true" />
              {formatCount(call.likes)}
            </span>
            <span>
              <Repeat2 aria-hidden="true" />
              {formatCount(call.reposts)}
            </span>
            <span>
              <MessageCircle aria-hidden="true" />
              {formatCount(call.replies)}
            </span>
          </span>
          <span className="meme-since" data-direction={sinceDirection}>
            {formatPct(call.sinceCallPct)} since post · {formatAgo(call.minutesAgo)}
          </span>
        </div>
      </div>

      <span className="sig-stamp" data-stamp="long" aria-hidden="true">
        Buy
        <span className="sig-stamp-amount" ref={amountRef}>
          $1
        </span>
      </span>
      <span className="sig-stamp" data-stamp="short" aria-hidden="true">
        Pass
      </span>
      <span className="sig-stamp meme-stamp-up" data-stamp="skip" aria-hidden="true">
        Pass
      </span>
    </article>
  );
}
