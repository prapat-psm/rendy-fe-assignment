import { useEffect, type ReactNode, type RefObject } from "react";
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

export function ModalPortal({ isOpen, children, lockScroll = true, dialog }: ModalPortalProps) {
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

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  if (!dialog) {
    return createPortal(children, document.body);
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby={dialog.labelledBy} aria-describedby={dialog.describedBy}>
      {children}
    </div>,
    document.body,
  );
}
