"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  DRAG_SPACING_RATIO,
  MODE_COUNT,
  SETTLE,
  ambientOpacity,
  cardTransformCss,
  dragPosition,
  easeOutBack,
  easeOutCubic,
  getCardTransform,
  getTargetPosition,
  modeIndexOf,
  nearestLogicalFor,
  resolveAxis,
  velocityFromSamples,
  type Axis,
} from "../lib/carouselMath";

/**
 * Carousel state machine (spec §9.1):
 *   idle ──pan──▶ dragging ──release/cancel──▶ settling ──complete──▶ idle(commit)
 *   idle ──side card / dot / arrow──▶ settling
 * A new drag or selection during `settling` interrupts it; the last operation wins.
 */
export type CarouselPhase = "idle" | "dragging" | "settling";

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  startPosition: number;
  /** Logical index the gesture is relative to (one card max per gesture). */
  base: number;
  axis: Axis;
  samples: { t: number; x: number }[];
  /** The press interrupted an in-flight settle. */
  interrupted: boolean;
}

export interface UseArenaCarouselOptions {
  initialLogical: number;
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  onCommit?: (modeIndex: number) => void;
}

const FALLBACK_CARD_WIDTH = 280;

export function useArenaCarousel(options: UseArenaCarouselOptions) {
  const { initialLogical } = options;
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  // Continuous logical position — the single source of truth for every frame.
  const positionRef = useRef(initialLogical);
  const settledRef = useRef(initialLogical);
  const targetRef = useRef(initialLogical);
  const phaseRef = useRef<CarouselPhase>("idle");

  // React state only changes at window shifts and commits, never per frame.
  const [windowCenter, setWindowCenter] = useState(initialLogical);
  const windowCenterRef = useRef(initialLogical);
  const [active, setActive] = useState(initialLogical);

  const cardsRef = useRef(new Map<number, HTMLElement>());
  const ambientRef = useRef<(HTMLElement | null)[]>([]);
  const applyFrameRef = useRef(0);
  const animFrameRef = useRef(0);
  const dragRef = useRef<DragState | null>(null);
  const pointersRef = useRef(new Set<number>());
  const suppressClickRef = useRef(false);

  const apply = useCallback(() => {
    applyFrameRef.current = 0;
    const position = positionRef.current;
    const reduced = optionsRef.current.reducedMotion;
    cardsRef.current.forEach((el, logical) => {
      const t = getCardTransform(logical - position, reduced);
      el.style.transform = cardTransformCss(t);
      el.style.opacity = t.opacity.toFixed(3);
      el.style.zIndex = String(t.zIndex);
      el.style.pointerEvents = t.interactive ? "auto" : "none";
      el.style.visibility = t.opacity < 0.01 ? "hidden" : "visible";
    });
    ambientRef.current.forEach((el, modeIndex) => {
      if (el) el.style.opacity = ambientOpacity(position, modeIndex).toFixed(3);
    });
    const center = Math.round(position);
    if (center !== windowCenterRef.current) {
      windowCenterRef.current = center;
      setWindowCenter(center);
    }
  }, []);

  const scheduleApply = useCallback(() => {
    if (!applyFrameRef.current) applyFrameRef.current = requestAnimationFrame(apply);
  }, [apply]);

  const stopAnimation = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = 0;
  }, []);

  const commit = useCallback((logical: number) => {
    const previous = settledRef.current;
    settledRef.current = logical;
    targetRef.current = logical;
    phaseRef.current = "idle";
    setActive(logical);
    const opts = optionsRef.current;
    if (modeIndexOf(previous) !== modeIndexOf(logical)) {
      if (opts.hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(8);
        } catch {
          // Haptics are best effort.
        }
      }
    }
    opts.onCommit?.(modeIndexOf(logical));
  }, []);

  const settleTo = useCallback(
    (target: number, instant = false) => {
      stopAnimation();
      targetRef.current = target;
      const from = positionRef.current;
      const reduced = optionsRef.current.reducedMotion;
      if (instant || Math.abs(target - from) < 0.0005 || document.hidden) {
        positionRef.current = target;
        apply();
        commit(target);
        return;
      }
      phaseRef.current = "settling";
      const duration = reduced ? SETTLE.reducedDurationMs : SETTLE.durationMs;
      let start = -1;
      const step = (now: number) => {
        if (start < 0) start = now;
        const t = Math.min(1, (now - start) / duration);
        const eased = reduced ? easeOutCubic(t) : easeOutBack(t);
        positionRef.current = from + (target - from) * eased;
        apply();
        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = 0;
          positionRef.current = target;
          apply();
          commit(target);
        }
      };
      animFrameRef.current = requestAnimationFrame(step);
    },
    [apply, commit, stopAnimation],
  );

  const cardWidth = useCallback(() => {
    const first = cardsRef.current.values().next().value as HTMLElement | undefined;
    return first?.offsetWidth || FALLBACK_CARD_WIDTH;
  }, []);

  /** End the current gesture without navigating; return to a legal resting state. */
  const abortGesture = useCallback(
    (instant = false) => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (drag && (drag.axis === "horizontal" || drag.interrupted)) {
        suppressClickRef.current = true;
        settleTo(drag.base, instant);
      }
    },
    [settleTo],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pointersRef.current.add(event.pointerId);
      if (pointersRef.current.size > 1) {
        // Multi-touch: abandon the gesture; nothing else happens until all fingers lift.
        abortGesture();
        return;
      }
      const interrupted = phaseRef.current === "settling";
      if (interrupted) {
        stopAnimation();
        phaseRef.current = "dragging";
      }
      suppressClickRef.current = interrupted;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startPosition: positionRef.current,
        base: targetRef.current,
        axis: "pending",
        samples: [{ t: event.timeStamp, x: event.clientX }],
        interrupted,
      };
    },
    [abortGesture, stopAnimation],
  );

  // Move/up/cancel are observed on window so a gesture that leaves the carousel
  // still ends cleanly.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (drag.axis === "pending") {
        const axis = resolveAxis(dx, dy);
        if (axis === "pending") return;
        if (axis === "vertical") {
          // Yield to the page's vertical scroll.
          dragRef.current = null;
          if (drag.interrupted) settleTo(drag.base);
          return;
        }
        drag.axis = "horizontal";
        phaseRef.current = "dragging";
        suppressClickRef.current = true;
      }
      drag.samples.push({ t: event.timeStamp, x: event.clientX });
      if (drag.samples.length > 12) drag.samples.shift();
      positionRef.current = dragPosition(
        drag.startPosition,
        drag.base,
        dx,
        cardWidth() * DRAG_SPACING_RATIO,
      );
      scheduleApply();
    };

    const onUp = (event: PointerEvent) => {
      pointersRef.current.delete(event.pointerId);
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      if (drag.axis === "horizontal") {
        drag.samples.push({ t: event.timeStamp, x: event.clientX });
        const vx = velocityFromSamples(drag.samples);
        const dx = event.clientX - drag.startX;
        settleTo(getTargetPosition(drag.base, dx, vx, cardWidth()));
      } else if (drag.interrupted) {
        settleTo(drag.base);
      }
    };

    const onCancel = (event: PointerEvent) => {
      pointersRef.current.delete(event.pointerId);
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      abortGesture();
    };

    const onBlur = () => {
      pointersRef.current.clear();
      abortGesture(true);
      if (phaseRef.current === "settling") settleTo(targetRef.current, true);
    };

    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [abortGesture, cardWidth, scheduleApply, settleTo]);

  // Cancel any frame work on unmount.
  useEffect(
    () => () => {
      stopAnimation();
      if (applyFrameRef.current) cancelAnimationFrame(applyFrameRef.current);
    },
    [stopAnimation],
  );

  // After any render (window shift, commit, preference change) restyle every
  // card before paint from the same position, overriding render-time styles.
  useLayoutEffect(() => {
    apply();
  });

  const select = useCallback(
    (logical: number) => {
      if (dragRef.current?.axis === "horizontal") return;
      settleTo(logical);
    },
    [settleTo],
  );

  const step = useCallback((direction: 1 | -1) => select(targetRef.current + direction), [select]);

  const selectMode = useCallback(
    (modeIndex: number) => select(nearestLogicalFor(targetRef.current, modeIndex)),
    [select],
  );

  /** Mode navigation is only allowed at rest so the CTA always matches the centre card. */
  const canEnter = useCallback(
    () => phaseRef.current === "idle" && dragRef.current?.axis !== "horizontal",
    [],
  );

  /**
   * True if this click is the tail of a drag and must be ignored.
   * Keyboard activations (detail === 0) are never suppressed.
   */
  const shouldIgnoreClick = useCallback((event: ReactMouseEvent) => {
    if (event.detail === 0) return false;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return true;
    }
    return false;
  }, []);

  const registerCard = useCallback(
    (logical: number) => (el: HTMLElement | null) => {
      if (el) cardsRef.current.set(logical, el);
      else cardsRef.current.delete(logical);
    },
    [],
  );

  const registerAmbient = useCallback(
    (modeIndex: number) => (el: HTMLElement | null) => {
      ambientRef.current[modeIndex] = el;
    },
    [],
  );

  return {
    windowCenter,
    active,
    activeModeIndex: modeIndexOf(active),
    modeCount: MODE_COUNT,
    onPointerDown,
    registerCard,
    registerAmbient,
    select,
    step,
    selectMode,
    canEnter,
    shouldIgnoreClick,
  };
}
