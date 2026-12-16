import { act, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SEARCH_TYPING_DELAY_MS } from "@/features/search/SearchOverlay";
import { renderApp } from "@/test-utils";

const keywordField = () => screen.getByRole<HTMLInputElement>("searchbox", { name: "Keyword" });
const headerTrigger = () => screen.getByRole("button", { name: "Search listings" });
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const SLOW_SEARCH_MS = 1500;

/** Renders the home page, waits for the first results, then switches to fake timers and a slow search. */
async function renderSlowSearch() {
  const rendered = renderApp({ route: "/" });
  expect(await screen.findByText("Lakeside 4-person tent")).toBeInTheDocument();
  vi.useFakeTimers();
  rendered.api.control.setLatency(SLOW_SEARCH_MS, "searchListings");
  return rendered;
}

describe("FE-1: header search keeps what the visitor typed", () => {
  it("keeps a letter typed while the results for the older word are loading (QA steps)", async () => {
    const { user, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    await user.type(keywordField(), "ca");
    await advance(SEARCH_TYPING_DELAY_MS + 100); // the search for "ca" is in flight
    await user.type(keywordField(), "m");

    await advance(SLOW_SEARCH_MS); // "ca" answers while "cam" is still loading
    expect(keywordField()).toHaveValue("cam");

    await advance(SLOW_SEARCH_MS);
    expect(router.state.location.search).toBe("?q=cam");
    expect(keywordField()).toHaveValue("cam");
    expect(screen.getByText("Mirrorless camera kit")).toBeInTheDocument();
  });

  it("keeps several letters typed across several slow searches", async () => {
    const { user, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    for (const letter of ["c", "a", "m", "e"]) {
      await user.type(keywordField(), letter);
      await advance(SEARCH_TYPING_DELAY_MS + 300);
      expect(keywordField().value.endsWith(letter)).toBe(true);
    }
    await advance(SLOW_SEARCH_MS * 2);
    expect(keywordField()).toHaveValue("came");
    expect(router.state.location.search).toBe("?q=came");
  });
});

describe("FE-1: only the latest search moves the page", () => {
  it("does not show an older search that answers after a newer one", async () => {
    const { user, api, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    await user.type(keywordField(), "ten");
    await advance(SEARCH_TYPING_DELAY_MS); // "ten" sent, slow
    api.control.setLatency(100, "searchListings");
    await user.type(keywordField(), "t");
    await advance(SEARCH_TYPING_DELAY_MS + 100); // "tent" sent and answered first
    expect(router.state.location.search).toBe("?q=tent");

    await advance(SLOW_SEARCH_MS); // "ten" answers late
    expect(router.state.location.search).toBe("?q=tent");
    expect(keywordField()).toHaveValue("tent");
  });

  it("does not briefly show results for a word the visitor already typed past", async () => {
    const { user, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    await user.type(keywordField(), "ca");
    await advance(SEARCH_TYPING_DELAY_MS + 100);
    await user.type(keywordField(), "m");
    await advance(SLOW_SEARCH_MS); // "ca" answers while "cam" is loading
    expect(router.state.location.search).toBe("");
  });

  it("an invalid draft does not cancel the last valid search, and keeps what the visitor typed", async () => {
    const { user, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    await user.type(keywordField(), "ca");
    await advance(SEARCH_TYPING_DELAY_MS + 100); // "ca" in flight
    await user.type(screen.getByRole("textbox", { name: "Minimum price" }), "80");
    await user.type(screen.getByRole("textbox", { name: "Maximum price" }), "20");
    expect(screen.getByText("Maximum must be at least the minimum")).toBeInTheDocument();

    await advance(SLOW_SEARCH_MS * 2); // "ca" answers; the invalid prices were never searched
    expect(router.state.location.search).toBe("?q=ca");
    expect(keywordField()).toHaveValue("ca");
    expect(screen.getByRole("textbox", { name: "Minimum price" })).toHaveValue("80");
    expect(screen.getByRole("textbox", { name: "Maximum price" })).toHaveValue("20");
  });

  it("a failed search for an older word does not touch the field", async () => {
    const { user, api, router } = await renderSlowSearch();
    api.control.failNext("searchListings");

    await user.click(headerTrigger());
    await user.type(keywordField(), "ca");
    await advance(SEARCH_TYPING_DELAY_MS + 100); // "ca" in flight, will fail
    await user.type(keywordField(), "m");
    await advance(SLOW_SEARCH_MS);
    expect(keywordField()).toHaveValue("cam");

    await advance(SLOW_SEARCH_MS);
    expect(router.state.location.search).toBe("?q=cam");
    expect(screen.getByText("Mirrorless camera kit")).toBeInTheDocument();
  });

  it("a link clicked while a search is loading is not undone when the search answers", async () => {
    const { user, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    await user.type(keywordField(), "cam");
    await advance(SEARCH_TYPING_DELAY_MS + 100); // "cam" in flight
    await user.click(screen.getByRole("link", { name: "Cameras" }));
    expect(router.state.location.search).toBe("?category=cameras");

    await advance(SLOW_SEARCH_MS * 2); // "cam" answers after the visitor moved on
    expect(router.state.location.search).toBe("?category=cameras");
    expect(keywordField()).toHaveValue("");
  });

  it("Clear wins over a search that is still loading", async () => {
    const { user, router } = await renderSlowSearch();

    await user.click(headerTrigger());
    await user.type(keywordField(), "lens");
    await advance(SEARCH_TYPING_DELAY_MS + 100); // "lens" in flight
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(keywordField()).toHaveValue("");

    await advance(SLOW_SEARCH_MS * 2); // "lens" answers after Clear
    expect(router.state.location.search).toBe("");
    expect(keywordField()).toHaveValue("");
    expect(within(headerTrigger()).getByText("Search for anything")).toBeInTheDocument();
  });
});

describe("FE-1: header search follows the page when the visitor moves", () => {
  it("Back and Forward update the field and the header", async () => {
    const { user, router } = renderApp({ route: "/" });
    await screen.findByText("Lakeside 4-person tent");

    await user.click(headerTrigger());
    await user.type(keywordField(), "lens");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Portrait lens 85mm");
    expect(router.state.location.search).toBe("?q=lens");

    await user.click(headerTrigger());
    await user.clear(keywordField());
    await user.type(keywordField(), "tent");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Lakeside 4-person tent");
    expect(router.state.location.search).toBe("?q=tent");

    await act(() => router.navigate(-1));
    expect(router.state.location.search).toBe("?q=lens");
    expect(within(headerTrigger()).getByText("lens")).toBeInTheDocument();
    await user.click(headerTrigger());
    expect(keywordField()).toHaveValue("lens");

    await act(() => router.navigate(1));
    expect(router.state.location.search).toBe("?q=tent");
    expect(keywordField()).toHaveValue("tent");
  });

  it("a later navigation that carries over the panel's history state still updates the field", async () => {
    const { user, router } = renderApp({ route: "/" });
    await screen.findByText("Lakeside 4-person tent");

    await user.click(headerTrigger());
    await user.type(keywordField(), "lens");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Portrait lens 85mm");

    // Other code passing the current state along (e.g. navigate(to, { state: location.state })).
    await act(() => router.navigate("/?q=tent", { state: router.state.location.state }));
    expect(within(headerTrigger()).getByText("tent")).toBeInTheDocument();
  });

  it("a category link resets the field to match the page", async () => {
    const { user, router } = renderApp({ route: "/?q=lens" });
    await screen.findByText("Portrait lens 85mm");

    await user.click(headerTrigger());
    expect(keywordField()).toHaveValue("lens");
    await user.click(screen.getByRole("link", { name: "Cameras" }));
    expect(router.state.location.search).toBe("?category=cameras");
    expect(keywordField()).toHaveValue("");
    expect(within(headerTrigger()).getByText("Search for anything")).toBeInTheDocument();
  });
});
