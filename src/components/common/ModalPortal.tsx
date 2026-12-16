import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Opt-in dialog behaviour for a ModalPortal. Without it the portal only renders
 * its children into document.body (and optionally locks scroll), exactly as before.
 */
export interface ModalDialogOptions {
  /** Id of the element (usually the visible heading) that names the dialog. */
  labelledBy: string;
  /** Id of an element that describes the dialog, if any. */
  describedBy?: string;
  /** Called on Escape. Leave it out to ignore Escape (for example while saving). */
  onClose?: () => void;
  /** Element to focus when the dialog opens. Defaults to the first focusable element inside. */
  initialFocusRef?: RefObject<HTMLElement>;
  /** Element to focus when the dialog closes, when the opener may be gone by then. */
  returnFocusRef?: RefObject<HTMLElement>;
}

interface ModalPortalProps {
  isOpen: boolean;
  children: ReactNode;
  lockScroll?: boolean;
  /** Turns the portal into an accessible modal dialog. See ModalDialogOptions. */
  dialog?: ModalDialogOptions;
}

const FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => !element.hasAttribute("hidden") && !element.closest("[aria-hidden='true'], [inert]"),
  );
}

export function ModalPortal({ isOpen, children, lockScroll = true, dialog }: ModalPortalProps) {
  const isDialog = dialog !== undefined;
  const containerRef = useRef<HTMLDivElement>(null);
  // Latest options, read from listeners without re-running the effects.
  const dialogRef = useRef(dialog);
  dialogRef.current = dialog;

  useEffect(() => {
    if (!isOpen || !lockScroll) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, lockScroll]);

  // Move focus in on open.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!isOpen || !isDialog || !container) return;
    if (!container.contains(document.activeElement)) {
      const target = dialogRef.current?.initialFocusRef?.current ?? focusableIn(container)[0] ?? container;
      target.focus();
    }
  }, [isOpen, isDialog]);

  // Escape, Tab trapping and stray focus. Keys are listened for on the document, so they
  // still work when focus has dropped to <body> (for example when the focused button
  // became disabled).
  useEffect(() => {
    const container = containerRef.current;
    if (!isOpen || !isDialog || !container) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        const onClose = dialogRef.current?.onClose;
        if (onClose) {
          event.preventDefault();
          onClose();
        }
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = focusableIn(container);
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && container.contains(active);
      if (event.shiftKey && (!inside || active === first || active === container)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    // Focus that lands outside (a click on the page, a script) is pulled back in.
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Node && !container.contains(target)) {
        (focusableIn(container)[0] ?? container).focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [isOpen, isDialog]);

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  if (!dialog) {
    return createPortal(children, document.body);
  }

  return createPortal(
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={dialog.labelledBy}
      aria-describedby={dialog.describedBy}
      tabIndex={-1}
      className="modal-portal-dialog"
    >
      {children}
    </div>,
    document.body,
  );
}
