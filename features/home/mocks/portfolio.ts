import type { PortfolioSummary } from "../types";

export const DEMO_PROFILE = {
  name: "Demo Trader",
  initials: "DT",
  handle: "@demo",
} as const;

export const DEMO_PORTFOLIO: PortfolioSummary = {
  currency: "USD",
  totalEquity: "2486.80",
  dayPnl: "126.40",
  dayPnlPercent: "5.36",
  updatedAt: "2026-12-02T09:30:00.000Z",
  dataMode: "demo",
};

const DEMO_LATENCY_MS = 650;

/**
 * Simulated portfolio request. Real equity / day PnL must come from the
 * backend with a consistent definition — the client never derives them.
 */
export function loadDemoPortfolio(
  options: { fail?: boolean; signal?: AbortSignal } = {},
): Promise<PortfolioSummary> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (options.fail) reject(new Error("Balance service unavailable (simulated)."));
      else resolve({ ...DEMO_PORTFOLIO });
    }, DEMO_LATENCY_MS);
    options.signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}
