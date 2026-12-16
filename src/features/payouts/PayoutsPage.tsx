import { useRef, useState } from "react";
import type { BankAccount } from "@/api";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { useToast } from "@/components/common/Toast";
import { useProfile } from "@/features/profile/useProfile";
import { AddBankAccountModal } from "./components/AddBankAccountModal";
import { BankAccountRemovedModal } from "./components/BankAccountRemovedModal";
import { BankAccountRow } from "./components/BankAccountRow";
import { DeleteBankAccountModal } from "./components/DeleteBankAccountModal";
import { useAddBankAccount, useBankAccounts, useRemoveBankAccount } from "./hooks";
import "./payouts.css";

export function PayoutsPage() {
  const accounts = useBankAccounts();
  const profile = useProfile();
  const addAccount = useAddBankAccount();
  const removeAccount = useRemoveBankAccount();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<BankAccount | null>(null);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  const confirmRemoval = () => {
    if (!pendingRemoval) return;
    setRemoveError(null);
    removeAccount.mutate(pendingRemoval.id, {
      onSuccess: () => {
        setPendingRemoval(null);
        setRemovedOpen(true);
      },
      // Shown inside the dialog: a toast outside an aria-modal dialog may never be read out.
      onError: () => setRemoveError("We couldn't remove that account. Try again."),
    });
  };

  return (
    <div className="page">
      <div className="page__header">
        <h1>Payouts</h1>
        <Button ref={addButtonRef} onClick={() => setAdding(true)}>
          Add bank account
        </Button>
      </div>
      {accounts.isPending ? (
        <p className="muted">Loading bank accounts…</p>
      ) : accounts.isError ? (
        <EmptyState title="Bank accounts didn't load" announce action={<Button onClick={() => void accounts.refetch()}>Try again</Button>} />
      ) : accounts.data.length === 0 ? (
        <EmptyState title="No bank account yet" description="Add one to get paid when people rent your things." />
      ) : (
        <ul className="stack" aria-label="Bank accounts">
          {accounts.data.map((account) => (
            <BankAccountRow key={account.id} account={account} onRemove={() => {
                setRemoveError(null);
                setPendingRemoval(account);
              }}
            />
          ))}
        </ul>
      )}

      <AddBankAccountModal
        isOpen={adding}
        onClose={() => setAdding(false)}
        defaultHolderName={profile.data?.displayName}
        onAdd={async (input) => {
          await addAccount.mutateAsync(input);
          toast.success("Bank account added");
        }}
      />
      <DeleteBankAccountModal
        isOpen={pendingRemoval !== null}
        account={pendingRemoval}
        onClose={() => setPendingRemoval(null)}
        onConfirm={confirmRemoval}
        isRemoving={removeAccount.isPending}
        error={removeError}
      />
      <BankAccountRemovedModal isOpen={removedOpen} onClose={() => setRemovedOpen(false)} returnFocusRef={addButtonRef} />
    </div>
  );
}
