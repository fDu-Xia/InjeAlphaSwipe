"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { pickNewsImage } from "@/lib/news-images";
import { SWIPE, formatNotional, resolveSwipe, swipeNotional } from "../../perp/lib/perpMath";
import {
  SWIPE_MAX_STAKE,
  defaultMarketIndex,
  formatAgo,
  formatOdds,
  isTradable,
  swipeToSide,
  tradableReason,
} from "../lib/predictionMath";
import type { PredictionEvent, PredictionMarket, Side } from "../types";
import { EventBack } from "./EventBack";

export type PredictionDecision = Side | "skip";

type Gesture = {
  pointerId: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  startedAt: number;
  row: number;
  timer: number;
  longPressed: boolean;
};
const IDLE: Gesture = { pointerId: -1, x: 0, y: 0, dx: 0, dy: 0, startedAt: 0, row: -1, timer: 0, longPressed: false };

interface EventCardProps {
  event: PredictionEvent;
  flipped: boolean;
  exit: PredictionDecision | null;
  locked: boolean;
  /** The order waiting on Phantom, shown over the card. */
  signing: { side: Side; stake: number } | null;
  /** Unlocks the card while Phantom is still open (nothing is placed). */
  onCancelSigning: () => void;
  hapticsEnabled: boolean;
  onToggleFlip: () => void;
  /** Hold the card to ask Signal AI about this event. */
  onLongPress: () => void;
  /** The selected row and the swipe-sized stake (USD) when the user decided. */
  onDecision: (decision: PredictionDecision, market: PredictionMarket | null, stake: number) => void;
  /** Reports the selected market so the on-screen buttons act on the same row. */
  onSelect: (market: PredictionMarket | null) => void;
}

const EXIT_ATTR: Record<PredictionDecision, string> = { yes: "short", no: "long", skip: "skip" };

/**
 * One event: the news photo and headline, then every market with its YES odds.
 * Drag left = YES, right = NO, up = skip; the farther the drag, the bigger the stake.
 * Tap a row to pick its market, tap anywhere else to flip to the news and AI analysis.
 */
export function EventCard({
  event,
  flipped,
  exit,
  locked,
  signing,
  onCancelSigning,
  hapticsEnabled,
  onToggleFlip,
  onLongPress,
  onDecision,
  onSelect,
}: EventCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const amountRefs = useRef<(HTMLElement | null)[]>([]);
  const gesture = useRef<Gesture>({ ...IDLE });
  const [selected, setSelected] = useState(() => defaultMarketIndex(event.markets));
  const photo = pickNewsImage(`${event.title} ${event.news.title}`, event.id);

  const listRef = useRef<HTMLUListElement>(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => setScrollable(list.scrollHeight > list.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [flipped]);

  const market = event.markets[selected] ?? null;
  useEffect(() => {
    onSelect(market);
  }, [market, onSelect]);

  const paint = (dx: number, dy: number, dragging: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--sx", dx.toFixed(1));
    el.style.setProperty("--sy", dy.toFixed(1));
    if (dragging) el.dataset.dragging = "true";
    else delete el.dataset.dragging;
    const label = `$${formatNotional(swipeNotional(dx, SWIPE_MAX_STAKE))}`;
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

  useEffect(() => () => clearTimer(), []);

  const pick = (index: number) => {
    const row = event.markets[index];
    if (row && isTradable(row)) setSelected(index);
  };

  const rowOf = (target: EventTarget | null): number => {
    const el = (target as HTMLElement | null)?.closest?.<HTMLElement>("[data-row]");
    return el ? Number(el.dataset.row) : -1;
  };

  const onPointerDown = (event_: ReactPointerEvent<HTMLElement>) => {
    if (locked || exit) return;
    if (event_.pointerType === "mouse" && event_.button !== 0) return;
    // The back's close button and article link handle their own clicks.
    if (flipped && (event_.target as HTMLElement).closest("button, a")) return;
    if (gesture.current.pointerId !== -1) return reset();
    gesture.current = {
      pointerId: event_.pointerId,
      x: event_.clientX,
      y: event_.clientY,
      dx: 0,
      dy: 0,
      startedAt: event_.timeStamp,
      row: flipped ? -1 : rowOf(event_.target),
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
      event_.currentTarget.setPointerCapture(event_.pointerId);
    } catch {
      // Synthetic pointers can't always be captured.
    }
  };

  const onPointerMove = (event_: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event_.pointerId || g.longPressed) return;
    g.dx = event_.clientX - g.x;
    g.dy = event_.clientY - g.y;
    if (Math.hypot(g.dx, g.dy) > SWIPE.longPressSlopPx) clearTimer();
    // The back scrolls; only the front face drags.
    if (!flipped) paint(g.dx, g.dy, true);
  };

  const onPointerUp = (event_: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (g.pointerId !== event_.pointerId) return;
    const { dx, dy, row, longPressed } = g;
    const elapsed = event_.timeStamp - g.startedAt;
    reset();
    if (longPressed || locked) return;
    if (Math.hypot(dx, dy) < SWIPE.tapSlopPx && elapsed < SWIPE.tapMs) {
      if (row >= 0) pick(row);
      else onToggleFlip();
      return;
    }
    if (flipped) return;
    const swipe = resolveSwipe(dx, dy);
    const decision: PredictionDecision | null = swipe === "skip" ? "skip" : swipeToSide(swipe);
    if (!decision) return;
    if (hapticsEnabled) {
      try {
        navigator.vibrate?.(24);
      } catch {
        // Haptics are best effort.
      }
    }
    onDecision(decision, market, swipeNotional(dx, SWIPE_MAX_STAKE));
  };

  const onPointerCancel = (event_: ReactPointerEvent<HTMLElement>) => {
    if (gesture.current.pointerId === event_.pointerId) reset();
  };

  const fromPolymarket = event.news.via === "polymarket";
  const ago = formatAgo(event.news.publishedAt);

  return (
    <article
      ref={cardRef}
      className="sig-card pred-card"
      data-flipped={flipped || undefined}
      data-exit={exit ? EXIT_ATTR[exit] : undefined}
      tabIndex={0}
      aria-label={`${event.title}. ${
        flipped ? "Showing news and AI analysis." : "Swipe left for YES, right for NO, up to skip. Press Enter for details."
      }`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleFlip();
        }
      }}
    >
      {flipped ? (
        <EventBack event={event} market={market} photo={photo} onClose={onToggleFlip} />
      ) : (
        <div className="pred-front">
          {/* eslint-disable-next-line @next/next/no-img-element -- local photos are pre-sized to 960x600 */}
          <img className="sig-photo pred-photo" src={photo.src} alt={photo.alt} draggable={false} decoding="async" />
          <header className="pred-news">
            <p className="pred-news-meta">
              {fromPolymarket ? <span className="pred-context">Market context</span> : null}
              <span className="sig-source">{event.news.source}</span>
              {ago ? <span className="sig-published">{ago}</span> : null}
            </p>
            <h2 className="pred-headline">{event.news.title}</h2>
            <p className="pred-event">{event.title}</p>
          </header>

          <ul ref={listRef} className="pred-markets" aria-label="Markets" data-scrollable={scrollable ? "true" : undefined}>
            {event.markets.map((m, i) => {
              const reason = tradableReason(m);
              const active = i === selected;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    className="pred-row"
                    data-row={i}
                    data-selected={active ? "true" : undefined}
                    aria-pressed={active}
                    aria-disabled={reason ? true : undefined}
                    title={m.question}
                    onClick={(e) => {
                      // Pointer taps are handled by the card; this covers the keyboard.
                      if (e.detail === 0) pick(i);
                    }}
                  >
                    <span className="pred-row-text">
                      <span className="pred-row-label">{m.label}</span>
                      {reason ? <span className="pred-row-reason">{reason}</span> : null}
                    </span>
                    <span className="pred-row-odds">
                      {formatOdds(m.yesPrice)}
                      <span className="pred-row-yes">YES</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {signing ? (
        <div className="pred-signing" data-side={signing.side}>
          <p className="pred-signing-text" role="status">
            <span className="pred-signing-side">
              {signing.side === "yes" ? "YES" : "NO"} ${formatNotional(signing.stake)}
            </span>
            Approve in Phantom
          </p>
          <button type="button" className="text-button" onClick={onCancelSigning}>
            Cancel
          </button>
        </div>
      ) : null}

      {/* Stamps strengthen with travel; the stake follows the swipe distance. */}
      <span className="sig-stamp" data-stamp="short" aria-hidden="true">
        YES
        <span className="sig-stamp-amount" ref={(node) => void (amountRefs.current[0] = node)}>
          $1
        </span>
      </span>
      <span className="sig-stamp" data-stamp="long" aria-hidden="true">
        NO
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
