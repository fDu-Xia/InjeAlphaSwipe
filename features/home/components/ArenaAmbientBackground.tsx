import { ARENA_MODES } from "../config/arenaModes";

/**
 * One pre-rendered radial gradient per mode; the carousel cross-fades their
 * opacity every frame from the live position (no per-frame blur or repaint).
 */
export function ArenaAmbientBackground({
  initialModeIndex,
  registerLayer,
}: {
  initialModeIndex: number;
  registerLayer: (modeIndex: number) => (el: HTMLElement | null) => void;
}) {
  return (
    <div className="arena-ambient" aria-hidden="true">
      {ARENA_MODES.map((mode) => (
        <div
          key={mode.id}
          ref={registerLayer(mode.index)}
          className="arena-ambient-layer"
          data-mode={mode.id}
          style={{ opacity: mode.index === initialModeIndex ? 1 : 0 }}
        />
      ))}
    </div>
  );
}
