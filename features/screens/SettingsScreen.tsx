import type { HomePreferences } from "../home/types";
import { ScreenHeader } from "./ScreenHeader";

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
        <div className="setting-row">
          <div className="setting-text">
            <span className="setting-label">Theme</span>
            <p className="setting-desc">Dark</p>
          </div>
        </div>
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
