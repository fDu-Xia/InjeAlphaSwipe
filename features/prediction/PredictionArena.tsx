"use client";

import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePhantomWallet } from "../perp/hooks/usePerpData";
import { AiChatSheet } from "../perp/components/AiChatSheet";
import { EventCard, type PredictionDecision } from "./components/EventCard";
import { PositionsList } from "./components/PositionsList";
import { PREDICTION_DATA_SOURCE, PREDICTION_EVENTS } from "./data/predictionFeed";
import { executePrediction } from "./lib/executePrediction";
import { hasPhantom, newId, openInPhantom, phantomBlockedReason } from "@/lib/paper-trades";
import { BUTTON_STAKE, isTradable, quoteOrder } from "./lib/predictionMath";
import type { PredictionMarket, PredictionPosition, Side } from "./types";
import "../perp/perp.css";
import "./prediction.css";

type PredictionView = "deck" | "positions";

const STORAGE_KEY = "alphaswipe.prediction.positions.v1";

const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

function isPosition(p: unknown): p is PredictionPosition {
  const x = p as Partial<PredictionPosition> | null;
  return (
    typeof x === "object" &&
    x !== null &&
    isStr(x.id) &&
    (x.side === "yes" || x.side === "no") &&
    (x.mode === "paper" ||
      ((x.mode === "simulated" || x.mode === "live") &&
        isStr(x.signature) &&
        isStr(x.accountNumberUsed) &&
        isStr(x.sequenceUsed))) &&
    isStr(x.simulatedMarketId) &&
    isStr(x.eventId) &&
    typeof x.eventTitle === "string" &&
    typeof x.marketLabel === "string" &&
    isNum(x.shares) &&
    isNum(x.avgPrice) &&
    isNum(x.cost) &&
    isNum(x.payout) &&
    isStr(x.at) &&
    Number.isFinite(Date.parse(x.at)) &&
    (x.txHash === undefined || typeof x.txHash === "string")
  );
}

function readPositions(): PredictionPosition[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter(isPosition) : [];
  } catch {
    return [];
  }
}

function writePositions(positions: PredictionPosition[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {
    // Storage can be unavailable; the list still lives for this visit.
  }
}

interface PredictionArenaProps {
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  onBack: () => void;
}

type Signing = { side: Side; stake: number };



/**
 * The Prediction arena: a news story and the markets it moves, as a swipe deck.
 * Left = YES, right = NO, up = skip; the swipe distance sets the stake. A swipe goes
 * straight to Phantom, and nothing is placed until the user signs there.
 */
export function PredictionArena({ reducedMotion, hapticsEnabled, onBack }: PredictionArenaProps) {
  const [view, setView] = useState<PredictionView>("deck");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [exit, setExit] = useState<PredictionDecision | null>(null);
  const [signing, setSigning] = useState<Signing | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [positions, setPositions] = useState<PredictionPosition[]>([]);
  const selectedRef = useRef<PredictionMarket | null>(null);
  const exitTimer = useRef(0);

  useEffect(() => {
    // Read after mount so server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPositions(readPositions());
  }, []);

  const [toast, setToast] = useState("");
  const toastTimer = useRef(0);
  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(""), 3600);
  }, []);
  const wallet = usePhantomWallet(notify);

  useEffect(
    () => () => {
      window.clearTimeout(exitTimer.current);
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const current = PREDICTION_EVENTS[index] ?? null;
  const next = PREDICTION_EVENTS[index + 1] ?? null;
  const locked = Boolean(exit) || Boolean(signing) || chatOpen;

  const flyOut = useCallback(
    (decision: PredictionDecision) => {
      setExit(decision);
      exitTimer.current = window.setTimeout(
        () => {
          setFlipped(false);
          setExit(null);
          setIndex((i) => i + 1);
        },
        reducedMotion ? 160 : 340,
      );
    },
    [reducedMotion],
  );

  /* Each order attempt gets an id; Cancel bumps it so the card unlocks at once. */
  const attempt = useRef(0);
  const cancelSigning = useCallback(() => {
    attempt.current += 1;
    setSigning(null);
    notify("Cancelled. Nothing was placed.");
  }, [notify]);

  const { connection, connect } = wallet;
  const placeOrder = useCallback(
    async (side: Side, market: PredictionMarket, stake: number) => {
      if (!current) return;
      if (!connection && openInPhantom()) {
        notify("Opening Phantom to sign this trade…");
        return;
      }
      const blocked = connection ? "" : phantomBlockedReason();
      if (blocked) {
        notify(blocked);
        return;
      }
      if (!connection && !hasPhantom()) {
        // Desktop without a wallet: record a paper trade at the shown price.
        const quote = quoteOrder({ market, side, stake });
        if (!quote.ok) {
          notify(quote.reason);
          return;
        }
        const position: PredictionPosition = {
          id: newId("pred"),
          mode: "paper",
          signature: "",
          accountNumberUsed: "",
          sequenceUsed: "",
          simulatedMarketId: market.conditionId,
          eventId: current.id,
          eventTitle: current.title,
          marketLabel: market.label,
          side,
          shares: quote.shares,
          avgPrice: quote.displayPrice,
          cost: Math.round(quote.shares * quote.displayPrice * 100) / 100,
          payout: quote.payout,
          at: new Date().toISOString(),
        };
        setPositions((prev) => {
          const nextPositions = [position, ...prev];
          writePositions(nextPositions);
          return nextPositions;
        });
        notify(`Paper ${side === "yes" ? "YES" : "NO"} $${stake} on ${market.label}. See Positions.`);
        flyOut(side);
        return;
      }
      const id = (attempt.current += 1);
      const stale = () => id !== attempt.current;
      setSigning({ side, stake });
      try {
        const active = connection ?? (await connect());
        if (!active || stale()) return;
        const result = await executePrediction({
          connection: active,
          event: { id: current.id, title: current.title },
          market,
          side,
          stake,
        });
        if (result.status === "simulated" || result.status === "live") {
          setPositions((prev) => {
            const nextPositions = [result.position, ...prev];
            writePositions(nextPositions);
            return nextPositions;
          });
          const sideLabel = side === "yes" ? "YES" : "NO";
          notify(
            result.status === "live"
              ? `$${stake} ${sideLabel} on ${market.label} placed on Injective.`
              : `$${stake} ${sideLabel} on ${market.label} signed in Phantom. Fill simulated.`,
          );
          // Signed after Cancel: keep the position, but the deck may have moved on.
          if (!stale()) flyOut(side);
        } else if (stale()) {
          return;
        } else if (result.status === "unmapped") {
          notify("Not listed on Injective yet. Nothing was signed.");
        } else if (result.status === "invalid") {
          notify(result.reason);
        } else {
          notify(result.message);
        }
      } finally {
        if (!stale()) setSigning(null);
      }
    },
    [connect, connection, current, flyOut, notify],
  );

  const decide = useCallback(
    (decision: PredictionDecision, market: PredictionMarket | null, stake: number) => {
      if (!current || locked) return;
      if (decision === "skip") {
        flyOut("skip");
        return;
      }
      if (!market || !isTradable(market)) {
        notify("No tradable market on this event. Skip it or pick another row.");
        return;
      }
      void placeOrder(decision, market, stake);
    },
    [current, flyOut, locked, notify, placeOrder],
  );

  const onSelect = useCallback((market: PredictionMarket | null) => {
    selectedRef.current = market;
  }, []);

  /* ---------- keyboard: arrows decide, like the swipe ---------- */
  useEffect(() => {
    if (view !== "deck" || flipped || chatOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const onDeck = !target || target === document.body || Boolean(target.closest?.(".pred-card"));
      if (!onDeck || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") decide("yes", selectedRef.current, BUTTON_STAKE);
      else if (event.key === "ArrowRight") decide("no", selectedRef.current, BUTTON_STAKE);
      else if (event.key === "ArrowUp") decide("skip", null, 0);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chatOpen, decide, flipped, view]);

  const total = PREDICTION_EVENTS.length;

  return (
    <div className="perp-screen pred-screen" data-view={view}>
      <div className="perp-chrome">
        <header className="screen-header perp-header">
          <button type="button" className="lb-icon-button" aria-label="Back to lobby" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <h1 className="perp-title">Prediction</h1>
          <span
            className="demo-badge"
            title={PREDICTION_DATA_SOURCE === "seed" ? "Bundled market snapshot" : "Polymarket snapshot"}
          >
            Demo
          </span>
        </header>
        <div className="perp-tabs" role="tablist" aria-label="Prediction arena">
          {(["deck", "positions"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`pred-tab-${id}`}
              aria-selected={view === id}
              aria-controls={view === id ? `pred-panel-${id}` : undefined}
              className="arena-segment"
              aria-current={view === id ? "true" : undefined}
              onClick={() => setView(id)}
            >
              {id === "deck" ? "Deck" : positions.length ? `Positions (${positions.length})` : "Positions"}
            </button>
          ))}
        </div>
      </div>

      <div className="perp-body">
        {view === "deck" ? (
          <div className="perp-deck" role="tabpanel" id="pred-panel-deck" aria-labelledby="pred-tab-deck">
            <p className="perp-deck-count">
              {current ? `Event ${index + 1} of ${total}` : `${total} events reviewed`}
            </p>
            <div className="perp-stage">
              {current ? (
                <>
                  {next ? <div className="perp-stack" aria-hidden="true" /> : null}
                  <EventCard
                    key={current.id}
                    event={current}
                    flipped={flipped}
                    exit={exit}
                    locked={locked}
                    signing={signing}
                    onCancelSigning={cancelSigning}
                    hapticsEnabled={hapticsEnabled}
                    onToggleFlip={() => setFlipped((f) => !f)}
                    onLongPress={() => setChatOpen(true)}
                    onDecision={decide}
                    onSelect={onSelect}
                  />
                </>
              ) : (
                <div className="panel perp-cleared">
                  <p className="perp-cleared-title">All events reviewed</p>
                  <p className="empty-body">You went through every event. Check your Positions or run the deck again.</p>
                  <button type="button" className="text-button perp-pane-action" onClick={() => setIndex(0)}>
                    Start over
                  </button>
                </div>
              )}
            </div>

          </div>
        ) : (
          <div className="perp-pane" role="tabpanel" id="pred-panel-positions" aria-labelledby="pred-tab-positions">
            {positions.length ? (
              <PositionsList positions={positions} />
            ) : (
              <div className="panel">
                <p className="empty-title">No positions yet</p>
                <p className="empty-body">Swipe on an event and approve in Phantom to sign your first order.</p>
                <button type="button" className="text-button perp-pane-action" onClick={() => setView("deck")}>
                  Open the deck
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
          subject="this event"
          subtitle={current.title}
          intro={`Let's talk about "${current.title}". Ask what the odds imply, what could move them, or how it resolves.`}
          prompts={["What do the odds imply?", "What could flip this market?", "How does it resolve?"]}
          request={{ card: { arena: "prediction", id: current.id } }}
          onClose={() => setChatOpen(false)}
        />
      ) : null}
    </div>
  );
}
