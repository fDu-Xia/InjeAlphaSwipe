import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function ScreenHeader({
  title,
  onBack,
  backLabel = "Back",
  trailing,
}: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  trailing?: ReactNode;
}) {
  return (
    <header className="screen-header">
      {onBack ? (
        <button type="button" className="lb-icon-button" aria-label={backLabel} onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </button>
      ) : (
        <span className="screen-header-spacer" aria-hidden="true" />
      )}
      <h1 className="screen-title">{title}</h1>
      {trailing ?? <span className="screen-header-spacer" aria-hidden="true" />}
    </header>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="lb-empty-state">
      <p className="empty-title">{title}</p>
      <p className="empty-body">{body}</p>
    </div>
  );
}
