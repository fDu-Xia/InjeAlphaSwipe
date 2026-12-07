"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatMemePrice, formatPct, seriesStats, type ChartRange, type PricePoint } from "../lib/memeMath";

const HEIGHT = 180;
const PAD = { top: 12, right: 8, bottom: 8, left: 8 };

function timeLabel(t: number, now: number): string {
  const minutes = Math.round((now - t) / 60_000);
  if (minutes <= 0) return "Now";
  if (minutes < 60) return `${minutes}m ago`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m ago` : `${h}h ago`;
}

const RANGE_WORDS: Record<ChartRange, string> = { "1h": "hour", "6h": "6 hours", "24h": "24 hours" };

/**
 * A single-series price line: 2px stroke, a faint area under it, three
 * recessive gridlines with price labels. Colour follows the move over the
 * shown range (up or down), and the figures beside it always say the same in
 * words. Hover, touch-drag or arrow keys move a crosshair with a tooltip.
 */
export function PriceChart({ points, range, symbol }: { points: PricePoint[]; range: ChartRange; symbol: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [cursor, setCursor] = useState<number | null>(null);
  const gradientId = useId();
  const summaryId = useId();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(200, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A new range or token starts without a stale crosshair.
  const [seen, setSeen] = useState(points);
  if (seen !== points) {
    setSeen(points);
    setCursor(null);
  }

  const stats = seriesStats(points);
  const direction = stats.changePct >= 0 ? "up" : "down";
  const now = points.length ? points[points.length - 1].t : 0;

  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    // Give the line a little headroom so peaks never touch the frame.
    const span = stats.high - stats.low || stats.high * 0.01 || 1;
    const lo = stats.low - span * 0.08;
    const hi = stats.high + span * 0.08;
    const innerW = width - PAD.left - PAD.right;
    const innerH = HEIGHT - PAD.top - PAD.bottom;
    const x = (i: number) => PAD.left + (i / (points.length - 1)) * innerW;
    const y = (p: number) => PAD.top + (1 - (p - lo) / (hi - lo)) * innerH;
    const line = points.map((pt, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(pt.p).toFixed(1)}`).join("");
    const area = `${line}L${x(points.length - 1).toFixed(1)},${HEIGHT - PAD.bottom}L${PAD.left},${HEIGHT - PAD.bottom}Z`;
    const grid = [stats.high, (stats.high + stats.low) / 2, stats.low].map((p) => ({ p, y: y(p) }));
    return { x, y, line, area, grid };
  }, [points, stats.high, stats.low, width]);

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    if (!geometry) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - PAD.left) / (rect.width - PAD.left - PAD.right);
    setCursor(Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1)))));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = points.length - 1;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setCursor(event.key === "Home" ? 0 : last);
      return;
    }
    if (event.key === "Escape") return setCursor(null);
    if (!step) return;
    event.preventDefault();
    setCursor((c) => Math.min(last, Math.max(0, (c ?? last) + step)));
  };

  const hovered = cursor !== null ? points[cursor] : null;
  const summary = points.length
    ? `${symbol} price ${stats.changePct >= 0 ? "rose" : "fell"} ${formatPct(stats.changePct).slice(1)} over the last ${
        RANGE_WORDS[range]
      }, from ${formatMemePrice(stats.first)} to ${formatMemePrice(stats.last)}. High ${formatMemePrice(
        stats.high,
      )}, low ${formatMemePrice(stats.low)}.`
    : "No price data.";

  return (
    <div
      ref={wrapRef}
      className="price-chart"
      data-direction={direction}
      tabIndex={0}
      role="img"
      aria-roledescription="price chart"
      aria-describedby={summaryId}
      aria-label={hovered ? `${formatMemePrice(hovered.p)}, ${timeLabel(hovered.t, now)}` : `${symbol} price chart`}
      onKeyDown={onKeyDown}
      onBlur={() => setCursor(null)}
    >
      <p id={summaryId} className="sr-only">
        {summary} Use left and right arrow keys to read prices.
      </p>
      {geometry ? (
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          aria-hidden="true"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") setCursor(null);
          }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {geometry.grid.map((g) => (
            <line key={g.y} className="price-chart-grid" x1={PAD.left} x2={width - PAD.right} y1={g.y} y2={g.y} />
          ))}
          <path d={geometry.area} fill={`url(#${gradientId})`} />
          <path d={geometry.line} className="price-chart-line" />
          {hovered && cursor !== null ? (
            <>
              <line
                className="price-chart-cross"
                x1={geometry.x(cursor)}
                x2={geometry.x(cursor)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
              />
              <circle className="price-chart-dot" cx={geometry.x(cursor)} cy={geometry.y(hovered.p)} r={5} />
            </>
          ) : (
            <circle
              className="price-chart-dot"
              cx={geometry.x(points.length - 1)}
              cy={geometry.y(stats.last)}
              r={4}
            />
          )}
        </svg>
      ) : null}
      {geometry ? (
        <div className="price-chart-labels" aria-hidden="true">
          {geometry.grid.map((g) => (
            <span key={g.y} style={{ top: g.y }}>
              {formatMemePrice(g.p)}
            </span>
          ))}
        </div>
      ) : null}
      {hovered && cursor !== null && geometry ? (
        <div
          className="price-chart-tip"
          aria-hidden="true"
          data-flip={cursor > points.length * 0.6 ? "true" : undefined}
          style={{ left: geometry.x(cursor) }}
        >
          <strong>{formatMemePrice(hovered.p)}</strong>
          <span>{timeLabel(hovered.t, now)}</span>
        </div>
      ) : null}
    </div>
  );
}

/** A thumbnail of the 24h line for cards and lists. No axes, no hover. */
export function Sparkline({
  points,
  width = 96,
  height = 32,
  area = false,
  className = "sparkline",
}: {
  points: PricePoint[];
  width?: number;
  height?: number;
  /** Shade the area under the line. */
  area?: boolean;
  className?: string;
}) {
  if (points.length < 2) return null;
  const { high, low, changePct } = seriesStats(points);
  const span = high - low || 1;
  const d = points
    .map((pt, i) => {
      const x = 1 + (i / (points.length - 1)) * (width - 2);
      const y = 2 + (1 - (pt.p - low) / span) * (height - 4);
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join("");
  return (
    <svg
      className={className}
      data-direction={changePct >= 0 ? "up" : "down"}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      // A shaded chart stretches to fill its box; the plain sparkline keeps its shape.
      preserveAspectRatio={area ? "none" : undefined}
      aria-hidden="true"
    >
      {area ? <path className="sparkline-area" d={`${d}L${width - 1},${height}L1,${height}Z`} /> : null}
      <path d={d} />
    </svg>
  );
}
