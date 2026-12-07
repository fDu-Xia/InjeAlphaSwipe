import type { PredictionPosition } from "../types";
import { formatAgo } from "../lib/predictionMath";

const usd = (n: number) => `$${n.toFixed(2)}`;

/**
 * Signed orders and their simulated fills. A simulated position was signed in Phantom
 * but never broadcast, so its market id is Polymarket's, not an Injective one.
 */
export function PositionsList({ positions }: { positions: PredictionPosition[] }) {
  return (
    <ul className="perp-positions">
      {positions.map((p) => (
        <li key={p.id} className="panel perp-position" data-side={p.side === "yes" ? "short" : "long"}>
          <div className="perp-position-head">
            <span className="perp-side">{p.side === "yes" ? "YES" : "NO"}</span>
            <span className="perp-position-name">
              <span className="perp-ticker">{p.marketLabel}</span>
              <span className="perp-lev">
                {p.eventTitle} · {formatAgo(p.at)}
              </span>
            </span>
          </div>
          <p className="pred-badge" data-mode={p.mode}>
            {p.mode === "live"
              ? "Live on Injective"
              : p.mode === "paper"
                ? "Paper trade · no wallet"
                : "Signed · simulated fill"}
          </p>
          <dl className="perp-position-facts">
            <div>
              <dt>Shares</dt>
              <dd>{p.shares}</dd>
            </div>
            <div>
              <dt>Avg price</dt>
              <dd>{usd(p.avgPrice)}</dd>
            </div>
            <div>
              <dt>Cost</dt>
              <dd>{usd(p.cost)}</dd>
            </div>
            <div>
              <dt>Payout if right</dt>
              <dd>{usd(p.payout)}</dd>
            </div>
            {p.mode === "paper" ? null : (
              <>
                <div>
                  <dt>Account number</dt>
                  <dd>{p.accountNumberUsed}</dd>
                </div>
                <div>
                  <dt>Sequence</dt>
                  <dd>{p.sequenceUsed}</dd>
                </div>
              </>
            )}
          </dl>
          {p.mode === "paper" ? null : (
          <dl className="pred-proof">
            <div>
              <dt>Signature</dt>
              <dd title={p.signature}>{p.signature.slice(0, 18)}…</dd>
            </div>
            {p.txHash ? (
              <div>
                <dt>Tx hash</dt>
                <dd title={p.txHash}>{p.txHash.slice(0, 18)}…</dd>
              </div>
            ) : null}
            <div>
              <dt>Simulated market (Polymarket id)</dt>
              <dd title={p.simulatedMarketId}>{p.simulatedMarketId.slice(0, 18)}…</dd>
            </div>
          </dl>
          )}
        </li>
      ))}
    </ul>
  );
}
