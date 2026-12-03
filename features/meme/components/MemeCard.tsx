"use client";

import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { SWIPE, resolveSwipe } from "../../perp/lib/perpMath";
import { STANCE_LABEL, type MemeCall } from "../data/memeFeed";
import { formatAgo, formatCount, formatMemePrice, formatPct, type PricePoint } from "../lib/memeMath";
import { Sparkline } from "./PriceChart";

export type MemeDecision = "buy" | "pass";

type Gesture = { pointerId: number; x: number; y: number; dx: number; dy: number; startedAt: number };
const IDLE: Gesture = { pointerId: -1, x: 0, y: 0, dx: 0, dy: 0, startedAt: 0 };

interface MemeCardProps {
  call: MemeCall;
  spark: PricePoint[];
  exit: MemeDecision | null;
  locked: boolean;
  onOpen: () => void;
  onDecision: (decision: MemeDecision) => void;
}

/**
 * One KOL post. Drag right to BUY (opens the ticket), left or up to PASS, tap
 * to open the token's chart. Nothing here buys anything.
 */
export function MemeCard({ call, spark, exit, locked, onOpen, onDecision }: MemeCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture>({ ...IDLE });

  const paint = (dx: number, dy: number, dragging: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--sx", dx.toFixed(1));
    el.style.setProperty("--sy", dy.toFixed(1));
    if (dragging) el.dataset.dragging = "true";
    else delete el.dataset.dragging;
  };

  const reset = () => {
    gesture.current = { ...IDLE };
    paint(0, 0, false);
  };

  useEffect(() => () => void (gesture.current = { ...IDLE }), []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (locked || exit) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (gesture.current.pointerId !== -1) return reset();
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, startedAt: event.timeStamp };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers can't always be captured.
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event.pointerId) return;
    g.dx = event.clientX - g.x;
    g.dy = event.clientY - g.y;
    paint(g.dx, g.dy, true);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event.pointerId) return;
    const { dx, dy } = g;
    const elapsed = event.timeStamp - g.startedAt;
    reset();
    if (locked) return;
    if (Math.hypot(dx, dy) < SWIPE.tapSlopPx && elapsed < SWIPE.tapMs) return onOpen();
    const swipe = resolveSwipe(dx, dy);
    if (swipe === "long") onDecision("buy");
    else if (swipe) onDecision("pass");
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
          </span>
          <span className="meme-stance" data-stance={call.stance}>
            {STANCE_LABEL[call.stance]}
          </span>
        </div>

        <p className="meme-post">{call.text}</p>

        <div className="meme-token">
          <span className="meme-token-id">
            <span className="meme-token-symbol">${token.symbol}</span>
            <span className="meme-token-name">{token.name}</span>
          </span>
          <Sparkline points={spark} />
          <span className="meme-token-price">
            <span className="meme-token-figure">{formatMemePrice(token.priceUsd)}</span>
            <span className="meme-change" data-direction={dayDirection}>
              {formatPct(token.changes.h24)} 24h
            </span>
          </span>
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
