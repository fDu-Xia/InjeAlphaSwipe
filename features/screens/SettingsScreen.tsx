import { useRef, type KeyboardEvent } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { HomePreferences, ThemePreference } from "../home/types";
import { ScreenHeader } from "./ScreenHeader";

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "light", label: "Light", Icon: Sun },
  { value: "system", label: "System", Icon: Monitor },
];

/** A radio group: one tab stop, arrow keys move and select. */
function ThemeChoice({ value, onChange }: { value: ThemePreference; onChange: (value: ThemePreference) => void }) {
  const groupRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const current = THEME_OPTIONS.findIndex((option) => option.value === value);
    const next = (current + step + THEME_OPTIONS.length) % THEME_OPTIONS.length;
    onChange(THEME_OPTIONS[next].value);
    groupRef.current?.querySelectorAll<HTMLButtonElement>("[role=radio]")[next]?.focus();
  };

  return (
    <div className="setting-row setting-row-stack">
      <div className="setting-text">
        <span id="pref-theme" className="setting-label">
          Theme
        </span>
        <p id="pref-theme-desc" className="setting-desc">
          System follows your device&apos;s light or dark setting.
        </p>
      </div>
      <div
        ref={groupRef}
        role="radiogroup"
        aria-labelledby="pref-theme"
        aria-describedby="pref-theme-desc"
        className="theme-choice"
        onKeyDown={onKeyDown}
      >
        {THEME_OPTIONS.map(({ value: option, label, Icon }) => (
          <button
            key={option}
            type="button"
            role="radio"
            className="theme-choice-option"
            aria-checked={value === option}
            tabIndex={value === option ? 0 : -1}
            onClick={() => onChange(option)}
          >
            <Icon aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface SettingsScreenProps {
  preferences: HomePreferences;
  systemReducedMotion: boolean;
  simulateBalanceError: boolean;
  onChange: (patch: Partial<HomePreferences>) => void;
  onSimulateBalanceError: (value: boolean) => void;
  onBack: () => void;
}

function Toggle({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="setting-row">
      <div className="setting-text">
        <label htmlFor={id} className="setting-label">
          {label}
        </label>
        <p id={`${id}-desc`} className="setting-desc">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        className="switch"
        aria-checked={checked}
        aria-describedby={`${id}-desc`}
        onClick={() => onChange(!checked)}
      >
        <span aria-hidden="true" />
      </button>
    </div>
  );
}

export function SettingsScreen(props: SettingsScreenProps) {
  const { preferences, onChange } = props;
  return (
    <div className="tab-screen settings-screen">
      <ScreenHeader title="Settings" onBack={props.onBack} />
      <section className="panel" aria-label="Display and feedback">
        <Toggle
          id="pref-hide-balance"
          label="Balance privacy"
          description="Hide your balance and PnL on Home and Stats."
          checked={preferences.hideBalance}
          onChange={(v) => onChange({ hideBalance: v })}
        />
        <Toggle
          id="pref-haptics"
          label="Haptic feedback"
          description="A light tap when a mode snaps into place (on supported devices)."
          checked={preferences.hapticsEnabled}
          onChange={(v) => onChange({ hapticsEnabled: v })}
        />
        <Toggle
          id="pref-reduce-motion"
          label="Reduce motion"
          description={
            props.systemReducedMotion
              ? "Your device already asks for reduced motion, so it stays on."
              : "Turn off 3D rotation, idle animation and large transitions."
          }
          checked={preferences.motion === "reduced" || props.systemReducedMotion}
          onChange={(v) => onChange({ motion: v ? "reduced" : "system" })}
        />
        <ThemeChoice value={preferences.theme} onChange={(theme) => onChange({ theme })} />
      </section>
      <section className="panel" aria-label="Demo tools">
        <h2 className="panel-title">Demo tools</h2>
        <Toggle
          id="demo-balance-error"
          label="Simulate balance error"
          description="Make the demo balance request fail to preview the error state."
          checked={props.simulateBalanceError}
          onChange={props.onSimulateBalanceError}
        />
      </section>
    </div>
  );
}
