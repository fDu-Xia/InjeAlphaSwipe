export type ArenaMode = "perp" | "prediction" | "meme";

export interface ArenaConfig {
  id: ArenaMode;
  index: number;
  label: string;
  headline: string;
  description: string;
  accent: string;
  leftAction: "SHORT" | "NO" | "YES" | "PASS";
  rightAction: "LONG" | "YES" | "NO" | "BUY";
  ctaLabel: string;
  artwork: "candles" | "probability-orb" | "meme-planet";
}

export interface PortfolioSummary {
  currency: "USD";
  /** Decimal string — never do float arithmetic on money. */
  totalEquity: string;
  dayPnl: string | null;
  dayPnlPercent: string | null;
  /** ISO 8601 */
  updatedAt: string;
  dataMode: "demo" | "live";
}

export interface HomePreferences {
  hideBalance: boolean;
  hapticsEnabled: boolean;
  motion: "system" | "reduced";
  /** "system" follows the OS light/dark setting. */
  theme: ThemePreference;
}

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export interface EventPreview {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  modes: ArenaMode[];
  symbols: string[];
  isDemo: boolean;
}

export type PortfolioState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: PortfolioSummary };
