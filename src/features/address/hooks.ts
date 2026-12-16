import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/api";
import type { Address } from "@/api";

export const addressKeys = {
  all: ["addresses"] as const,
};

/** Default address first; the rest keep the server's order. */
export function sortDefaultFirst(addresses: readonly Address[]): Address[] {
  return [...addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

export function useAddresses() {
  const api = useApi();
  return useQuery({ queryKey: addressKeys.all, queryFn: () => api.listAddresses(), select: sortDefaultFirst });
}

/**
 * Makes `address` the default. The list changes on screen at once and rolls back only if
 * the update itself fails. A failed reload afterwards keeps what the server confirmed.
 */
export function useSetDefaultAddress() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version, ...input }: Address) => api.updateAddress(id, { ...input, isDefault: true }, version),
    onMutate: async (address) => {
      await queryClient.cancelQueries({ queryKey: addressKeys.all });
      const previous = queryClient.getQueryData<Address[]>(addressKeys.all);
      queryClient.setQueryData<Address[]>(addressKeys.all, (current) =>
        current?.map((item) => ({ ...item, isDefault: item.id === address.id })),
      );
      return { previous };
    },
    onError: (_error, _address, context) => {
      queryClient.setQueryData(addressKeys.all, context?.previous);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Address[]>(addressKeys.all, (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
    // The server also bumped the old default's version. Returning the promise keeps the
    // mutation pending until the reload ends, so no row action can send that stale version.
    onSettled: () => queryClient.invalidateQueries({ queryKey: addressKeys.all }),
  });
}

/**
 * Deletes `address`. On success it leaves the list at once, even if the reload afterwards fails.
 * `onDeleted` is a hook-level callback: unlike one passed to `mutate`, it still runs when the
 * component has unmounted, so the visitor hears about a delete that finished after they moved on.
 */
export function useDeleteAddress({ onDeleted }: { onDeleted?: (address: Address) => void } = {}) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (address: Address) => api.deleteAddress(address.id, address.version),
    onSuccess: (_result, address) => {
      queryClient.setQueryData<Address[]>(addressKeys.all, (current) => current?.filter((item) => item.id !== address.id));
      onDeleted?.(address);
    },
    // A delete changes no other address's version, so reload in the background and
    // let the dialog close as soon as the server confirms.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: addressKeys.all });
    },
  });
}
