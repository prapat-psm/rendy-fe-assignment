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

  it("picking both dates sends one request", async () => {
    const { user, searchesSince } = await openApp("/");
    await openPanel(user);
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-20" } });
    await settle();
    expect(searchesSince()).toHaveLength(0);
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-12-22" } });
    await settle();

    expect(searchesSince()).toEqual([expect.objectContaining({ from: "2026-12-20", to: "2026-12-22" })]);
  });

  it("Apply sends one request", async () => {
    const { user, searchesSince } = await openApp("/");
    await user.type(await openPanel(user), "drill");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await settle();

    expect(searchesSince()).toEqual([expect.objectContaining({ q: "drill" })]);
  });

  it("the same word after Clear searches again", async () => {
    const { user, router, searchesSince } = await openApp("/");
    await user.type(await openPanel(user), "tent");
    await settle();
    expect(router.state.location.search).toBe("?q=tent");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await settle();
    expect(router.state.location.search).toBe("");

    await user.type(screen.getByRole("searchbox", { name: "Keyword" }), "tent");
    await settle();
    expect(searchesSince().filter((query) => query.q === "tent")).toHaveLength(2);
    expect(router.state.location.search).toBe("?q=tent");
  });

  it("the panel stays quiet after a search while it stays open", async () => {
    const { user, searchesSince } = await openApp("/");
    await user.type(await openPanel(user), "lens");
    await settle();
    await settle();
    await settle();

    expect(searchesSince()).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Search and filters" })).toBeInTheDocument();
  });

  it("an invalid price range sends nothing on Enter or Apply", async () => {
    const { user, api, searchesSince } = await openApp("/");
    await openPanel(user);
    await user.type(screen.getByRole("textbox", { name: "Minimum price" }), "80");
    await user.type(screen.getByRole("textbox", { name: "Maximum price" }), "20{Enter}");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await settle();

    expect(screen.getByText("Maximum must be at least the minimum")).toBeInTheDocument();
    expect(searchesSince()).toHaveLength(0);
    expect(submittedEvents(api)).toHaveLength(0);
  });

  it("tabbing through the panel onto the sliders sends nothing", async () => {
    const { user, searchesSince } = await openApp("/?q=tent");
    await openPanel(user);
    const slider = screen.getByRole("slider", { name: "Maximum price slider" });
    while (document.activeElement !== slider) await user.tab();
    await user.tab();
    await settle();

    expect(searchesSince()).toHaveLength(0);
  });

  it("a slider released outside itself searches once at the release, and Apply after it searches once more", async () => {
    const { user, searchesSince } = await openApp("/");
    await openPanel(user);
    const slider = screen.getByRole("slider", { name: "Maximum price slider" });
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "90" } });
    fireEvent.pointerUp(document.body); // released over the page
    await settle();
    expect(searchesSince()).toEqual([expect.objectContaining({ maxPrice: 90 })]);

    // Clicking Apply moves focus off the slider first: that blur must not search the drag again.
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await settle();
    expect(searchesSince()).toHaveLength(2);
  });
});
