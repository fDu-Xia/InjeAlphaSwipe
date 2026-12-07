"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { NewsItem } from "@/app/news-data";
import { pickNewsImage } from "@/lib/news-images";
import { SWIPE, formatNotional, resolveSwipe, swipeNotional, type SwipeDecision } from "../lib/perpMath";
import { SignalResearch } from "./SignalResearch";

interface SignalCardProps {
  signal: NewsItem;
  flipped: boolean;
  /** Fly-out direction once a decision is final. */
  exit: SwipeDecision | null;
  /** Gestures are ignored while an order is pending or a sheet is open. */
  locked: boolean;
  maxNotional: number;
  hapticsEnabled: boolean;
  onToggleFlip: () => void;
  onDecision: (decision: SwipeDecision, notional: number) => void;
  onLongPress: () => void;
}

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

/**
 * One signal. Drag right for LONG, left for SHORT, up to skip; tap to read the
 * research; hold to ask Signal AI. A swipe only opens the confirmation sheet:
 * nothing here places an order.
 */
export function SignalCard({
  signal,
  flipped,
  exit,
  locked,
  maxNotional,
  hapticsEnabled,
  onToggleFlip,
  onDecision,
  onLongPress,
}: SignalCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const amountRefs = useRef<(HTMLElement | null)[]>([]);
  const gesture = useRef<Gesture>({ ...IDLE });

  const paint = (dx: number, dy: number, dragging: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--sx", dx.toFixed(1));
    el.style.setProperty("--sy", dy.toFixed(1));
    if (dragging) el.dataset.dragging = "true";
    else delete el.dataset.dragging;
    const label = `$${formatNotional(swipeNotional(dx, maxNotional))}`;
    amountRefs.current.forEach((node) => {
      if (node && node.textContent !== label) node.textContent = label;
    });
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

  // Unmount mid-gesture (route change, deck advance) never leaves a timer behind.
  useEffect(() => () => clearTimer(), []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (locked || exit) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, a, input, textarea")) return;
    if (gesture.current.pointerId !== -1) {
      // A second finger abandons the gesture.
      reset();
      return;
    }
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dx: 0,
      dy: 0,
      startedAt: event.timeStamp,
      longPressed: false,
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
    // The research side scrolls; only the front face drags.
    if (!flipped) paint(g.dx, g.dy, true);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event.pointerId) return;
    clearTimer();
    const { dx, dy, longPressed } = g;
    const elapsed = event.timeStamp - g.startedAt;
    reset();
    if (longPressed || locked) return;
    if (Math.hypot(dx, dy) < SWIPE.tapSlopPx && elapsed < SWIPE.tapMs) {
      onToggleFlip();
      return;
    }
    if (flipped) return;
    const decision = resolveSwipe(dx, dy);
    if (decision) onDecision(decision, swipeNotional(dx, maxNotional));
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLElement>) => {
    if (gesture.current.pointerId === event.pointerId) reset();
  };

  const research = signal.analysis?.signal;
  const photo = pickNewsImage(`${signal.title} ${signal.marketQuery} ${signal.tags.join(" ")}`, signal.id);

  return (
    <article
      ref={cardRef}
      className="sig-card"
      data-flipped={flipped || undefined}
      data-exit={exit ?? undefined}
      tabIndex={0}
      aria-label={`${signal.marketLabel}: ${signal.title}. ${
        flipped ? "Showing research." : "Press Enter for research."
      }`}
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
          onToggleFlip();
        }
      }}
    >
      {flipped ? (
        <SignalResearch signal={signal} onClose={onToggleFlip} onAskAi={onLongPress} />
      ) : (
        <div className="sig-front">
          {/* eslint-disable-next-line @next/next/no-img-element -- local photos are pre-sized to 960x600 */}
          <img className="sig-photo" src={photo.src} alt={photo.alt} draggable={false} decoding="async" />
          <div className="sig-meta">
            <span className="sig-source">{signal.source}</span>
            <span className="sig-impact" data-impact={signal.impact.toLowerCase()}>
              {signal.impact} impact
            </span>
          </div>

          <div className="sig-market">
            <span className="sig-symbol">{signal.marketQuery}</span>
            <span className="sig-market-label">{signal.marketLabel}</span>
            <span className="sig-confidence">
              <span className="sig-confidence-figure">{signal.confidence}%</span>
              <span className="sig-confidence-label">
                {research ? research.label : "Signal"}
              </span>
            </span>
          </div>

          <div className="sig-copy">
            <p className="sig-hook">{signal.hook}</p>
            <h2 className="sig-title">{signal.title}</h2>
          </div>

          <div className="sig-foot">
            <span className="sig-tags">
              {signal.tags.slice(0, 3).map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </span>
            <span className="sig-published">{signal.published}</span>
          </div>
        </div>
      )}

      {/* Stamps strengthen with travel; the size follows the swipe distance. */}
      <span className="sig-stamp" data-stamp="long" aria-hidden="true">
        Long
        <span className="sig-stamp-amount" ref={(node) => void (amountRefs.current[0] = node)}>
          $1
        </span>
      </span>
      <span className="sig-stamp" data-stamp="short" aria-hidden="true">
        Short
        <span className="sig-stamp-amount" ref={(node) => void (amountRefs.current[1] = node)}>
          $1
        </span>
      </span>
      <span className="sig-stamp" data-stamp="skip" aria-hidden="true">
        Skip
      </span>
    </article>
  );
}
