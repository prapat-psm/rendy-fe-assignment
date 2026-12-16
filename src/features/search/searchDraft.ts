import type { CategorySlug, ListingQuery } from "@/api";
import { formatDateRange, formatMoney } from "@/lib/format";

/** What the search panel is editing. `*Touched` marks a field the visitor has set. */
export interface SearchDraft {
  keyword: string;
  keywordTouched: boolean;
  minPriceText: string;
  minPriceTouched: boolean;
  maxPriceText: string;
  maxPriceTouched: boolean;
  startDate: string | null;
  endDate: string | null;
  datesTouched: boolean;
}

export const PRICE_FLOOR = 0;
export const PRICE_CEILING = 500;

/** The URL keys a search owns. `category` belongs to the page, not the search panel. */
export const SEARCH_PARAM_KEYS = ["q", "minPrice", "maxPrice", "from", "to", "page"] as const;
const SIGNATURE_KEYS = ["q", "category", "minPrice", "maxPrice", "from", "to"] as const;

export const createDefaultDraft = (): SearchDraft => ({
  keyword: "",
  keywordTouched: false,
  minPriceText: "",
  minPriceTouched: false,
  maxPriceText: "",
  maxPriceTouched: false,
  startDate: null,
  endDate: null,
  datesTouched: false,
});

export function parsePrice(text: string): number | undefined {
  const cleaned = text.replace(/,/g, "").trim();
  if (cleaned === "" || !/^\d+$/.test(cleaned)) return undefined;
  return Number(cleaned);
}

export const formatPrice = (value: number) => value.toLocaleString("en-US");

export function draftFromParams(params: URLSearchParams): SearchDraft {
  const q = params.get("q") ?? "";
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const from = params.get("from");
  const to = params.get("to");
  return {
    keyword: q,
    keywordTouched: q !== "",
    minPriceText: minPrice ? formatPrice(Number(minPrice)) : "",
    minPriceTouched: minPrice !== null,
    maxPriceText: maxPrice ? formatPrice(Number(maxPrice)) : "",
    maxPriceTouched: maxPrice !== null,
    startDate: from,
    endDate: to,
    datesTouched: from !== null && to !== null,
  };
}

export function applyDraftToParams(base: URLSearchParams, draft: SearchDraft): URLSearchParams {
  const params = new URLSearchParams(base);
  SEARCH_PARAM_KEYS.forEach((key) => params.delete(key));
  const keyword = draft.keyword.trim();
  if (keyword) params.set("q", keyword);
  const min = parsePrice(draft.minPriceText);
  if (min !== undefined && min > PRICE_FLOOR) params.set("minPrice", String(min));
  const max = parsePrice(draft.maxPriceText);
  if (max !== undefined && max < PRICE_CEILING) params.set("maxPrice", String(max));
  if (draft.startDate && draft.endDate) {
    params.set("from", draft.startDate);
    params.set("to", draft.endDate);
  }
  return params;
}

export interface DraftErrors {
  minPrice?: string;
  maxPrice?: string;
  dates?: string;
}

export function draftErrors(draft: SearchDraft): DraftErrors {
  const errors: DraftErrors = {};
  const min = parsePrice(draft.minPriceText);
  const max = parsePrice(draft.maxPriceText);
  if (draft.minPriceText.trim() && min === undefined) errors.minPrice = "Enter a whole number";
  if (draft.maxPriceText.trim() && max === undefined) errors.maxPrice = "Enter a whole number";
  if (min !== undefined && max !== undefined && min > max) errors.maxPrice = "Maximum must be at least the minimum";
  if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) errors.dates = "The end date is before the start date";
  return errors;
}

export const draftHasErrors = (draft: SearchDraft) => Object.keys(draftErrors(draft)).length > 0;

/** Identifies the search a URL shows, ignoring paging and unrelated params. */
export function searchSignature(params: URLSearchParams): string {
  return SIGNATURE_KEYS.map((key) => `${key}=${params.get(key) ?? ""}`).join("&");
}

const CATEGORIES: readonly CategorySlug[] = ["cameras", "camping", "tools", "music", "party"];

export function queryFromParams(params: URLSearchParams): ListingQuery {
  const category = params.get("category");
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const page = Number(params.get("page") ?? "1");
  return {
    q: params.get("q") ?? undefined,
    category: CATEGORIES.includes(category as CategorySlug) ? (category as CategorySlug) : undefined,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function describeSearch(draft: SearchDraft): { title: string; description: string } {
  const min = parsePrice(draft.minPriceText);
  const max = parsePrice(draft.maxPriceText);
  const dates = draft.startDate && draft.endDate ? formatDateRange(draft.startDate, draft.endDate) : "Any dates";
  const price =
    min === undefined && max === undefined
      ? "Any price"
      : `${formatMoney(min ?? PRICE_FLOOR)} to ${formatMoney(max ?? PRICE_CEILING)}`;
  return { title: draft.keyword.trim() || "Search for anything", description: `${dates} · ${price}` };
}
