import { useEffect, useId, useRef, useState } from "react";
import { isApiError, type NewBankAccount } from "@/api";
import { BANK_NAMES } from "@/api/banks";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { ModalPortal } from "@/components/common/ModalPortal";

interface AddBankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (input: NewBankAccount) => Promise<void>;
  defaultHolderName?: string;
}

const digitsOnly = (value: string) => value.replace(/\D/g, "");

export function AddBankAccountModal({ isOpen, onClose, onAdd, defaultHolderName = "" }: AddBankAccountModalProps) {
  const [bankCode, setBankCode] = useState("");
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [accountNumber, setAccountNumber] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const bankSelectRef = useRef<HTMLSelectElement>(null);

  // Each time the modal opens it starts empty.
  useEffect(() => {
    if (!isOpen) return;
    setBankCode("");
    setHolderName(defaultHolderName);
    setAccountNumber("");
    setError(null);
  }, [isOpen, defaultHolderName]);

  const handleSubmit = async () => {
    if (!bankCode) return setError("Choose a bank");
    if (digitsOnly(accountNumber).length < 10) return setError("Account numbers have 10 to 12 digits");
    setIsSaving(true);
    setError(null);
    try {
      await onAdd({ bankCode, holderName, accountNumber: digitsOnly(accountNumber) });
      onClose();
    } catch (caught) {
      setError(isApiError(caught) ? caught.message : "We couldn't add this account. Try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ModalPortal
      isOpen={isOpen}
      // Escape is ignored while saving, like the disabled Cancel button.
      dialog={{ labelledBy: titleId, onClose: isSaving ? undefined : onClose, initialFocusRef: bankSelectRef }}
    >
      <div className="modal-overlay">
        <div className="modal">
          <div className="modal__header">
            <h2 id={titleId} className="modal__title">
              Add a bank account
            </h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close" disabled={isSaving}>
              ×
            </button>
          </div>
          <p className="muted">Payouts arrive two working days after a rental ends.</p>
          <div className="field">
            <label className="field__label" htmlFor="bank-code">
              Bank
            </label>
            <select ref={bankSelectRef} id="bank-code" className="select" value={bankCode} onChange={(event) => setBankCode(event.target.value)}>
              <option value="">Choose a bank</option>
              {Object.entries(BANK_NAMES).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <Input label="Account holder" value={holderName} onChange={(event) => setHolderName(event.target.value)} autoComplete="name" />
          <Input
            label="Account number"
            inputMode="numeric"
            value={accountNumber}
            onChange={(event) => setAccountNumber(event.target.value)}
            hint="10 to 12 digits, no spaces"
          />
          {error ? <p className="field__error" role="alert">{error}</p> : null}
          <div className="modal__footer">
            <Button variant="secondary" size="m" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button size="m" onClick={() => void handleSubmit()} loading={isSaving}>
              Add account
            </Button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
