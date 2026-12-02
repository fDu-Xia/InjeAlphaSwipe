"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { ARENA_MODES } from "../config/arenaModes";
import type { useArenaCarousel } from "../hooks/useArenaCarousel";
import { modeIndexOf } from "../lib/carouselMath";
import { ArenaCard, type ArenaCardRole } from "./ArenaCard";

type Carousel = ReturnType<typeof useArenaCarousel>;

/** Logical indices rendered around the window centre (virtual infinite loop). */
const WINDOW = [-2, -1, 0, 1, 2] as const;

interface ArenaCarouselProps {
  carousel: Carousel;
  onEnter: () => void;
}

export function ArenaCarousel({ carousel, onEnter }: ArenaCarouselProps) {
  const { windowCenter, active, modeCount } = carousel;
  const stageRef = useRef<HTMLDivElement>(null);
  const keyboardFocusRef = useRef(false);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    keyboardFocusRef.current = true;
    carousel.step(event.key === "ArrowLeft" ? -1 : 1);
  };

  // The card that held focus slides out (and becomes hidden), which would drop
  // focus to <body>. After a keyboard switch, hand focus to the new centre card.
  useEffect(() => {
    if (!keyboardFocusRef.current) return;
    keyboardFocusRef.current = false;
    stageRef.current?.querySelector<HTMLElement>('.arena-card[data-role="center"]')?.focus();
  }, [active]);

  return (
    <div
      ref={stageRef}
      className="arena-stage"
      role="group"
      aria-roledescription="carousel"
      aria-label="Choose your arena. Use left and right arrow keys to switch modes."
      onPointerDown={carousel.onPointerDown}
      onKeyDown={onKeyDown}
    >
      {WINDOW.map((delta) => {
        const logical = windowCenter + delta;
        const config = ARENA_MODES[modeIndexOf(logical)];
        const offsetFromActive = logical - active;
        const role: ArenaCardRole =
          offsetFromActive === 0 ? "center" : Math.abs(offsetFromActive) === 1 ? "side" : "hidden";
        return (
          <ArenaCard
            key={logical}
            config={config}
            initialOffset={logical - windowCenter}
            role={role}
            modeCount={modeCount}
            uid={`arena-${logical < 0 ? `n${-logical}` : logical}`}
            cardRef={carousel.registerCard(logical)}
            onClick={(event) => {
              if (carousel.shouldIgnoreClick(event)) return;
              if (logical === active) {
                if (carousel.canEnter()) onEnter();
              } else {
                carousel.select(logical);
              }
            }}
          />
        );
      })}
    </div>
  );
}
