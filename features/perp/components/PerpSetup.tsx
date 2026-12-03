"use client";

import { ExternalLink, LoaderCircle } from "lucide-react";
import type { PhantomWalletConnection } from "@/lib/injective-client";
import { MAX_LEVERAGE, MAX_NOTIONAL_CAP, MIN_NOTIONAL } from "../lib/perpMath";

interface PerpSetupProps {
  connection: PhantomWalletConnection | null;
  walletBusy: boolean;
  maxNotional: number;
  leverage: number;
  onConnect: () => void;
  onDisconnect: () => void;
  onMaxNotional: (value: number) => void;
  onLeverage: (value: number) => void;
}

/** Wallet, network and swipe sizing for the Perp arena. */
export function PerpSetup({
  connection,
  walletBusy,
  maxNotional,
  leverage,
  onConnect,
  onDisconnect,
  onMaxNotional,
  onLeverage,
}: PerpSetupProps) {
  return (
    <div className="perp-pane">
      <section className="panel" aria-labelledby="perp-wallet-title">
        <h2 className="panel-title" id="perp-wallet-title">
          Phantom wallet
        </h2>
        {connection ? (
          <>
            <p className="perp-wallet-state" data-state="on">
              Connected on Ethereum Mainnet
            </p>
            <dl className="perp-address">
              <dt>Injective trading address</dt>
              <dd>{connection.injectiveAddress}</dd>
              <dt>Ethereum signer address</dt>
              <dd>{connection.ethereumAddress}</dd>
            </dl>
            <button type="button" className="text-button perp-pane-action" disabled={walletBusy} onClick={onDisconnect}>
              {walletBusy ? "Disconnecting" : "Disconnect Phantom"}
            </button>
          </>
        ) : (
          <>
            <p className="perp-wallet-state">Not connected</p>
            <button type="button" className="ticket-go perp-connect" disabled={walletBusy} onClick={onConnect}>
              {walletBusy ? <LoaderCircle className="spin" aria-hidden="true" /> : null}
              {walletBusy ? "Connecting" : "Connect Phantom"}
            </button>
            <a className="perp-link" href="https://phantom.com/download" target="_blank" rel="noreferrer">
              Get Phantom <ExternalLink aria-hidden="true" />
            </a>
          </>
        )}
        <p className="perp-fine">
          AlphaSwipe never asks for or stores a private key or seed phrase. Phantom shares the public address and asks
          you to approve every transaction.
        </p>
      </section>

      <section className="panel" aria-labelledby="perp-network-title">
        <h2 className="panel-title" id="perp-network-title">
          Execution network
        </h2>
        <p className="perp-network">
          Injective Mainnet <span className="perp-chain">injective-1</span>
        </p>
        <p className="perp-fine">Orders use Injective’s exchange module and real funds.</p>
      </section>

      <section className="panel" aria-labelledby="perp-size-title">
        <h2 className="panel-title" id="perp-size-title">
          Swipe size
        </h2>
        <label className="perp-range">
          <span className="perp-range-top">
            <span>Max notional</span>
            <span className="perp-range-figure">${maxNotional}</span>
          </span>
          <input
            type="range"
            min={MIN_NOTIONAL}
            max={MAX_NOTIONAL_CAP}
            step="1"
            value={maxNotional}
            onChange={(event) => onMaxNotional(Number(event.target.value))}
          />
          <span className="perp-fine">A short swipe trades $1. A full swipe trades this cap.</span>
        </label>
        <label className="perp-range">
          <span className="perp-range-top">
            <span>Leverage</span>
            <span className="perp-range-figure">{leverage}×</span>
          </span>
          <input
            type="range"
            min="1"
            max={MAX_LEVERAGE}
            step="1"
            value={leverage}
            onChange={(event) => onLeverage(Number(event.target.value))}
          />
        </label>
      </section>

      <p className="perp-fine perp-disclaimer">
        Phantom guards the signing step, but an approved Mainnet order still uses real funds. Check the market, side,
        size and leverage before you sign. News and AI replies are research prompts, not financial advice.
      </p>
    </div>
  );
}
