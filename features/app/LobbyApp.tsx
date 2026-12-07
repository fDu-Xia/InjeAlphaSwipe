"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { HomeScreen } from "../home/HomeScreen";
import { getArenaConfig } from "../home/config/arenaModes";
import { usePreferences } from "../home/hooks/usePreferences";
import { useReducedMotion, useSystemReducedMotion } from "../home/hooks/useReducedMotion";
import { useTheme } from "../home/hooks/useTheme";
import { loadDemoPortfolio } from "../home/mocks/portfolio";
import type { ArenaMode, PortfolioState } from "../home/types";
import { MemeArena } from "../meme/MemeArena";
import { PerpArena } from "../perp/PerpArena";
import { PredictionArena } from "../prediction/PredictionArena";
import { ArenaPlaceholder } from "../screens/ArenaPlaceholder";
import { SettingsScreen } from "../screens/SettingsScreen";
import { MeScreen, PositionsScreen, StatsScreen } from "../screens/TabScreens";
import { BottomNav } from "./BottomNav";
import { HOME_ROUTE, isTabRoute, parseHash, routeToHash, type Route, type TabName } from "./routes";
import "../home/lobby.css";
import "../home/neon.css";

/* ---------- hash router (history-backed so browser / Android back works) ---------- */

const routeListeners = new Set<() => void>();

function subscribeRoute(listener: () => void) {
  routeListeners.add(listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    routeListeners.delete(listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

const getHash = () => window.location.hash;
const getServerHash = () => "#/";

function historyDepth(): number {
  const state = window.history.state as { lobbyDepth?: number } | null;
  return typeof state?.lobbyDepth === "number" ? state.lobbyDepth : 0;
}

function writeRoute(route: Route, replace: boolean) {
  const hash = routeToHash(route);
  if (replace) {
    window.history.replaceState({ ...window.history.state, lobbyDepth: historyDepth() }, "", hash);
  } else {
    window.history.pushState({ lobbyDepth: historyDepth() + 1 }, "", hash);
  }
  routeListeners.forEach((listener) => listener());
}

/* ---------- page visibility (pauses idle animation) ---------- */

function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

export function LobbyApp() {
  const hash = useSyncExternalStore(subscribeRoute, getHash, getServerHash);
  const route = parseHash(hash);
  const pageHidden = useSyncExternalStore(subscribeVisibility, () => document.hidden, () => false);

  const [preferences, updatePreferences, preferencesReady] = usePreferences();
  const reducedMotion = useReducedMotion(preferences.motion);
  const systemReducedMotion = useSystemReducedMotion();
  const theme = useTheme(preferences.theme, preferencesReady);

  // Selected mode lives above HomeScreen so returning from an arena restores it.
  const [homeModeIndex, setHomeModeIndex] = useState(0);
  const [introPlayed, setIntroPlayed] = useState(false);
  const navigatingRef = useRef(false);

  // A deep link straight into an arena should return to that arena's card.
  const arenaMode = route.name === "arena" ? route.mode : null;
  const [lastArena, setLastArena] = useState<ArenaMode | null>(null);
  if (arenaMode && arenaMode !== lastArena) {
    setLastArena(arenaMode);
    setHomeModeIndex(getArenaConfig(arenaMode).index);
  }

  // The full entrance plays once; returning to Home doesn't replay it.
  if (route.name !== "home" && !introPlayed) setIntroPlayed(true);

  useEffect(() => {
    if (route.name !== "arena") navigatingRef.current = false;
    document.querySelector(".lobby-main")?.scrollTo({ top: 0 });
  }, [route.name]);

  /* ---------- portfolio (demo data) ---------- */
  const [portfolio, setPortfolio] = useState<PortfolioState>({ status: "loading" });
  const [simulateBalanceError, setSimulateBalanceError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadDemoPortfolio({ fail: simulateBalanceError, signal: controller.signal })
      .then((data) => setPortfolio({ status: "ready", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPortfolio({
          status: "error",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      });
    return () => controller.abort();
  }, [reloadKey, simulateBalanceError]);

  const reloadPortfolio = useCallback(() => {
    setPortfolio({ status: "loading" });
    setReloadKey((k) => k + 1);
  }, []);

  // Re-sync when the app returns to the foreground.
  const wasHiddenRef = useRef(false);
  useEffect(() => {
    if (pageHidden) wasHiddenRef.current = true;
    else if (wasHiddenRef.current) {
      wasHiddenRef.current = false;
      reloadPortfolio();
    }
  }, [pageHidden, reloadPortfolio]);

  /* ---------- navigation ---------- */
  const navigate = useCallback((next: Route, replace = false) => writeRoute(next, replace), []);

  const back = useCallback(() => {
    if (historyDepth() > 0) window.history.back();
    else writeRoute(HOME_ROUTE, true);
  }, []);

  const selectTab = useCallback((tab: TabName) => navigate({ name: tab }, true), [navigate]);
  const openSettings = useCallback(() => navigate({ name: "settings" }), [navigate]);

  const enterArena = useCallback(
    (mode: ArenaMode) => {
      if (navigatingRef.current) return; // one navigation per press, no duplicate pages
      navigatingRef.current = true;
      try {
        navigate({ name: "arena", mode });
      } catch {
        navigatingRef.current = false;
      }
    },
    [navigate],
  );

  return (
    <div
      className="lobby"
      data-motion={reducedMotion ? "reduced" : "full"}
      data-paused={pageHidden ? "true" : undefined}
    >
      {/* React hoists this into <head>; the faces only load where the lobby renders. */}
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* App Router, not pages/_document: React 19 hoists this stylesheet link into <head>. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Bungee&family=Chivo:wght@400;700;900&family=Silkscreen:wght@400&display=swap"
        precedence="default"
      />
      <div className="lobby-column">
        <main className="lobby-main" data-route={route.name}>
          {route.name === "home" ? (
            <HomeScreen
              key="home"
              initialModeIndex={homeModeIndex}
              playIntro={!introPlayed}
              preferences={preferences}
              theme={theme}
              onToggleTheme={() => updatePreferences({ theme: theme === "dark" ? "light" : "dark" })}
              reducedMotion={reducedMotion}
              portfolio={portfolio}
              onModeCommit={setHomeModeIndex}
              onEnterArena={enterArena}
              onToggleHidden={() => updatePreferences({ hideBalance: !preferences.hideBalance })}
              onRetryPortfolio={reloadPortfolio}
              onOpenStats={() => selectTab("stats")}
              onOpenSettings={openSettings}
              onOpenProfile={() => selectTab("me")}
            />
          ) : route.name === "arena" && route.mode === "perp" ? (
            <PerpArena
              key="perp"
              reducedMotion={reducedMotion}
              hapticsEnabled={preferences.hapticsEnabled}
              onBack={back}
            />
          ) : route.name === "arena" && route.mode === "prediction" ? (
            <PredictionArena
              key="prediction"
              reducedMotion={reducedMotion}
              hapticsEnabled={preferences.hapticsEnabled}
              onBack={back}
            />
          ) : route.name === "arena" && route.mode === "meme" ? (
            <MemeArena
              key="meme"
              reducedMotion={reducedMotion}
              hapticsEnabled={preferences.hapticsEnabled}
              onBack={back}
            />
          ) : route.name === "arena" ? (
            <ArenaPlaceholder key={route.mode} mode={route.mode} onBack={back} />
          ) : route.name === "positions" ? (
            <PositionsScreen />
          ) : route.name === "stats" ? (
            <StatsScreen portfolio={portfolio} hidden={preferences.hideBalance} />
          ) : route.name === "me" ? (
            <MeScreen onOpenSettings={openSettings} />
          ) : (
            <SettingsScreen
              preferences={preferences}
              systemReducedMotion={systemReducedMotion}
              simulateBalanceError={simulateBalanceError}
              onChange={updatePreferences}
              onSimulateBalanceError={(value) => {
                setSimulateBalanceError(value);
                setPortfolio({ status: "loading" });
              }}
              onBack={back}
            />
          )}
        </main>
        {isTabRoute(route) ? <BottomNav current={route.name} onSelect={selectTab} /> : null}
      </div>
    </div>
  );
}
