import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalPortalProps {
  isOpen: boolean;
  children: ReactNode;
  lockScroll?: boolean;
}

export function ModalPortal({ isOpen, children, lockScroll = true }: ModalPortalProps) {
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

  return createPortal(children, document.body);
}
