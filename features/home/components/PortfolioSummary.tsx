import { ArrowUpRight, Eye, EyeOff, Minus, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { directionOf, formatSignedPercent, formatSignedUsd, formatUsd } from "../lib/money";
import type { PortfolioState } from "../types";

interface PortfolioSummaryProps {
  state: PortfolioState;
  hidden: boolean;
  onToggleHidden: () => void;
  onRetry: () => void;
  onOpenStats: () => void;
}

const HIDDEN_MASK = "••••••";

export function PortfolioSummaryCard({ state, hidden, onToggleHidden, onRetry, onOpenStats }: PortfolioSummaryProps) {
  const isDemo = state.status === "ready" ? state.data.dataMode === "demo" : true;

  return (
    <section className="portfolio" aria-label="Portfolio overview">
      <div className="portfolio-top">
        <span className="portfolio-label">TOTAL BALANCE</span>
        {isDemo ? (
          <span className="demo-badge" title="Simulated data — not a real account">
            DEMO
          </span>
        ) : null}
        <button
          type="button"
          className="lb-icon-button portfolio-eye"
          aria-label={hidden ? "Show balance" : "Hide balance"}
          aria-pressed={hidden}
          onClick={onToggleHidden}
        >
          {hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>

      {state.status === "loading" ? (
        <div className="portfolio-body" aria-busy="true" aria-label="Loading balance">
          <span className="skeleton skeleton-amount" />
          <span className="skeleton skeleton-line" />
        </div>
      ) : state.status === "error" ? (
        <div className="portfolio-body portfolio-error" role="alert">
          <span className="portfolio-error-text">Couldn’t load your balance.</span>
          <button type="button" className="text-button" onClick={onRetry}>
            <RefreshCw aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : (
        <PortfolioValues state={state} hidden={hidden} onOpenStats={onOpenStats} />
      )}
    </section>
  );
}

function PortfolioValues({
  state,
  hidden,
  onOpenStats,
}: {
  state: Extract<PortfolioState, { status: "ready" }>;
  hidden: boolean;
  onOpenStats: () => void;
}) {
  const { data } = state;
  const direction = directionOf(data.dayPnl);
  const DirectionIcon = direction === "up" ? TrendingUp : direction === "down" ? TrendingDown : Minus;
  const pnlText =
    data.dayPnl == null
      ? "— today"
      : `${formatSignedUsd(data.dayPnl)} (${formatSignedPercent(data.dayPnlPercent)}) today`;
  const accessibleLabel = hidden
    ? "Balance hidden. Open stats."
    : `Total balance ${formatUsd(data.totalEquity)}, ${pnlText}. Open stats.`;

  return (
    <button type="button" className="portfolio-body portfolio-link" aria-label={accessibleLabel} onClick={onOpenStats}>
      <span className="portfolio-amount" aria-hidden="true">
        {hidden ? HIDDEN_MASK : formatUsd(data.totalEquity)}
      </span>
      <span className="portfolio-pnl" data-direction={hidden ? "unknown" : direction} aria-hidden="true">
        {hidden ? (
          <span>{HIDDEN_MASK} today</span>
        ) : (
          <>
            <DirectionIcon />
            <span>{pnlText}</span>
          </>
        )}
      </span>
      <span className="portfolio-go" aria-hidden="true">
        <ArrowUpRight />
      </span>
    </button>
  );
}
