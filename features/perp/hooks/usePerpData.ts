"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NEWS_ITEMS, type NewsItem } from "@/app/news-data";
import {
  connectPhantomWallet,
  disconnectPhantomWallet,
  fetchDerivativePositions,
  restorePhantomWallet,
  watchPhantomWallet,
  type DerivativePosition,
  type PhantomWalletConnection,
} from "@/lib/injective-client";
import { POSITION_REFRESH_MS } from "../lib/perpMath";

/** Older builds kept a raw key here. It is only ever deleted, never read. */
const LEGACY_PRIVATE_KEY_STORAGE_KEY = "alphaswipe.injectivePrivateKey";

function clearLegacyStoredPrivateKey() {
  try {
    window.localStorage.removeItem(LEGACY_PRIVATE_KEY_STORAGE_KEY);
  } catch {
    // Restricted storage modes: nothing to clear.
  }
}

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/* ------------------------------------------------------------ wallet */

/**
 * Phantom only exposes the public address; every order and close is approved
 * in the wallet. AlphaSwipe never asks for or stores a key or seed phrase.
 */
export function usePhantomWallet(notify: (message: string) => void) {
  const [connection, setConnection] = useState<PhantomWalletConnection | null>(null);
  // Only user-started connect/disconnect is "busy". The silent restore below can
  // wait forever when Phantom isn't installed, so it must never block Connect.
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let stop: () => void = () => {};
    clearLegacyStoredPrivateKey();
    void restorePhantomWallet()
      .then((restored) => {
        if (!cancelled && restored) setConnection((current) => current ?? restored);
      })
      .catch(() => undefined);
    void watchPhantomWallet((next) => {
      if (cancelled) return;
      setConnection(next);
      setGeneration((g) => g + 1);
    })
      .then((unwatch) => {
        if (cancelled) unwatch();
        else stop = unwatch;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      const next = await connectPhantomWallet();
      setConnection(next);
      setGeneration((g) => g + 1);
      notify("Phantom connected");
      return next;
    } catch (error) {
      notify(errorText(error, "Could not connect Phantom"));
      return null;
    } finally {
      setBusy(false);
    }
  }, [notify]);

  const disconnect = useCallback(async () => {
    setBusy(true);
    try {
      await disconnectPhantomWallet();
      setConnection(null);
      setGeneration((g) => g + 1);
      notify("Phantom disconnected");
    } catch (error) {
      notify(errorText(error, "Could not disconnect Phantom"));
    } finally {
      setBusy(false);
    }
  }, [notify]);

  return { connection, address: connection?.injectiveAddress ?? "", busy, generation, connect, disconnect };
}

/* ------------------------------------------------------------ positions */

export type PositionsState = {
  items: DerivativePosition[];
  busy: boolean;
  error: string;
  updatedAt: number;
};

const EMPTY_POSITIONS: PositionsState = { items: [], busy: false, error: "", updatedAt: 0 };

/** Live Injective positions; polls every 10s only while `active` and connected. */
export function usePerpPositions(address: string, active: boolean, walletGeneration: number) {
  const [state, setState] = useState<PositionsState>(EMPTY_POSITIONS);
  const inFlightRef = useRef(false);

  // A different wallet never shows the previous wallet's positions.
  const [seenGeneration, setSeenGeneration] = useState(walletGeneration);
  if (seenGeneration !== walletGeneration) {
    setSeenGeneration(walletGeneration);
    setState(EMPTY_POSITIONS);
  }

  const refresh = useCallback(
    async (target = address) => {
      if (!target || inFlightRef.current) return;
      inFlightRef.current = true;
      setState((s) => ({ ...s, busy: true, error: "" }));
      try {
        const items = await fetchDerivativePositions(target);
        setState({ items, busy: false, error: "", updatedAt: Date.now() });
      } catch (error) {
        setState((s) => ({ ...s, busy: false, error: errorText(error, "Failed to load positions") }));
      } finally {
        inFlightRef.current = false;
      }
    },
    [address],
  );

  useEffect(() => {
    if (!active || !address) return;
    void refresh(address);
    const id = window.setInterval(() => void refresh(address), POSITION_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [active, address, refresh]);

  return { ...state, refresh };
}

/* ------------------------------------------------------------ signal deck */

function hasCompleteResearch(signal: NewsItem) {
  const a = signal.analysis;
  return Boolean(
    a?.macro &&
      a.industry?.summary &&
      a.fundamentals?.overview &&
      a.fundamentals.recentMarket &&
      a.fundamentals.recentEarnings,
  );
}

/** Bundled signals first paint; the research-v2 feed replaces them when complete. */
export function useSignalDeck() {
  const [signals, setSignals] = useState<NewsItem[]>(NEWS_ITEMS);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/signals?schema=research-v2", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Signal refresh failed");
        return response.json() as Promise<{ schemaVersion?: number; signals?: NewsItem[] }>;
      })
      .then((payload) => {
        if (payload.schemaVersion === 2 && payload.signals?.length && payload.signals.every(hasCompleteResearch)) {
          setSignals(payload.signals);
          setIndex(0);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return {
    current: signals[index] ?? null,
    next: signals[index + 1] ?? null,
    position: index,
    total: signals.length,
    advance: () => setIndex((i) => i + 1),
    restart: () => setIndex(0),
  };
}
