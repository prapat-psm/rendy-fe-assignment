import React, { useEffect, useRef, useState } from "react";
import { isApiError } from "@/api";
import type { Address, AddressKind } from "@/api";
import { ModalPortal } from "@/components/common/ModalPortal";
import { useToast } from "@/components/common/Toast";
import { cn } from "@/lib/cn";
import { useAddresses, useDeleteAddress, useSetDefaultAddress } from "./hooks";
import "./AddressListCard.css";

const KIND_LABELS: Record<AddressKind, string> = {
  home: "Home",
  work: "Work",
  other: "Other",
};

const CONFLICT_MESSAGE = "This address was changed somewhere else. We've refreshed it, please try again.";

const isConflict = (error: unknown) => isApiError(error) && error.status === "CONFLICT";

const addressName = (address: Address) => address.label || KIND_LABELS[address.kind];

interface AddressListCardProps {
  onAddressesLoaded?: (count: number) => void;
  /** Called once the first address load finishes (success or error). */
  onInitialLoadSettled?: () => void;
}

export const AddressListCard: React.FC<AddressListCardProps> = ({ onAddressesLoaded, onInitialLoadSettled }) => {
  const toast = useToast();
  const addressesQuery = useAddresses();
  const setDefault = useSetDefaultAddress();
  const remove = useDeleteAddress();
  const [error, setError] = useState<string | null>(null);
  const [pendingDeleteAddress, setPendingDeleteAddress] = useState<Address | null>(null);
  // The row's Delete button that opened the dialog, so focus can go back to it.
  const deleteOpener = useRef<HTMLElement | null>(null);

  const addresses = addressesQuery.data;
  const busy = setDefault.isPending || remove.isPending;

  useEffect(() => {
    if (addresses) onAddressesLoaded?.(addresses.length);
  }, [addresses, onAddressesLoaded]);

  const initialLoadReported = useRef(false);
  useEffect(() => {
    if (addressesQuery.isPending || initialLoadReported.current) return;
    initialLoadReported.current = true;
    onInitialLoadSettled?.();
  }, [addressesQuery.isPending, onInitialLoadSettled]);

  const handleSetDefault = (address: Address) => {
    if (address.isDefault || busy) return;
    setError(null);
    setDefault.mutate(address, {
      onError: (err) => setError(isConflict(err) ? CONFLICT_MESSAGE : "We couldn't change your default address."),
    });
  };

  const closeDeleteDialog = () => {
    if (!remove.isPending) setPendingDeleteAddress(null);
  };

  const confirmDelete = () => {
    if (!pendingDeleteAddress) return;
    setError(null);
    remove.mutate(pendingDeleteAddress, {
      onSuccess: () => toast.success("Address deleted"),
      onError: (err) => setError(isConflict(err) ? CONFLICT_MESSAGE : "We couldn't delete this address."),
      onSettled: () => setPendingDeleteAddress(null),
    });
  };

  // Return focus once the dialog has closed and the row actions are enabled again.
  // TODO(FE-3): move this into ModalPortal's dialog mode; after a successful delete the
  // opener is gone and focus still falls back to the page.
  useEffect(() => {
    if (pendingDeleteAddress || busy || !deleteOpener.current) return;
    if (deleteOpener.current.isConnected) deleteOpener.current.focus();
    deleteOpener.current = null;
  }, [pendingDeleteAddress, busy]);

  useEffect(() => {
    if (!pendingDeleteAddress) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !remove.isPending) setPendingDeleteAddress(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingDeleteAddress, remove.isPending]);

  const renderList = () => {
    if (addressesQuery.isPending) {
      return (
        <p className="muted" role="status" aria-label="Loading addresses">
          Loading addresses…
        </p>
      );
    }
    // A failed background reload keeps the list the user already sees.
    if (!addresses) {
      return (
        <div className="banner banner--danger" role="alert">
          We couldn't load your addresses.{" "}
          <button type="button" className="link-button" onClick={() => void addressesQuery.refetch()}>
            Try again
          </button>
        </div>
      );
    }
    if (addresses.length === 0) return <p className="muted">You haven't saved an address yet.</p>;
    return (
      <ul className="address-grid" aria-label="Saved addresses">
        {addresses.map((address) => {
          const name = addressName(address);
          return (
            <li key={address.id} className={cn("card address-item", address.isDefault && "address-item--default")}>
              <p className="address-item__name">{name}</p>
              <p className="muted">
                {address.recipientName}
                <br />
                {[address.line1, address.line2].filter(Boolean).join(", ")}
                <br />
                {address.city} {address.postalCode}
              </p>
              <div className="row address-item__actions">
                {address.isDefault ? (
                  <span className="status-pill">Default</span>
                ) : (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => handleSetDefault(address)}
                    aria-label={`Use ${name} as default`}
                    aria-busy={setDefault.isPending && setDefault.variables?.id === address.id}
                    disabled={busy}
                  >
                    Use as default
                  </button>
                )}
                <button
                  type="button"
                  className="link-button link-button--danger"
                  onClick={(event) => {
                    deleteOpener.current = event.currentTarget;
                    setPendingDeleteAddress(address);
                  }}
                  aria-label={`Delete ${name}`}
                  disabled={busy}
                >
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="address-card">
      {error && (
        <div className="banner banner--danger" role="alert">
          {error}
        </div>
      )}

      {renderList()}

      <ModalPortal isOpen={Boolean(pendingDeleteAddress)} lockScroll={false}>
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDeleteDialog();
          }}
        >
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="address-delete-title" aria-describedby="address-delete-description">
            <h2 id="address-delete-title" className="modal__title">
              Delete this address?
            </h2>
            <p id="address-delete-description" className="muted">
              You can add it again later.
            </p>
            <div className="modal__footer">
              <button type="button" className="link-button" onClick={closeDeleteDialog} disabled={remove.isPending}>
                Cancel
              </button>
              <button
                type="button"
                className="link-button link-button--danger"
                onClick={confirmDelete}
                disabled={remove.isPending}
                aria-busy={remove.isPending || undefined}
              >
                {remove.isPending ? "Deleting…" : "Delete address"}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
};
