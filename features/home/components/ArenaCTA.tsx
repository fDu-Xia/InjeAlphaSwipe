import { ArrowRight } from "lucide-react";
import type { ArenaConfig } from "../types";

export function ArenaCTA({ config, onPress }: { config: ArenaConfig; onPress: () => void }) {
  return (
    <button
      type="button"
      className="arena-cta"
      style={{ ["--accent" as string]: config.accent }}
      onClick={onPress}
    >
      <span>{config.ctaLabel}</span>
      <ArrowRight aria-hidden="true" />
    </button>
  );
}
