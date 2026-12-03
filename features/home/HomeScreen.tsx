"use client";

import { useCallback } from "react";
import { ArenaCarousel } from "./components/ArenaCarousel";
import { ArenaCTA } from "./components/ArenaCTA";
import { ArenaPagination } from "./components/ArenaPagination";
import { HomeHeader } from "./components/HomeHeader";
import { PortfolioSummaryCard } from "./components/PortfolioSummary";
import { ARENA_MODES } from "./config/arenaModes";
import { useArenaCarousel } from "./hooks/useArenaCarousel";
import type { ArenaMode, HomePreferences, PortfolioState, ResolvedTheme } from "./types";

interface HomeScreenProps {
  initialModeIndex: number;
  playIntro: boolean;
  preferences: HomePreferences;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  reducedMotion: boolean;
  portfolio: PortfolioState;
  onModeCommit: (modeIndex: number) => void;
  onEnterArena: (mode: ArenaMode) => void;
  onToggleHidden: () => void;
  onRetryPortfolio: () => void;
  onOpenStats: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
}

export function HomeScreen(props: HomeScreenProps) {
  const { onEnterArena, onModeCommit } = props;
  const carousel = useArenaCarousel({
    initialLogical: props.initialModeIndex,
    reducedMotion: props.reducedMotion,
    hapticsEnabled: props.preferences.hapticsEnabled,
    onCommit: onModeCommit,
  });
  const activeConfig = ARENA_MODES[carousel.activeModeIndex];
  const { canEnter } = carousel;

  // CTA and centre card share one guarded entry: ignored while dragging or
  // settling, so the arena entered always matches the committed centre card.
  const enter = useCallback(() => {
    if (!canEnter()) return;
    onEnterArena(activeConfig.id);
  }, [activeConfig.id, canEnter, onEnterArena]);

  return (
    <div className="home-screen" data-intro={props.playIntro ? "true" : undefined}>
      <div className="home-intro-a">
        <HomeHeader
          theme={props.theme}
          onToggleTheme={props.onToggleTheme}
          onSettings={props.onOpenSettings}
          onProfile={props.onOpenProfile}
        />
        <PortfolioSummaryCard
          state={props.portfolio}
          hidden={props.preferences.hideBalance}
          onToggleHidden={props.onToggleHidden}
          onRetry={props.onRetryPortfolio}
          onOpenStats={props.onOpenStats}
        />
      </div>
      <h1 className="arena-heading">Choose your arena</h1>
      <div className="home-intro-b">
        <ArenaCarousel carousel={carousel} onEnter={enter} />
      </div>
      <ArenaPagination activeModeIndex={carousel.activeModeIndex} onSelect={carousel.selectMode} />
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {`${activeConfig.label}, ${activeConfig.index + 1} of ${ARENA_MODES.length} selected`}
      </p>
      <div className="arena-cta-wrap">
        <ArenaCTA config={activeConfig} onPress={enter} />
      </div>
    </div>
  );
}
