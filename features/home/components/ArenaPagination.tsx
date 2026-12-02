import { ChevronLeft, ChevronRight } from "lucide-react";
import { ARENA_MODES } from "../config/arenaModes";

interface ArenaPaginationProps {
  activeModeIndex: number;
  onSelect: (modeIndex: number) => void;
  onStep: (direction: 1 | -1) => void;
}

export function ArenaPagination({ activeModeIndex, onSelect, onStep }: ArenaPaginationProps) {
  return (
    <div className="arena-pagination">
      <div className="arena-pagination-row">
        <button type="button" className="arena-step" aria-label="Previous mode" onClick={() => onStep(-1)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className="arena-dots" role="group" aria-label="Arena modes">
          {ARENA_MODES.map((mode) => {
            const selected = mode.index === activeModeIndex;
            return (
              <button
                key={mode.id}
                type="button"
                className="arena-dot"
                data-active={selected}
                style={{ ["--accent" as string]: mode.accent }}
                aria-label={`${mode.label}, ${mode.index + 1} of ${ARENA_MODES.length}`}
                aria-current={selected ? "true" : undefined}
                onClick={() => onSelect(mode.index)}
              >
                <span aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <button type="button" className="arena-step" aria-label="Next mode" onClick={() => onStep(1)}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <p className="arena-swipe-hint">Swipe to switch modes</p>
    </div>
  );
}
