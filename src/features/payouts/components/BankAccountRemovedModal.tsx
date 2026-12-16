import { Button } from "@/components/common/Button";
import { ModalPortal } from "@/components/common/ModalPortal";

interface BankAccountRemovedModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BankAccountRemovedModal({ isOpen, onClose }: BankAccountRemovedModalProps) {
  if (!isOpen) return null;

  return (
    <ModalPortal isOpen={isOpen}>
      <div className="modal-overlay">
        <div className="modal modal--centered">
          <span className="modal__icon" aria-hidden="true">✓</span>
          <h2 className="modal__title">Bank account removed</h2>
          <p className="muted">We won't send payouts to it any more.</p>
          <Button size="l" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </ModalPortal>
  );
}
