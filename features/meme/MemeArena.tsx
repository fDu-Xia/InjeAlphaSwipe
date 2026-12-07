"use client";

import { ArrowLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiChatSheet } from "../perp/components/AiChatSheet";
import { BuySheet } from "./components/BuySheet";
import { MemeCard, type MemeDecision } from "./components/MemeCard";
import { MemeDetail } from "./components/MemeDetail";
import { Sparkline } from "./components/PriceChart";
import { MEME_CALLS, MEME_DATA_SOURCE, MEME_TOKENS, getToken, type MemeToken } from "./data/memeFeed";
import {
  BUTTON_BUY,
  buildSeries,
  formatCompactUsd,
  formatMemePrice,
  formatPct,
  formatTokens,
  sliceRange,
  type PricePoint,
} from "./lib/memeMath";
import "../perp/perp.css";
import "./meme.css";

type MemeView = "feed" | "board" | "bag";
const VIEWS: { id: MemeView; label: string }[] = [
  { id: "feed", label: "Feed" },
  { id: "board", label: "Board" },
  { id: "bag", label: "Bag" },
];

type BagEntry = { id: string; symbol: string; usd: number; entryPrice: number; tokens: number; at: number };
const BAG_STORAGE_KEY = "alphaswipe.meme.bag.v1";

function readBag(): BagEntry[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BAG_STORAGE_KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (e): e is BagEntry =>
        typeof e?.id === "string" && typeof e?.symbol === "string" && e.usd > 0 && e.entryPrice > 0 && e.tokens > 0,
    );
  } catch {
    return [];
  }
}

function writeBag(bag: BagEntry[]) {
  try {
    window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bag));
  } catch {
    // Storage can be unavailable; the bag still lives for this visit.
  }
}

interface MemeArenaProps {
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  onBack: () => void;
}

/**
 * The Meme arena: KOL posts about Injective meme tokens as swipe cards.
 * Right buys (paper; the swipe distance is the spend), left passes, tap opens the
 * token's price curve. Only the chart's Buy button opens the ticket.
 */
export function MemeArena({ reducedMotion, hapticsEnabled, onBack }: MemeArenaProps) {
  const [view, setView] = useState<MemeView>("feed");
  const [detail, setDetail] = useState<string | null>(null);
  const [buying, setBuying] = useState<MemeToken | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [exit, setExit] = useState<MemeDecision | null>(null);
  const [bag, setBag] = useState<BagEntry[]>([]);
  const exitTimer = useRef(0);

  // One "now" per visit, so every curve ends at the same moment.
  const [nowMs] = useState(() => Date.now());
  const series = useMemo(() => {
    const map = new Map<string, PricePoint[]>();
    for (const t of MEME_TOKENS) map.set(t.symbol, buildSeries(t.symbol, t.priceUsd, t.changes, nowMs));
    return map;
  }, [nowMs]);
  const sparks = useMemo(() => {
    const map = new Map<string, PricePoint[]>();
    for (const [symbol, s] of series) map.set(symbol, sliceRange(s, "24h"));
    return map;
  }, [series]);

  useEffect(() => {
    // Read after mount so server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBag(readBag());
  }, []);

  /* ---------- toast ---------- */
  const [toast, setToast] = useState("");
  const toastTimer = useRef(0);
  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(exitTimer.current);
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const current = MEME_CALLS[index] ?? null;
  const next = MEME_CALLS[index + 1] ?? null;

  const flyOut = useCallback(
    (decision: MemeDecision) => {
      setExit(decision);
      exitTimer.current = window.setTimeout(
        () => {
          setExit(null);
          setIndex((i) => i + 1);
        },
        reducedMotion ? 160 : 340,
      );
    },
    [reducedMotion],
  );

  const sheetOpen = Boolean(buying) || chatOpen;
  const locked = Boolean(exit) || sheetOpen;

  const recordBuy = useCallback(
    (token: MemeToken, usd: number) => {
      const entry: BagEntry = {
        id: `${token.symbol}-${Date.now()}`,
        symbol: token.symbol,
        usd,
        entryPrice: token.priceUsd,
        tokens: usd / token.priceUsd,
        at: Date.now(),
      };
      setBag((prev) => {
        const nextBag = [entry, ...prev];
        writeBag(nextBag);
        return nextBag;
      });
      notify(`Paper bought ${formatTokens(entry.tokens)} ${entry.symbol} for $${usd}`);
    },
    [notify],
  );

  // A feed buy needs no ticket: the swipe already chose the spend.
  const decide = useCallback(
    (decision: MemeDecision, usd: number) => {
      if (!current || locked) return;
      if (decision === "buy") recordBuy(current.token, usd);
      flyOut(decision);
    },
    [current, flyOut, locked, recordBuy],
  );

  // The chart's Buy button still opens the ticket; buying there leaves the feed where it was.
  const confirmBuy = (usd: number) => {
    if (!buying) return;
    recordBuy(buying, usd);
    setBuying(null);
  };

  const sell = (id: string) => {
    const entry = bag.find((e) => e.id === id);
    const nextBag = bag.filter((e) => e.id !== id);
    setBag(nextBag);
    writeBag(nextBag);
    if (entry) notify(`Paper sold ${entry.symbol}`);
  };

  /* ---------- keyboard: arrows decide, like the swipe ---------- */
  useEffect(() => {
    if (view !== "feed" || detail || sheetOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const onDeck = !target || target === document.body || target.classList.contains("meme-card");
      if (!onDeck || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowRight") decide("buy", BUTTON_BUY);
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") decide("pass", 0);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [decide, detail, sheetOpen, view]);

  const detailToken = detail ? getToken(detail) : undefined;

  return (
    <div className="perp-screen meme-screen" data-view={detailToken ? "detail" : view === "feed" ? "deck" : view}>
      <div className="perp-chrome" inert={sheetOpen || undefined}>
        <header className="screen-header perp-header">
          <button type="button" className="lb-icon-button" aria-label="Back to lobby" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <h1 className="perp-title">Meme</h1>
          <span className="demo-badge" title={MEME_DATA_SOURCE === "seed" ? "Bundled market snapshot" : "DexScreener snapshot"}>
            Demo
          </span>
        </header>

        {detailToken ? null : (
          <div className="perp-tabs" role="tablist" aria-label="Meme arena">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                id={`meme-tab-${v.id}`}
                aria-selected={view === v.id}
                aria-controls={view === v.id ? `meme-panel-${v.id}` : undefined}
                className="arena-segment"
                aria-current={view === v.id ? "true" : undefined}
                onClick={() => setView(v.id)}
              >
                {v.id === "bag" && bag.length ? `${v.label} (${bag.length})` : v.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="perp-body" inert={sheetOpen || undefined}>
        {detailToken ? (
          <MemeDetail
            key={detailToken.symbol}
            token={detailToken}
            series={series.get(detailToken.symbol) ?? []}
            onBack={() => setDetail(null)}
            onBuy={() => setBuying(detailToken)}
          />
        ) : view === "feed" ? (
          <div className="perp-deck" role="tabpanel" id="meme-panel-feed" aria-labelledby="meme-tab-feed">
            <p className="perp-deck-count">
              {current ? `Post ${index + 1} of ${MEME_CALLS.length}` : `${MEME_CALLS.length} posts reviewed`}
            </p>
            <div className="perp-stage">
              {current ? (
                <>
                  {next ? <div className="perp-stack" aria-hidden="true" /> : null}
                  <MemeCard
                    key={current.id}
                    call={current}
                    spark={sparks.get(current.symbol) ?? []}
                    exit={exit}
                    locked={locked}
                    onOpen={() => setDetail(current.symbol)}
                    onLongPress={() => setChatOpen(true)}
                    hapticsEnabled={hapticsEnabled}
                    onDecision={decide}
                  />
                </>
              ) : (
                <div className="panel perp-cleared">
                  <p className="perp-cleared-title">Feed cleared</p>
                  <p className="empty-body">You read every post. Browse the Board or run the feed again.</p>
                  <button type="button" className="text-button perp-pane-action" onClick={() => setIndex(0)}>
                    Run it again
                  </button>
                </div>
              )}
            </div>

          </div>
        ) : view === "board" ? (
          <div className="perp-pane" role="tabpanel" id="meme-panel-board" aria-labelledby="meme-tab-board">
            <ul className="meme-board">
              {[...MEME_TOKENS]
                .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
                .map((t) => (
                  <li key={t.symbol}>
                    <button type="button" className="meme-board-row" onClick={() => setDetail(t.symbol)}>
                      <span className="meme-token-id">
                        <span className="meme-token-symbol">${t.symbol}</span>
                        <span className="meme-token-name">
                          {formatCompactUsd(t.marketCapUsd)} cap · {formatCompactUsd(t.volume24hUsd)} vol
                        </span>
                      </span>
                      <Sparkline points={sparks.get(t.symbol) ?? []} width={72} height={28} />
                      <span className="meme-token-price">
                        <span className="meme-token-figure">{formatMemePrice(t.priceUsd)}</span>
                        <span className="meme-change" data-direction={t.changes.h24 >= 0 ? "up" : "down"}>
                          {formatPct(t.changes.h24)}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="meme-board-go" />
                    </button>
                  </li>
                ))}
            </ul>
            <p className="perp-fine">
              Injective meme tokens by 24h volume.{" "}
              {MEME_DATA_SOURCE === "seed" ? "Bundled demo snapshot." : "Snapshot from DexScreener."}
            </p>
          </div>
        ) : (
          <div className="perp-pane" role="tabpanel" id="meme-panel-bag" aria-labelledby="meme-tab-bag">
            {bag.length ? (
              <ul className="perp-positions">
                {bag.map((entry) => {
                  const token = getToken(entry.symbol);
                  const price = token?.priceUsd ?? entry.entryPrice;
                  const value = entry.tokens * price;
                  const pnlPct = ((price - entry.entryPrice) / entry.entryPrice) * 100;
                  return (
                    <li key={entry.id} className="panel perp-position" data-side="long">
                      <div className="perp-position-head">
                        <span className="perp-side">Paper</span>
                        <span className="perp-position-name">
                          <span className="perp-ticker">${entry.symbol}</span>
                          <span className="perp-lev">{formatTokens(entry.tokens)} tokens</span>
                        </span>
                        <span className="meme-change" data-direction={pnlPct >= 0 ? "up" : "down"}>
                          {formatPct(pnlPct)}
                        </span>
                      </div>
                      <dl className="perp-position-facts">
                        <div>
                          <dt>Spent</dt>
                          <dd>${entry.usd.toFixed(2)}</dd>
                        </div>
                        <div>
                          <dt>Value now</dt>
                          <dd>${value.toFixed(2)}</dd>
                        </div>
                        <div>
                          <dt>Entry</dt>
                          <dd>{formatMemePrice(entry.entryPrice)}</dd>
                        </div>
                        <div>
                          <dt>Price</dt>
                          <dd>{formatMemePrice(price)}</dd>
                        </div>
                      </dl>
                      <div className="perp-close-actions">
                        <button type="button" className="text-button" onClick={() => setDetail(entry.symbol)}>
                          Chart
                        </button>
                        <button type="button" className="text-button" onClick={() => sell(entry.id)}>
                          Paper sell
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="panel">
                <p className="empty-title">Your bag is empty</p>
                <p className="empty-body">Swipe right on a post, or buy from a token&apos;s chart, to open a paper position.</p>
                <button type="button" className="text-button perp-pane-action" onClick={() => setView("feed")}>
                  Open the feed
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="perp-toast" role="status" aria-live="polite" data-visible={toast ? "true" : undefined}>
        {toast}
      </p>

      {chatOpen && current ? (
        <AiChatSheet
          topicId={current.id}
          subject={`$${current.token.symbol}`}
          subtitle={`${current.kol.name}'s post · fictional KOL`}
          intro={`Let's talk about $${current.token.symbol}. Ask about the post, liquidity, buy pressure, or what could go wrong.`}
          prompts={["Is this post credible?", "How thin is the liquidity?", "What is the biggest risk?"]}
          request={{ card: { arena: "meme", id: current.id } }}
          onClose={() => setChatOpen(false)}
        />
      ) : null}

      {buying ? <BuySheet key={buying.symbol} token={buying} onConfirm={confirmBuy} onCancel={() => setBuying(null)} /> : null}
    </div>
  );
}
