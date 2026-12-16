import type { BankAccount } from "@/api";
import { Button } from "@/components/common/Button";

export function BankAccountRow({ account, onRemove }: { account: BankAccount; onRemove: () => void }) {
  return (
    <li className="card bank-row">
      <div>
        <p className="bank-row__name">{account.bankName}</p>
        <p className="muted">
          {account.holderName} · •••• {account.accountNumberLast4}
        </p>
      </div>
      {account.isDefault ? <span className="status-pill">Default</span> : null}
      <Button variant="ghost" onClick={onRemove} aria-label={`Remove ${account.bankName} account ending ${account.accountNumberLast4}`}>
        Remove
      </Button>
    </li>
  );
}
