"use client";

import { useCallback, useEffect, useState } from "react";
import type { HomePreferences } from "../types";

const STORAGE_KEY = "alphaswipe.lobby.preferences.v1";

export const DEFAULT_PREFERENCES: HomePreferences = {
  hideBalance: false,
  hapticsEnabled: true,
  motion: "system",
};

function readStored(): HomePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<HomePreferences>;
    return {
      hideBalance: typeof parsed.hideBalance === "boolean" ? parsed.hideBalance : DEFAULT_PREFERENCES.hideBalance,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === "boolean" ? parsed.hapticsEnabled : DEFAULT_PREFERENCES.hapticsEnabled,
      motion: parsed.motion === "reduced" ? "reduced" : "system",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/** Local-only display preferences (no account sync in this phase). */
export function usePreferences() {
  const [preferences, setPreferences] = useState<HomePreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Read after mount so SSR markup and the first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreferences(readStored());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Storage may be unavailable (private mode); preferences stay in memory.
    }
  }, [hydrated, preferences]);

  const update = useCallback((patch: Partial<HomePreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  return [preferences, update] as const;
}
