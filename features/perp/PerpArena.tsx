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
  openInPhantom,
  phantomBlockedReason,
  isPerpPaper,
  newId,
  perpDemoMark,
  perpPaperPnl,
  readList,
  writeList,
  type PerpPaperPosition,
} from "@/lib/paper-trades";
import { isUserRejectionError, signOrderTicket, signPerpOrder } from "@/lib/wallet-sign";
import { PerpPaperPositions } from "./components/PerpPaperPositions";
import { SignalCard } from "./components/SignalCard";
import { SignalChatSheet } from "./components/SignalChatSheet";
import { PerpPositions, positionKey } from "./components/PerpPositions";
import { PerpSetup } from "./components/PerpSetup";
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

/**
 * How a swipe executes once Phantom is available.
 * - "signed" (default, demo): Phantom signs the Injective order, nothing is broadcast,
 *   and the fill is recorded locally. No funds move.
 * - "live": the signed order is broadcast to Injective Mainnet.
 */
const PERP_EXECUTION = "signed" as "signed" | "live";

interface PerpArenaProps {
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  onBack: () => void;
}

/**
 * The Perp arena: headline cards you swipe right to go long or left to go
 * short. A swipe trades at once: the swipe distance is the size, and Phantom's
 * signature request is the only confirmation.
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
  const [signing, setSigning] = useState<{ side: OrderSide; notional: number } | null>(null);
  const attempt = useRef(0);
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
  const closePaper = async (position: PerpPaperPosition, mark: number) => {
    if (closingKey) return;
    const pnl = formatPnl(perpPaperPnl(position, mark));
    if (position.signature) {
      // A signed position is closed the same way it was opened: Phantom signs, nothing is sent.
      setClosingKey(position.id);
      try {
        const active = wallet.connection ?? (await wallet.connect());
        if (!active) return;
        await signOrderTicket(active, {
          action: `Close ${position.leverage}x perp`,
          market: position.marketLabel,
          side: position.side === "long" ? "Sell (close long)" : "Buy (close short)",
          amountUsd: position.notional,
          price: mark,
        });
      } catch (error) {
        notify(isUserRejectionError(error) ? "Signature rejected. Position kept." : errorText(error, "Close failed"));
        return;
      } finally {
        setClosingKey("");
      }
    }
    setPaper((prev) => {
      const next = prev.filter((p) => p.id !== position.id);
      writeList(STORAGE_KEYS.perp, next);
      return next;
    });
    notify(
      position.signature
        ? `Closed ${position.symbol} at ${pnl}, signed in Phantom. Demo fill.`
        : `Paper closed ${position.symbol} at ${pnl}`,
    );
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

  const recordPosition = useCallback(
    (side: OrderSide, notional: number, signature?: string) => {
      if (!current) return;
      const position: PerpPaperPosition = {
        id: newId("perp"),
        symbol: current.marketQuery,
        marketLabel: current.marketLabel,
        side,
        notional,
        leverage: setup.leverage,
        entryPrice: perpDemoMark(current.marketQuery),
        at: Date.now(),
        ...(signature ? { signature } : {}),
      };
      setPaper((prev) => {
        const next = [position, ...prev];
        writeList(STORAGE_KEYS.perp, next);
        return next;
      });
    },
    [current, setup.leverage],
  );

  const { connection, connect } = wallet;
  const refreshPositions = positions.refresh;
  const execute = useCallback(
    async (side: OrderSide, notional: number) => {
      if (!current) return;
      const sideLabel = side === "long" ? "Long" : "Short";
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
        // Desktop without a wallet: nothing can sign, so record a paper trade.
        recordPosition(side, notional);
        notify(`Paper ${sideLabel} ${current.marketQuery} $${formatNotional(notional)}. See Positions.`);
        flyOut(side);
        return;
      }
      const id = (attempt.current += 1);
      const stale = () => id !== attempt.current;
      setSigning({ side, notional });
      try {
        const active = connection ?? (await connect());
        if (!active || stale()) return;
        if (PERP_EXECUTION === "live") {
          const result = await placeDerivativeMarketOrder({
            injectiveAddress: active.injectiveAddress,
            marketQuery: current.marketQuery,
            side,
            notional,
            maxNotional: setup.maxNotional,
            leverage: setup.leverage,
          });
          notify(`${sideLabel} ${result.ticker} for $${formatNotional(result.notional)} sent, tx ${result.txHash.slice(0, 10)}…`);
          void refreshPositions(result.injectiveAddress);
        } else {
          const signed = await signPerpOrder({
            connection: active,
            marketQuery: current.marketQuery,
            marketLabel: current.marketLabel,
            side,
            notional,
            maxNotional: setup.maxNotional,
            leverage: setup.leverage,
            displayPrice: perpDemoMark(current.marketQuery),
          });
          // Signed after Cancel: the user was told nothing was placed, so drop it.
          if (stale()) return;
          recordPosition(side, signed.notional, signed.signature);
          notify(
            `${sideLabel} ${current.marketQuery} $${formatNotional(signed.notional)} signed in Phantom. Demo fill, not broadcast.`,
          );
        }
        if (!stale()) flyOut(side);
      } catch (error) {
        if (stale()) return;
        notify(isUserRejectionError(error) ? "Signature rejected. Nothing was placed." : errorText(error, "Order failed"));
      } finally {
        if (!stale()) setSigning(null);
      }
    },
    [connect, connection, current, flyOut, notify, recordPosition, refreshPositions, setup.leverage, setup.maxNotional],
  );

  const cancelSigning = () => {
    attempt.current += 1;
    setSigning(null);
    notify("Cancelled. Nothing was placed.");
  };

  const decide = useCallback(
    (decision: SwipeDecision, notional: number) => {
      if (!current || exit || signing || chatOpen) return;
      if (decision === "skip") {
        flyOut("skip");
        return;
      }
      void execute(decision, notional);
    },
    [chatOpen, current, execute, exit, flyOut, signing],
  );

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
  const sheetOpen = chatOpen;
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

  const locked = Boolean(exit) || Boolean(signing) || sheetOpen;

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
            {signing ? (
              <p className="perp-deck-count" role="status">
                Approve the {signing.side === "long" ? "Long" : "Short"} ${formatNotional(signing.notional)} order in
                Phantom.{" "}
                <button type="button" className="text-button" onClick={cancelSigning}>
                  Cancel
                </button>
              </p>
            ) : (
              <p className="perp-deck-count">
                {current ? `Signal ${deck.position + 1} of ${deck.total}` : `${deck.total} signals reviewed`}
              </p>
            )}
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
                  <p className="perp-cleared-title">All signals reviewed</p>
                  <p className="empty-body">You went through every signal. Run the deck again for another pass.</p>
                  <button type="button" className="text-button perp-pane-action" onClick={deck.restart}>
                    Start over
                  </button>
                </div>
              )}
            </div>

          </div>
        ) : view === "positions" ? (
          <>
          {paper.length ? (
            <div className="perp-pane">
              <PerpPaperPositions positions={paper} busyId={closingKey} onClose={(p, mark) => void closePaper(p, mark)} />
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

      {chatOpen && current ? <SignalChatSheet signal={current} onClose={() => setChatOpen(false)} /> : null}
    </div>
  );
}
