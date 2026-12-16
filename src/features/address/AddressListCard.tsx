import React, { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/api";
import type { Address } from "@/api";
import { ModalPortal } from "@/components/common/ModalPortal";
import { useToast } from "@/components/common/Toast";
import { profileQueryKey } from "@/features/profile/useProfile";
import { cn } from "@/lib/cn";
import "./AddressListCard.css";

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
  const queryClient = useQueryClient();
  const toast = useToast();
  const [addresses, setAddresses] = useState<Address[]>([]);
  // Start as loading: the list is fetched on mount, and rendering the empty
  // state first made the section flash "no addresses" before the data.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingDeleteAddress, setPendingDeleteAddress] = useState<Address | null>(null);
  const [settingDefaultAddressId, setSettingDefaultAddressId] = useState<string | null>(null);
  const [initialLoadSettled, setInitialLoadSettled] = useState(false);

  const refreshOwnProfile = useCallback(async () => {
    await queryClient.fetchQuery({ queryKey: profileQueryKey, queryFn: () => api.getProfile(), staleTime: 0 });
  }, [api, queryClient]);

  useEffect(() => {
    loadAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAddresses = async ({ showLoading = true }: { showLoading?: boolean } = {}) => {
    try {
      if (showLoading) setLoading(true);
      setError(null);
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
      } else {
        console.error("Error loading addresses:", err);
        setError(err?.message || "We couldn't load your addresses");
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

    try {
      setError(null);
      setSettingDefaultAddressId(address.id);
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
      await refreshOwnProfile();
      await loadAddresses({ showLoading: false });
    } catch (err: any) {
      setAddresses(previousAddresses);
      setError(err?.message || "We couldn't change your default address");
    } finally {
      setSettingDefaultAddressId(null);
    }
  };

  useEffect(() => {
    if (!pendingDeleteAddress) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPendingDeleteAddress(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingDeleteAddress]);

  const confirmDelete = async () => {
    const address = pendingDeleteAddress;
    if (!address) return;
    await handleDelete(address.id);
    setPendingDeleteAddress(null);
  };

  const handleDelete = async (addressId: string) => {
    try {
      setError(null);
      setLoading(true);
      const address: any = addresses.find((item) => item.id === addressId);
      await api.deleteAddress(addressId, address.version);
      await refreshOwnProfile();
      await loadAddresses();
      toast.success("Address deleted");
    } catch (err) {
      console.error("Failed to delete address", err);
      setError("We couldn't delete this address");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="address-card">
      {error && (
        <div className="banner banner--danger" role="alert">
          {error}
        </div>
      )}

      {loading ? null : addresses.length > 0 ? (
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
                      disabled={loading || Boolean(settingDefaultAddressId)}
                    >
                      Use as default
                    </button>
                  )}
                  <button
                    type="button"
                    className="link-button link-button--danger"
                    onClick={() => setPendingDeleteAddress(address)}
                    aria-label={`Delete ${name}`}
                    disabled={loading}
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
            if (event.target === event.currentTarget && !loading) setPendingDeleteAddress(null);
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
              <button type="button" className="link-button" onClick={() => setPendingDeleteAddress(null)} disabled={loading}>
                Cancel
              </button>
              <button type="button" className="link-button link-button--danger" onClick={() => void confirmDelete()} disabled={loading} aria-busy={loading || undefined}>
                {loading ? "Deleting…" : "Delete address"}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
};
