import React, { useEffect, useState } from "react";
import { isApiError, useApi } from "@/api";
import type { Address } from "@/api";
import { ModalPortal } from "@/components/common/ModalPortal";
import { useToast } from "@/components/common/Toast";
import { cn } from "@/lib/cn";
import "./AddressListCard.css";

const CONFLICT_MESSAGE = "This address was changed somewhere else. We've refreshed it, please try again.";

const isConflict = (err: unknown) => isApiError(err) && err.status === "CONFLICT";

const KIND_LABELS: Record<string, string> = {
  home: "Home",
  work: "Work",
  other: "Other",
};

interface AddressListCardProps {
  onAddressesLoaded?: (count: number) => void;
  /** Called once the first address load finishes (success or error). */
  onInitialLoadSettled?: () => void;
}

export const AddressListCard: React.FC<AddressListCardProps> = ({ onAddressesLoaded, onInitialLoadSettled }) => {
  const api = useApi();
  const toast = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  // Start as loading: the list is fetched on mount, and rendering the empty
  // state first made the section flash "no addresses" before the data.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingDeleteAddress, setPendingDeleteAddress] = useState<Address | null>(null);
  const [settingDefaultAddressId, setSettingDefaultAddressId] = useState<string | null>(null);
  const [initialLoadSettled, setInitialLoadSettled] = useState(false);

  useEffect(() => {
    loadAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAddresses = async ({ showLoading = true, quiet = false }: { showLoading?: boolean; quiet?: boolean } = {}) => {
    try {
      if (showLoading) setLoading(true);
      if (!quiet) {
        setError(null);
        setLoadFailed(false);
      }
      const data: any = await api.listAddresses();
      const items = data || [];
      const sorted = [...items].sort((a: any, b: any) => {
        if (a.isDefault && !b.isDefault) return -1;
        if (!a.isDefault && b.isDefault) return 1;
        return 0;
      });
      setAddresses(sorted);
      onAddressesLoaded?.(sorted.length);
    } catch (err: any) {
      if (err?.status === "NOT_FOUND") {
        setAddresses([]);
        onAddressesLoaded?.(0);
      } else if (!quiet) {
        console.error("Error loading addresses:", err);
        setLoadFailed(true);
      }
    } finally {
      if (showLoading) setLoading(false);
      if (!initialLoadSettled) {
        setInitialLoadSettled(true);
        onInitialLoadSettled?.();
      }
    }
  };

  const handleSetDefault = async (address: Address) => {
    if (address.isDefault || settingDefaultAddressId) return;

    const previousAddresses = addresses;
    const optimisticAddresses = addresses.map((item) => ({ ...item, isDefault: item.id === address.id }));

    setError(null);
    setSettingDefaultAddressId(address.id);
    try {
      setAddresses(
        optimisticAddresses.sort((a: any, b: any) => {
          if (a.isDefault && !b.isDefault) return -1;
          if (!a.isDefault && b.isDefault) return 1;
          return 0;
        }),
      );
      await api.updateAddress(
        address.id,
        {
          kind: address.kind,
          label: address.label ?? null,
          recipientName: address.recipientName,
          line1: address.line1,
          line2: address.line2 ?? null,
          city: address.city,
          postalCode: address.postalCode,
          isDefault: true,
        },
        address.version,
      );
    } catch (err: any) {
      setAddresses(previousAddresses);
      if (isConflict(err)) {
        setError(CONFLICT_MESSAGE);
        await loadAddresses({ showLoading: false, quiet: true });
      } else {
        setError(err?.message || "We couldn't change your default address");
      }
      setSettingDefaultAddressId(null);
      return;
    }
    // The change is saved. A failed reload must not undo it on screen.
    await loadAddresses({ showLoading: false, quiet: true });
    setSettingDefaultAddressId(null);
  };

  useEffect(() => {
    if (!pendingDeleteAddress) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
        event.preventDefault();
        setPendingDeleteAddress(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingDeleteAddress, deleting]);

  const confirmDelete = async () => {
    const address = pendingDeleteAddress;
    if (!address) return;
    await handleDelete(address.id);
    setPendingDeleteAddress(null);
  };

  const handleDelete = async (addressId: string) => {
    try {
      setError(null);
      setDeleting(true);
      const address: any = addresses.find((item) => item.id === addressId);
      await api.deleteAddress(addressId, address.version);
    } catch (err) {
      console.error("Failed to delete address", err);
      if (isConflict(err)) {
        setError(CONFLICT_MESSAGE);
        await loadAddresses({ showLoading: false, quiet: true });
      } else {
        setError("We couldn't delete this address");
      }
      setDeleting(false);
      return;
    }
    // The address is gone on the server. Show that even if the reload fails.
    const remaining = addresses.filter((item) => item.id !== addressId);
    setAddresses(remaining);
    onAddressesLoaded?.(remaining.length);
    toast.success("Address deleted");
    await loadAddresses({ showLoading: false, quiet: true });
    setDeleting(false);
  };

  return (
    <div className="address-card">
      {error && (
        <div className="banner banner--danger" role="alert">
          {error}
        </div>
      )}

      {loading ? null : loadFailed ? (
        <div className="banner banner--danger" role="alert">
          We couldn't load your addresses.{" "}
          <button type="button" className="link-button" onClick={() => void loadAddresses()}>
            Try again
          </button>
        </div>
      ) : addresses.length > 0 ? (
        <ul className="address-grid" aria-label="Saved addresses">
          {addresses.map((address: any) => {
            const name = address.label || KIND_LABELS[address.kind];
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
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleSetDefault(address);
                      }}
                      aria-label={`Use ${name} as default`}
                      aria-busy={settingDefaultAddressId === address.id}
                      disabled={deleting || Boolean(settingDefaultAddressId)}
                    >
                      Use as default
                    </button>
                  )}
                  <button
                    type="button"
                    className="link-button link-button--danger"
                    onClick={() => setPendingDeleteAddress(address)}
                    aria-label={`Delete ${name}`}
                    disabled={deleting || Boolean(settingDefaultAddressId)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">You haven't saved an address yet.</p>
      )}

      <ModalPortal isOpen={Boolean(pendingDeleteAddress)} lockScroll={false}>
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting) setPendingDeleteAddress(null);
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
              <button type="button" className="link-button" onClick={() => setPendingDeleteAddress(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="link-button link-button--danger" onClick={() => void confirmDelete()} disabled={deleting} aria-busy={deleting || undefined}>
                {deleting ? "Deleting…" : "Delete address"}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
};
