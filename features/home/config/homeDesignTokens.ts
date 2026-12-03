/**
 * TypeScript mirror of the Arcade theme tokens in `features/home/tokens.css`.
 * CSS is the source of truth; this exists for code that needs a value (tests,
 * canvas, meta theme-color). One accent across all three arenas: the theme
 * allows ember to lead and acid to answer, never a per-mode hue.
 */
export const homeDesignTokens = {
  color: {
    paper: "oklch(14% 0.04 312)",
    paper2: "oklch(18.5% 0.042 312)",
    ink: "oklch(95% 0.014 315)",
    muted: "oklch(71% 0.024 315)",
    rule: "oklch(34% 0.05 312)",
    accent: "oklch(66% 0.215 40)",
    accent2: "oklch(88% 0.195 115)",
    success: "oklch(76% 0.13 150)",
    error: "oklch(72% 0.15 27)",
  },
  /** `:root[data-theme="light"]` overrides; accents keep their fills, text uses the deeper pair. */
  colorLight: {
    paper: "oklch(97% 0.014 90)",
    paper2: "oklch(93.5% 0.02 88)",
    ink: "oklch(22% 0.06 312)",
    muted: "oklch(47% 0.04 312)",
    rule: "oklch(80% 0.035 312)",
    accent: "oklch(66% 0.215 40)",
    accent2: "oklch(88% 0.195 115)",
    accentText: "oklch(54% 0.2 38)",
    accent2Text: "oklch(48% 0.13 135)",
    success: "oklch(50% 0.14 150)",
    error: "oklch(53% 0.2 27)",
  },
  spacing: [2, 4, 8, 12, 16, 24, 40, 64],
} as const;
