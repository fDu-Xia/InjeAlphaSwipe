"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Bottom sheet dialog. Escape and the backdrop close it unless `locked`
 * (a wallet request is in flight). Focus moves in on open and returns on close.
 */
export function Sheet({
  label,
  locked = false,
  onClose,
  children,
  className = "",
}: {
  label: string;
  locked?: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const lockedRef = useRef(locked);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    lockedRef.current = locked;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const returnTo = document.activeElement as HTMLElement | null;
    const sheet = sheetRef.current;
    const first = sheet?.querySelector<HTMLElement>("[data-autofocus]") ?? sheet;
    first?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !lockedRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !sheet) return;
      // Keep Tab inside the dialog.
      const focusable = Array.from(
        sheet.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
        ),
      );
      if (!focusable.length) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (returnTo?.isConnected) returnTo.focus();
    };
  }, []);

  return (
    <div
      className="lb-sheet-layer"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !lockedRef.current) onClose();
      }}
    >
      <section
        ref={sheetRef}
        className={`lb-sheet ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {children}
      </section>
    </div>
  );
}
