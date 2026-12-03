import type { ArenaConfig } from "../types";

export function ArenaCTA({ config, onPress }: { config: ArenaConfig; onPress: () => void }) {
  return (
    <button type="button" className="arena-cta" onClick={onPress}>
      <span>{config.ctaLabel}</span>
    </button>
  );
}
