import { describe, expect, it } from "vitest";
import {
  applyDraftToParams,
  createDefaultDraft,
  describeSearch,
  draftErrors,
  draftFromParams,
  queryFromParams,
  searchSignature,
} from "./searchDraft";

describe("searchDraft", () => {
  it("round-trips a search through the URL", () => {
    const params = new URLSearchParams("category=camping&q=tent&minPrice=10&maxPrice=40&from=2026-12-18&to=2026-12-21");
    const draft = draftFromParams(params);
    expect(draft).toMatchObject({ keyword: "tent", minPriceText: "10", maxPriceText: "40", startDate: "2026-12-18" });
    expect(applyDraftToParams(new URLSearchParams("category=camping"), draft).toString()).toBe(params.toString());
  });

  it("leaves out defaults and keeps the page's category", () => {
    const params = applyDraftToParams(new URLSearchParams("category=tools&page=3"), { ...createDefaultDraft(), keyword: "  drill " });
    expect(params.toString()).toBe("category=tools&q=drill");
  });

  it("rejects a minimum above the maximum", () => {
    expect(draftErrors({ ...createDefaultDraft(), minPriceText: "50", maxPriceText: "20" })).toEqual({
      maxPrice: "Maximum must be at least the minimum",
    });
  });

  it("signs a search without paging", () => {
    expect(searchSignature(new URLSearchParams("q=tent&page=2"))).toBe(searchSignature(new URLSearchParams("q=tent")));
    expect(searchSignature(new URLSearchParams("q=tent"))).not.toBe(searchSignature(new URLSearchParams("q=tents")));
  });

  it("parses a query and ignores unknown categories", () => {
    expect(queryFromParams(new URLSearchParams("category=boats&q=kayak"))).toMatchObject({ category: undefined, q: "kayak", page: 1 });
  });

  it("describes an empty search", () => {
    expect(describeSearch(createDefaultDraft())).toEqual({ title: "Search for anything", description: "Any dates · Any price" });
  });
});
