import type { BankAccount } from "@/api";
import { ModalPortal } from "@/components/common/ModalPortal";
import { cn } from "@/lib/cn";

interface DeleteBankAccountModalProps {
  isOpen: boolean;
  account: BankAccount | null;
  onClose: () => void;
  onConfirm: () => void;
  isRemoving?: boolean;
}

const footerButtonClassName = "modal-btn";

export function DeleteBankAccountModal({ isOpen, account, onClose, onConfirm, isRemoving = false }: DeleteBankAccountModalProps) {
  if (!isOpen) return null;

  return (
    <ModalPortal isOpen={isOpen}>
      <div className="modal-overlay">
        <div role="dialog" className="modal">
          <div className="modal__header">
            <h2 className="modal__title">Remove this bank account?</h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
          <p className="muted">
            Payouts to {account ? `${account.bankName} ending ${account.accountNumberLast4}` : "this account"} will stop. You can add it again
            later.
          </p>
          <div className="modal__footer">
            <button type="button" className={cn(footerButtonClassName, "modal-btn--secondary")} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className={cn(footerButtonClassName, "modal-btn--danger")} onClick={onConfirm} disabled={isRemoving}>
              {isRemoving ? "Removing…" : "Remove account"}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
