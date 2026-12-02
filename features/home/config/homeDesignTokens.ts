/**
 * Design tokens for the Game Lobby. The same values are mirrored as CSS custom
 * properties in `features/home/lobby.css` (`.lobby { --lb-* }`).
 */
export const homeDesignTokens = {
  color: {
    background: "#09090F",
    surface: "#14141E",
    border: "rgba(255, 255, 255, 0.10)",
    textPrimary: "#F5F5FA",
    textSecondary: "#A4A5B5",
    perpAccent: "#52A8FF",
    predictionAccent: "#A78BFA",
    memeAccent: "#FFB454",
    positive: "#35D7A0",
    negative: "#FF707D",
    neutral: "#8B91A3",
  },
  spacing: [4, 8, 12, 16, 20, 24, 32],
} as const;
