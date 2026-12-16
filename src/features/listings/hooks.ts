import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi, type ListingDraft, type ListingPatch } from "@/api";
import { track } from "@/lib/analytics";

export const listingKeys = {
  all: ["listings"] as const,
  mine: ["listings", "mine"] as const,
  detail: (id: string) => ["listings", "detail", id] as const,
};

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
    mutationFn: (draft: ListingDraft) => api.createListing(draft),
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
    mutationFn: ({ id, patch }: { id: string; patch: ListingPatch }) => api.updateListing(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.all }),
  });
}
