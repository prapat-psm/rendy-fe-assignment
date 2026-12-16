import { useState } from "react";
import { AddressListCard } from "./AddressListCard";

export function AddressesPage() {
  const [count, setCount] = useState<number | null>(null);
  return (
    <div className="page">
      <div className="page__header">
        <h1>Addresses</h1>
        {count !== null ? <span className="muted">{count === 1 ? "1 saved address" : `${count} saved addresses`}</span> : null}
      </div>
      <p className="muted">Renters see the city of your default address. The full address is shared only after a booking is paid.</p>
      <AddressListCard onAddressesLoaded={setCount} />
    </div>
  );
}
