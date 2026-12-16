import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FakeApi } from "@/api";
import { SEARCH_TYPING_DELAY_MS } from "@/features/search/SearchOverlay";
import { renderApp } from "@/test-utils";

/** FE-2: one request (and one `search_submitted`) per search the visitor makes. */

const searchCalls = (api: FakeApi) => api.control.calls("searchListings").map((call) => call.args[0] as { q?: string });
const submittedEvents = (api: FakeApi) =>
  api.control.db.events.filter((event) => (event as { name: string }).name === "search_submitted");

/** Runs timers and the fake API well past the typing pause. */
const settle = async () => {
  for (let i = 0; i < 10; i += 1) {
    await act(async () => {
      vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS);
    });
  }
};

async function openApp(route: string) {
  vi.useFakeTimers();
  const result = renderApp({ route });
  await settle();
  const before = searchCalls(result.api).length;
  return { ...result, searchesSince: () => searchCalls(result.api).slice(before) };
}

const openPanel = async (user: ReturnType<typeof renderApp>["user"]) => {
  await user.click(screen.getByRole("button", { name: "Search listings" }));
  return screen.getByRole("searchbox", { name: "Keyword" });
};

describe("AppShell search requests (FE-2)", () => {
  it("a pause in typing sends one request", async () => {
    const { user, api, router, searchesSince } = await openApp("/");
    await user.type(await openPanel(user), "lens");
    await settle();

    expect(searchesSince()).toEqual([expect.objectContaining({ q: "lens" })]);
    expect(submittedEvents(api)).toHaveLength(1);
    expect(router.state.location.search).toBe("?q=lens");
  });

  it("Enter right after typing sends one request", async () => {
    const { user, api, searchesSince } = await openApp("/");
    await user.type(await openPanel(user), "tent{Enter}");
    await settle();

    expect(searchesSince()).toEqual([expect.objectContaining({ q: "tent" })]);
    expect(submittedEvents(api)).toHaveLength(1);
  });

  it("releasing the price slider sends one request", async () => {
    const { user, api, searchesSince } = await openApp("/");
    await openPanel(user);
    const slider = screen.getByRole("slider", { name: "Maximum price slider" });
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "100" } });
    fireEvent.change(slider, { target: { value: "60" } });
    fireEvent.pointerUp(slider);
    await settle();

    expect(searchesSince()).toEqual([expect.objectContaining({ maxPrice: 60 })]);
    expect(submittedEvents(api)).toHaveLength(1);
  });

  it("opening the panel on a search page sends nothing", async () => {
    const { user, api, searchesSince } = await openApp("/?q=tent");
    await openPanel(user);
    await settle();

    expect(searchesSince()).toHaveLength(0);
    expect(submittedEvents(api)).toHaveLength(0);
  });

  it("tabbing onto a slider or clicking it without moving it sends nothing", async () => {
    const { user, searchesSince } = await openApp("/?q=tent");
    await openPanel(user);
    const slider = screen.getByRole("slider", { name: "Minimum price slider" });
    fireEvent.keyUp(slider, { key: "Tab" });
    fireEvent.pointerUp(slider);
    await settle();

    expect(searchesSince()).toHaveLength(0);
  });
});
