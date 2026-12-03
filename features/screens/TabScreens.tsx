import { ChevronRight, ShieldCheck, UserRound } from "lucide-react";
import { formatSignedUsd, formatUsd } from "../home/lib/money";
import { DEMO_PROFILE } from "../home/mocks/portfolio";
import type { PortfolioState } from "../home/types";
import { EmptyState, ScreenHeader } from "./ScreenHeader";

export function PositionsScreen() {
  return (
    <div className="tab-screen">
      <ScreenHeader title="Positions" />
      <section className="panel" aria-labelledby="pos-open">
        <h2 id="pos-open" className="panel-title">Open positions</h2>
        <EmptyState title="No open positions" body="Perp and Meme positions will appear here once trading is live." />
      </section>
      <section className="panel" aria-labelledby="pos-orders">
        <h2 id="pos-orders" className="panel-title">Open orders</h2>
        <EmptyState title="No open orders" body="Pending limit orders will be listed here." />
      </section>
      <section className="panel" aria-labelledby="pos-predictions">
        <h2 id="pos-predictions" className="panel-title">Awaiting settlement</h2>
        <EmptyState title="No predictions awaiting settlement" body="Your YES / NO calls will show here until their events resolve." />
      </section>
    </div>
  );
}

export function StatsScreen({ portfolio, hidden }: { portfolio: PortfolioState; hidden: boolean }) {
  const equity =
    portfolio.status === "ready" ? (hidden ? "••••••" : formatUsd(portfolio.data.totalEquity)) : "—";
  const dayPnl =
    portfolio.status === "ready" ? (hidden ? "••••••" : formatSignedUsd(portfolio.data.dayPnl)) : "—";
  const metrics: { label: string; value: string }[] = [
    { label: "Total balance", value: equity },
    { label: "Today’s PnL", value: dayPnl },
    { label: "Win rate", value: "—" },
    { label: "Max drawdown", value: "—" },
    { label: "Trades", value: "—" },
    { label: "Fees paid", value: "—" },
  ];
  return (
    <div className="tab-screen">
      <ScreenHeader title="Stats" trailing={<span className="demo-badge">Demo</span>} />
      <div className="metric-grid">
        {metrics.map((m) => (
          <div key={m.label} className="metric">
            <span className="metric-label">{m.label}</span>
            <span className="metric-value">{m.value}</span>
          </div>
        ))}
      </div>
      <section className="panel" aria-labelledby="stats-history">
        <h2 id="stats-history" className="panel-title">Trade history</h2>
        <EmptyState title="No trades yet" body="Realised PnL, win rate and drawdown are calculated from settled trades once trading is live." />
      </section>
    </div>
  );
}

export function MeScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <div className="tab-screen">
      <ScreenHeader title="Me" />
      <section className="profile-card">
        <span className="profile-avatar" aria-hidden="true">
          {DEMO_PROFILE.initials}
        </span>
        <div>
          <p className="profile-name">{DEMO_PROFILE.name}</p>
          <p className="profile-handle">
            <span>{DEMO_PROFILE.handle}</span>
            <span className="demo-badge">Demo</span>
          </p>
        </div>
      </section>
      <nav className="list-group" aria-label="Account">
        <button type="button" className="list-row" onClick={onOpenSettings}>
          <span>Settings</span>
          <ChevronRight aria-hidden="true" />
        </button>
        <div className="list-row" aria-disabled="true">
          <span>
            <UserRound aria-hidden="true" /> Profile
          </span>
          <span className="list-meta">Coming soon</span>
        </div>
        <div className="list-row" aria-disabled="true">
          <span>
            <ShieldCheck aria-hidden="true" /> Account &amp; security
          </span>
          <span className="list-meta">Coming soon</span>
        </div>
      </nav>
    </div>
  );
}
