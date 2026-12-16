import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Opt-in dialog behaviour for a ModalPortal. Without it the portal only renders
 * its children into document.body (and optionally locks scroll), exactly as before.
 *
 * Focus is kept inside the dialog: focus that moves to the page is pulled back. Content
 * that must take focus outside it (a popover or date picker portalled elsewhere) needs
 * `data-modal-allow-focus` on its root.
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
  /**
   * Element to focus when the dialog closes. Defaults to whatever had focus when it opened
   * (normally the button that opened it). Use it when that element may be gone by then.
   */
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
  "[contenteditable]:not([contenteditable='false'])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * Elements Tab can reach inside the dialog, in DOM order. Known limits: it does not check
 * CSS visibility (jsdom has no layout), positive tabindex order, or shadow DOM.
 */
function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) =>
      !element.hasAttribute("hidden") &&
      !element.closest("[aria-hidden='true'], [inert]") &&
      !(element.matches("input, select, textarea, button") && element.closest("fieldset[disabled]")),
  );
}

// Open dialogs, innermost last. Only the innermost one handles keys and focus.
const openDialogs: HTMLElement[] = [];

export function ModalPortal({ isOpen, children, lockScroll = true, dialog }: ModalPortalProps) {
  const isDialog = dialog !== undefined;
  const containerRef = useRef<HTMLDivElement>(null);
  // Latest options, read from listeners without re-running the effects.
  const dialogRef = useRef(dialog);
  dialogRef.current = dialog;

  // Remember what had focus before the dialog opened. It is read during the first render
  // that opens the dialog, before React commits it, so children that focus themselves
  // (autoFocus) can't hide it. Only effects change `committedOpenRef` and clear the opener,
  // so a render that React throws away (StrictMode, Suspense, concurrent rendering) can
  // neither skip the capture nor wipe it: the first attempt wins until the dialog closes.
  const openerRef = useRef<HTMLElement | null>(null);
  const committedOpenRef = useRef(false);
  if (isOpen && isDialog && !committedOpenRef.current && openerRef.current === null && typeof document !== "undefined") {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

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

  // Focus can be lost while the dialog is open: browsers drop it to <body> when the focused
  // button becomes disabled (a loading submit). After each render, bring it back in. If
  // nothing inside was focusable then, focus is parked on the wrapper and moved on as soon
  // as something is focusable again (the request finished).
  const parkedRef = useRef(false);
  useEffect(() => {
    const container = containerRef.current;
    if (!isOpen || !isDialog || !container) return;
    if (openDialogs[openDialogs.length - 1] !== container) return;
    const active = document.activeElement;
    const lost = !active || active === document.body;
    const parked = parkedRef.current && active === container;
    if (!lost && !parked) return;

    const focusable = focusableIn(container);
    const preferred = dialogRef.current?.initialFocusRef?.current;
    const target = preferred && focusable.includes(preferred) ? preferred : focusable[0];
    if (target) {
      parkedRef.current = false;
      target.focus();
    } else if (lost) {
      parkedRef.current = true;
      container.focus();
    }
  });

  // An opening render that never committed must not leave its opener behind for the next open.
  useLayoutEffect(() => {
    if (!isOpen) openerRef.current = null;
  }, [isOpen]);

  // Move focus in on open, give it back on close.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!isOpen || !isDialog || !container) return;

    committedOpenRef.current = true;
    openDialogs.push(container);
    if (!container.contains(document.activeElement)) {
      const target = dialogRef.current?.initialFocusRef?.current ?? focusableIn(container)[0] ?? container;
      target.focus();
    }

    const opener = openerRef.current;
    return () => {
      committedOpenRef.current = false;
      openerRef.current = null;
      const index = openDialogs.lastIndexOf(container);
      if (index !== -1) openDialogs.splice(index, 1);

      const target = dialogRef.current?.returnFocusRef?.current ?? opener;
      // Only take focus back if it was still in (or lost from) this dialog, so a dialog
      // that opens straight after this one keeps its own focus.
      const active = document.activeElement;
      const focusWasOurs = !active || active === document.body || container.contains(active);
      if (target && target.isConnected && focusWasOurs) target.focus();
    };
  }, [isOpen, isDialog]);

  // Escape, Tab trapping and stray focus. Keys are listened for on the document, so they
  // still work when focus has dropped to <body> (for example when the focused button
  // became disabled).
  useEffect(() => {
    const container = containerRef.current;
    if (!isOpen || !isDialog || !container) return;
    const isTopmost = () => openDialogs[openDialogs.length - 1] === container;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!isTopmost() || event.defaultPrevented) return;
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
      // The dialog moves focus itself, so the Tab order is exactly `focusableIn` in every
      // browser (and in jsdom), not the browser's idea of what is focusable.
      event.preventDefault();
      const index = focusable.indexOf(document.activeElement as HTMLElement);
      const step = event.shiftKey ? -1 : 1;
      const next =
        index === -1
          ? focusable[event.shiftKey ? focusable.length - 1 : 0]
          : focusable[(index + step + focusable.length) % focusable.length];
      next.focus();
    };

    // Focus that lands outside (a click on the page, a script) is pulled back in.
    // Content rendered outside on purpose (a popover, a date picker) opts out with
    // `data-modal-allow-focus` on its root.
    const onFocusIn = (event: FocusEvent) => {
      if (!isTopmost()) return;
      const target = event.target;
      const allowed = target instanceof Element && target.closest("[data-modal-allow-focus]") !== null;
      if (target instanceof Node && !container.contains(target) && !allowed) {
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
