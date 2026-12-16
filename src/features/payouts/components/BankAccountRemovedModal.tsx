import { useId, type RefObject } from "react";
import { Button } from "@/components/common/Button";
import { ModalPortal } from "@/components/common/ModalPortal";

interface BankAccountRemovedModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Where focus goes on close. The Remove button that led here is gone by then. */
  returnFocusRef?: RefObject<HTMLElement>;
}

export function BankAccountRemovedModal({ isOpen, onClose, returnFocusRef }: BankAccountRemovedModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  if (!isOpen) return null;

  return (
    <ModalPortal isOpen={isOpen} dialog={{ labelledBy: titleId, describedBy: descriptionId, onClose, returnFocusRef }}>
      <div className="modal-overlay">
        <div className="modal modal--centered">
          <span className="modal__icon" aria-hidden="true">✓</span>
          <h2 id={titleId} className="modal__title">
            Bank account removed
          </h2>
          <p id={descriptionId} className="muted">
            We won't send payouts to it any more.
          </p>
          <Button size="l" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </ModalPortal>
  );
}
