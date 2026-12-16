import type { LendlotApi } from "@/api";

type SearchSubmitted = { name: "search_submitted"; props: { has_keyword: boolean; has_dates: boolean; has_price: boolean } };
type ListingPublished = { name: "listing_published"; props: { category: string } };
export type TrackedEvent = SearchSubmitted | ListingPublished;

/** Fire and forget: analytics must never break a user action. */
export function track(api: LendlotApi, event: TrackedEvent): void {
  void api.trackEvent(event).catch(() => undefined);
}
