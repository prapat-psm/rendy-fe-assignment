import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isEmailNotVerified, useApi, type LendlotApi, type ListingDraft, type ListingPatch } from "@/api";
import { refreshSessionClaims } from "@/features/profile/useProfile";
import { track } from "@/lib/analytics";

export const listingKeys = {
  all: ["listings"] as const,
  mine: ["listings", "mine"] as const,
  detail: (id: string) => ["listings", "detail", id] as const,
};

/**
 * Runs a catalog write. If it is refused with EMAIL_NOT_VERIFIED, the session may just be older than the
 * verification (done in another tab or on another device). Re-issue the session once and, only if it now
 * says verified, try again; otherwise the original refusal stands. A refused write changed nothing, so
 * the retry is safe.
 */
async function withCurrentSession<T>(api: LendlotApi, queryClient: QueryClient, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (!isEmailNotVerified(error)) throw error;
    const claims = await refreshSessionClaims(api, queryClient).catch(() => null);
    if (!claims?.emailVerified) throw error;
    return write();
  }
}

export function useMyListings() {
  const api = useApi();
  return useQuery({ queryKey: listingKeys.mine, queryFn: () => api.listMyListings() });
}

export function useListing(id: string) {
  const api = useApi();
  return useQuery({ queryKey: listingKeys.detail(id), queryFn: () => api.getListing(id) });
}

export function useCreateListing() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: ListingDraft) => withCurrentSession(api, queryClient, () => api.createListing(draft)),
    onSuccess: (listing) => {
      track(api, { name: "listing_published", props: { category: listing.category } });
      return queryClient.invalidateQueries({ queryKey: listingKeys.all });
    },
  });
}

export function useUpdateListing() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ListingPatch }) =>
      withCurrentSession(api, queryClient, () => api.updateListing(id, patch)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.all }),
  });
}
