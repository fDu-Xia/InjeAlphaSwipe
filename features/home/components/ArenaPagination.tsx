import { ARENA_MODES } from "../config/arenaModes";

interface ArenaPaginationProps {
  activeModeIndex: number;
  onSelect: (modeIndex: number) => void;
}

/** The three arenas by name; the current one is the lit cursor row. */
export function ArenaPagination({ activeModeIndex, onSelect }: ArenaPaginationProps) {
  return (
    <div className="arena-pagination">
      <div className="arena-segments" role="group" aria-label="Arena modes">
        {ARENA_MODES.map((mode) => {
          const selected = mode.index === activeModeIndex;
          return (
            <button
              key={mode.id}
              type="button"
              className="arena-segment"
              aria-label={`${mode.label}, ${mode.index + 1} of ${ARENA_MODES.length}`}
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(mode.index)}
            >
              {mode.label}
            </button>
          );
        })}
      </div>
      <p className="arena-swipe-hint">Swipe to switch modes</p>
    </div>
  );
}
