"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { ResolvedTheme, ThemePreference } from "../types";

const QUERY = "(prefers-color-scheme: light)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useSystemTheme(): ResolvedTheme {
  return useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(QUERY).matches ? "light" : "dark"),
    () => "dark",
  );
}

/**
 * Resolves the preference against the OS and writes it to <html data-theme>,
 * where tokens.css picks it up. Waits for stored preferences to load, so the
 * value the pre-paint script set isn't overwritten by the default first.
 */
export function useTheme(preference: ThemePreference, ready: boolean): ResolvedTheme {
  const system = useSystemTheme();
  const resolved = preference === "system" ? system : preference;

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = resolved;
  }, [ready, resolved]);

  return resolved;
}
