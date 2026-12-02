"use client";

import { useSyncExternalStore } from "react";
import type { HomePreferences } from "../types";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/** Reduced motion is on if the OS asks for it or the user forced it in Settings. */
export function useReducedMotion(motion: HomePreferences["motion"]): boolean {
  const system = useSystemReducedMotion();
  return motion === "reduced" || system;
}
