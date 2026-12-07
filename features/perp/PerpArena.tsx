"use client";

import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  closeDerivativePosition,
  placeDerivativeMarketOrder,
  type DerivativePosition,
  type OrderSide,
} from "@/lib/injective-client";
import {
  STORAGE_KEYS,
  hasPhantom,
  isPerpPaper,
  newId,
  perpDemoMark,
  perpPaperPnl,
  readList,
  writeList,
  type PerpPaperPosition,
} from "@/lib/paper-trades";
import { PerpPaperPositions } from "./components/PerpPaperPositions";
import { SignalCard } from "./components/SignalCard";
import { SignalChatSheet } from "./components/SignalChatSheet";
import { PerpPositions, positionKey } from "./components/PerpPositions";
import { PerpSetup } from "./components/PerpSetup";
import { TradeConfirmSheet } from "./components/TradeConfirmSheet";
import { usePerpPositions, usePhantomWallet, useSignalDeck } from "./hooks/usePerpData";
import {
  MAX_LEVERAGE,
  MAX_NOTIONAL_CAP,
  MIN_NOTIONAL,
  formatNotional,
  formatPnl,
  shortAddress,
  type SwipeDecision,
} from "./lib/perpMath";
import "./perp.css";

type PerpView = "deck" | "positions" | "setup";
const VIEWS: { id: PerpView; label: string }[] = [
  { id: "deck", label: "Deck" },
  { id: "positions", label: "Positions" },
  { id: "setup", label: "Setup" },
];

const SETUP_STORAGE_KEY = "alphaswipe.perp.setup.v1";
type SetupPrefs = { maxNotional: number; leverage: number };
const DEFAULT_SETUP: SetupPrefs = { maxNotional: 100, leverage: 3 };

function readSetup(): SetupPrefs {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETUP_STORAGE_KEY) ?? "null") as Partial<SetupPrefs> | null;
    const maxNotional = Number(raw?.maxNotional);
    const leverage = Number(raw?.leverage);
    return {
      maxNotional:
        maxNotional >= MIN_NOTIONAL && maxNotional <= MAX_NOTIONAL_CAP ? Math.round(maxNotional) : DEFAULT_SETUP.maxNotional,
      leverage: leverage >= 1 && leverage <= MAX_LEVERAGE ? Math.round(leverage) : DEFAULT_SETUP.leverage,
    };
  } catch {
    return DEFAULT_SETUP;
  }
}

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

interface PerpArenaProps {
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  onBack: () => void;
}

/**
 * The Perp arena: headline cards you swipe right to go long or left to go
 * short on Injective Mainnet. Every order passes the in-app confirmation and
 * then Phantom's own approval.
 */
export function PerpArena({ reducedMotion, hapticsEnabled, onBack }: PerpArenaProps) {
  const [view, setView] = useState<PerpView>("deck");
  const [setup, setSetup] = useState<SetupPrefs>(readSetup);
  const updateSetup = (patch: Partial<SetupPrefs>) =>
    setSetup((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage can be unavailable; the setting still applies for this visit.
      }
      return next;
    });

  /* ---------- toast ---------- */
  const [toast, setToast] = useState("");
  const toastTimer = useRef(0);
  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  /* ---------- data ---------- */
  const wallet = usePhantomWallet(notify);
  const positions = usePerpPositions(wallet.address, view === "positions", wallet.generation);
  const deck = useSignalDeck();
  const current = deck.current;

  /* ---------- deck state ---------- */
  const [flipped, setFlipped] = useState(false);
  const [exit, setExit] = useState<SwipeDecision | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [pending, setPending] = useState<{ side: OrderSide; notional: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [closingKey, setClosingKey] = useState("");
  const exitTimer = useRef(0);

  /* ---------- paper trading (no Phantom installed) ---------- */
  const [paper, setPaper] = useState<PerpPaperPosition[]>([]);
  const [phantomInstalled, setPhantomInstalled] = useState(true);
  useEffect(() => {
    // Read after mount so server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPaper(readList(STORAGE_KEYS.perp, isPerpPaper));
    setPhantomInstalled(hasPhantom());
  }, []);
  const paperMode = !wallet.address && !phantomInstalled;
  const savePaper = (next: PerpPaperPosition[]) => {
    setPaper(next);
    writeList(STORAGE_KEYS.perp, next);
  };
  const closePaper = (position: PerpPaperPosition, mark: number) => {
    savePaper(paper.filter((p) => p.id !== position.id));
    notify(`Paper closed ${position.symbol} at ${formatPnl(perpPaperPnl(position, mark))}`);
  };

  useEffect(
    () => () => {
      window.clearTimeout(exitTimer.current);
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const flyOut = useCallback(
    (decision: SwipeDecision) => {
      setExit(decision);
      exitTimer.current = window.setTimeout(
        () => {
          setFlipped(false);
          setExit(null);
          deck.advance();
        },
        reducedMotion ? 160 : 340,
      );
    },
    [deck, reducedMotion],
  );

  const decide = useCallback(
    (decision: SwipeDecision, notional: number) => {
      if (!current || exit || pending || chatOpen) return;
      if (decision === "skip") {
        flyOut("skip");
        return;
      }
      setOrderError("");
      setPending({ side: decision, notional });
    },
    [chatOpen, current, exit, flyOut, pending],
  );

  const confirmOrder = async (notional: number) => {
    if (!current || !pending || submitting) return;
    if (paperMode) {
      const position: PerpPaperPosition = {
        id: newId("perp"),
        symbol: current.marketQuery,
        marketLabel: current.marketLabel,
        side: pending.side,
        notional,
        leverage: setup.leverage,
        entryPrice: perpDemoMark(current.marketQuery),
        at: Date.now(),
      };
      savePaper([position, ...paper]);
      setPending(null);
      notify(`Paper ${pending.side === "long" ? "Long" : "Short"} ${current.marketQuery} $${formatNotional(notional)}. See Positions.`);
      flyOut(pending.side);
      return;
    }
    if (!wallet.address) {
      setOrderError("Connect Phantom first.");
      return;
    }
    setSubmitting(true);
    setOrderError("");
    try {
      const result = await placeDerivativeMarketOrder({
        injectiveAddress: wallet.address,
        marketQuery: current.marketQuery,
        side: pending.side,
        notional,
        maxNotional: setup.maxNotional,
        leverage: setup.leverage,
      });
      const sideLabel = pending.side === "long" ? "Long" : "Short";
      setPending(null);
      notify(`${sideLabel} ${result.ticker} for $${formatNotional(result.notional)} sent, tx ${result.txHash.slice(0, 10)}…`);
      flyOut(pending.side);
      void positions.refresh(result.injectiveAddress);
    } catch (error) {
      setOrderError(errorText(error, "Order submission failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const closePosition = async (position: DerivativePosition) => {
    if (!wallet.address || closingKey) return false;
    setClosingKey(positionKey(position));
    try {
      const result = await closeDerivativePosition({
        injectiveAddress: wallet.address,
        marketId: position.marketId,
        subaccountId: position.subaccountId,
        positionSide: position.side,
        quantity: position.quantityText,
      });
      notify(`Close sent, tx ${result.txHash.slice(0, 10)}…`);
      await positions.refresh(result.injectiveAddress);
      return true;
    } catch (error) {
      notify(errorText(error, "Close order failed"));
      return false;
    } finally {
      setClosingKey("");
    }
  };

  /* ---------- keyboard: arrows decide, like the swipe ---------- */
  const sheetOpen = Boolean(pending) || chatOpen;
  useEffect(() => {
    if (view !== "deck" || sheetOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const onDeck = !target || target === document.body || target.classList.contains("sig-card");
      if (!onDeck || event.altKey || event.ctrlKey || event.metaKey) return;
      const map: Record<string, SwipeDecision> = { ArrowRight: "long", ArrowLeft: "short", ArrowUp: "skip" };
      const decision = map[event.key];
      if (!decision) return;
      event.preventDefault();
      decide(decision, MIN_NOTIONAL);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [decide, sheetOpen, view]);

  const locked = Boolean(exit) || sheetOpen;

  return (
    <div className="perp-screen" data-view={view}>
      <div className="perp-chrome" inert={sheetOpen || undefined}>
        <header className="screen-header perp-header">
          <button type="button" className="lb-icon-button" aria-label="Back to lobby" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <h1 className="perp-title">Perp</h1>
          <button
            type="button"
            className="perp-wallet-chip"
            data-connected={wallet.address ? "true" : undefined}
            onClick={() => setView("setup")}
            aria-label={wallet.address ? `Wallet ${wallet.address}, open Setup` : "Connect Phantom in Setup"}
          >
            {wallet.address ? shortAddress(wallet.address) : wallet.busy ? "Connecting" : "Connect"}
          </button>
        </header>

        <div className="perp-tabs" role="tablist" aria-label="Perp arena">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              id={`perp-tab-${v.id}`}
              aria-selected={view === v.id}
              aria-controls={view === v.id ? `perp-panel-${v.id}` : undefined}
              className="arena-segment"
              aria-current={view === v.id ? "true" : undefined}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="perp-body"
        role="tabpanel"
        id={`perp-panel-${view}`}
        aria-labelledby={`perp-tab-${view}`}
        inert={sheetOpen || undefined}
      >
        {view === "deck" ? (
          <div className="perp-deck">
            <p className="perp-deck-count">
              {current ? `Signal ${deck.position + 1} of ${deck.total}` : `${deck.total} signals reviewed`}
            </p>
            <div className="perp-stage">
              {current ? (
                <>
                  {deck.next ? <div className="perp-stack" aria-hidden="true" /> : null}
                  <SignalCard
                    key={current.id}
                    signal={current}
                    flipped={flipped}
                    exit={exit}
                    locked={locked}
                    maxNotional={setup.maxNotional}
                    hapticsEnabled={hapticsEnabled}
                    onToggleFlip={() => setFlipped((f) => !f)}
                    onDecision={decide}
                    onLongPress={() => setChatOpen(true)}
                  />
                </>
              ) : (
                <div className="panel perp-cleared">
                  <p className="perp-cleared-title">Deck cleared</p>
                  <p className="empty-body">You went through every signal. Run the deck again for another pass.</p>
                  <button type="button" className="text-button perp-pane-action" onClick={deck.restart}>
                    Run it again
                  </button>
                </div>
              )}
            </div>

          </div>
        ) : view === "positions" ? (
          <>
          {paper.length ? (
            <div className="perp-pane">
              <PerpPaperPositions positions={paper} onClose={closePaper} />
            </div>
          ) : null}
          {paperMode && paper.length ? null : (
          <PerpPositions
            connected={Boolean(wallet.address)}
            positions={positions}
            closingKey={closingKey}
            onRefresh={() => void positions.refresh()}
            onClose={closePosition}
            onOpenSetup={() => setView("setup")}
            onOpenDeck={() => setView("deck")}
          />
          )}
          </>
        ) : (
          <PerpSetup
            connection={wallet.connection}
            walletBusy={wallet.busy}
            maxNotional={setup.maxNotional}
            leverage={setup.leverage}
            onConnect={() => void wallet.connect()}
            onDisconnect={() => void wallet.disconnect()}
            onMaxNotional={(maxNotional) => updateSetup({ maxNotional })}
            onLeverage={(leverage) => updateSetup({ leverage })}
          />
        )}
      </div>

      <p className="perp-toast" role="status" aria-live="polite" data-visible={toast ? "true" : undefined}>
        {toast}
      </p>

      {pending && current ? (
        <TradeConfirmSheet
          key={`${current.id}-${pending.side}`}
          signal={current}
          side={pending.side}
          initialNotional={pending.notional}
          maxNotional={setup.maxNotional}
          leverage={setup.leverage}
          connected={Boolean(wallet.address)}
          paper={paperMode}
          walletBusy={wallet.busy}
          submitting={submitting}
          error={orderError}
          onConnect={() => void wallet.connect()}
          onConfirm={(notional) => void confirmOrder(notional)}
          onCancel={() => {
            if (!submitting) setPending(null);
          }}
        />
      ) : null}

      {chatOpen && current ? <SignalChatSheet signal={current} onClose={() => setChatOpen(false)} /> : null}
    </div>
  );
}
