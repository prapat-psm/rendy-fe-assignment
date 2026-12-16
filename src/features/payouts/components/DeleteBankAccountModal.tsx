import { useId, useRef } from "react";
import type { BankAccount } from "@/api";
import { Button } from "@/components/common/Button";
import { ModalPortal } from "@/components/common/ModalPortal";

interface DeleteBankAccountModalProps {
  isOpen: boolean;
  account: BankAccount | null;
  onClose: () => void;
  onConfirm: () => void;
  isRemoving?: boolean;
  /** Why the last removal failed, shown inside the dialog where screen readers can reach it. */
  error?: string | null;
}

export function DeleteBankAccountModal({ isOpen, account, onClose, onConfirm, isRemoving = false, error = null }: DeleteBankAccountModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  if (!isOpen) return null;

  return (
    <ModalPortal
      isOpen={isOpen}
      // Focus starts on Cancel so Enter never removes an account by accident.
      // While the removal runs it can't be dismissed: Escape is ignored and Cancel/Close are disabled.
      dialog={{ labelledBy: titleId, describedBy: descriptionId, onClose: isRemoving ? undefined : onClose, initialFocusRef: cancelRef }}
    >
      <div className="modal-overlay">
        <div className="modal">
          <div className="modal__header">
            <h2 id={titleId} className="modal__title">
              Remove this bank account?
            </h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close" disabled={isRemoving}>
              ×
            </button>
          </div>
          <p id={descriptionId} className="muted">
            Payouts to {account ? `${account.bankName} ending ${account.accountNumberLast4}` : "this account"} will stop. You can add it again
            later.
          </p>
          {error ? (
            <p className="field__error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="modal__footer">
            <Button ref={cancelRef} variant="secondary" size="m" onClick={onClose} disabled={isRemoving}>
              Cancel
            </Button>
            <Button variant="destructive" size="m" onClick={onConfirm} loading={isRemoving}>
              Remove account
            </Button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
