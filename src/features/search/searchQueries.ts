import { queryOptions } from "@tanstack/react-query";
import type { LendlotApi, ListingQuery } from "@/api";

export const searchResultsKey = (query: ListingQuery) => ["listings", "search", query] as const;

export const searchResultsQueryOptions = (api: LendlotApi, query: ListingQuery) =>
  queryOptions({
    queryKey: searchResultsKey(query),
    queryFn: () => api.searchListings(query),
    staleTime: 30_000,
  });
