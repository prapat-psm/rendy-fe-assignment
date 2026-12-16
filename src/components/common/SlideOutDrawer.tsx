import { useEffect, useId, useRef, type ReactNode } from "react";
import { ModalPortal } from "./ModalPortal";

export interface SlideOutDrawerProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Keep the page scrollable behind the drawer (lists that stay in view). */
  lockScroll?: boolean;
}

/** A panel that slides in from the right. Escape and the backdrop close it. */
export function SlideOutDrawer({ isOpen, title, onClose, children, footer, lockScroll = true }: SlideOutDrawerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (isOpen) panelRef.current?.focus();
  }, [isOpen]);

  return (
    <ModalPortal isOpen={isOpen} lockScroll={lockScroll}>
      <div
        className="drawer-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <aside
          ref={panelRef}
          className="drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              onClose();
            }
          }}
        >
          <header className="drawer__header">
            <h2 id={titleId} className="drawer__title">{title}</h2>
            <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
              ×
            </button>
          </header>
          <div className="drawer__body">{children}</div>
          {footer ? <footer className="drawer__footer">{footer}</footer> : null}
        </aside>
      </div>
    </ModalPortal>
  );
}
