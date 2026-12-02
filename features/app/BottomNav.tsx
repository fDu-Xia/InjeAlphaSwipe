import { ChartColumn, House, Layers, UserRound } from "lucide-react";
import type { TabName } from "./routes";

const ITEMS = [
  { name: "home", label: "Home", Icon: House },
  { name: "positions", label: "Positions", Icon: Layers },
  { name: "stats", label: "Stats", Icon: ChartColumn },
  { name: "me", label: "Me", Icon: UserRound },
] as const;

export function BottomNav({ current, onSelect }: { current: TabName; onSelect: (tab: TabName) => void }) {
  return (
    <nav className="lb-bottom-nav" aria-label="Main">
      {ITEMS.map(({ name, label, Icon }) => (
        <button
          key={name}
          type="button"
          className="lb-bottom-nav-item"
          aria-current={current === name ? "page" : undefined}
          onClick={() => onSelect(name)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
