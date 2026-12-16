import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SEARCH_TYPING_DELAY_MS, SearchOverlay, type SearchCommitOptions } from "./SearchOverlay";
import { createDefaultDraft, draftFromParams, draftHasErrors, type SearchDraft } from "./searchDraft";

const onCommit = vi.fn((draft: SearchDraft, _options?: SearchCommitOptions) => !draftHasErrors(draft));

function Harness({
  presentation = "inline" as const,
  initial = createDefaultDraft(),
  rerenderOnCommit = false,
}: {
  presentation?: "inline" | "sheet";
  initial?: SearchDraft;
  /** Re-renders after each search and passes a new `onCommit` every time, as AppShell does. */
  rerenderOnCommit?: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState(true);
  const [, setCommits] = useState(0);
  const commitAndRerender = (next: SearchDraft, options?: SearchCommitOptions) => {
    setCommits((count) => count + 1);
    return onCommit(next, options);
  };
  return (
    <SearchOverlay
      open={open}
      draft={draft}
      onDraftChange={setDraft}
      onCommit={rerenderOnCommit ? commitAndRerender : onCommit}
      onClear={() => setDraft(createDefaultDraft())}
      onClose={() => setOpen(false)}
      presentation={presentation}
    />
  );
}

describe("SearchOverlay", () => {
  it("focuses the keyword field when it opens", () => {
    render(<Harness />);
    expect(screen.getByRole("searchbox", { name: "Keyword" })).toHaveFocus();
  });

  it("searches once typing pauses, and stays open", () => {
    vi.useFakeTimers();
    onCommit.mockClear();
    render(<Harness />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "lens" } });
    act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS - 1));
    expect(onCommit).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit.mock.calls[0][0]).toMatchObject({ keyword: "lens" });
    expect(screen.getByRole("dialog", { name: "Search and filters" })).toBeInTheDocument();
  });

  it("does not search while typing on the mobile sheet", () => {
    vi.useFakeTimers();
    onCommit.mockClear();
    render(<Harness presentation="sheet" />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "lens" } });
    act(() => vi.advanceTimersByTime(5000));
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("Apply sends the search and closes", () => {
    onCommit.mockClear();
    render(<Harness presentation="sheet" />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "tent" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onCommit.mock.lastCall).toEqual([expect.objectContaining({ keyword: "tent" }), { close: true }]);
  });

  it("shows price errors", () => {
    render(<Harness presentation="sheet" />);
    fireEvent.change(screen.getByRole("textbox", { name: "Minimum price" }), { target: { value: "80" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Maximum price" }), { target: { value: "20" } });
    expect(screen.getByText("Maximum must be at least the minimum")).toBeInTheDocument();
  });

  it("closes on Escape", () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Keyword" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Search and filters" })).not.toBeInTheDocument();
  });

  describe("one search per action (FE-2)", () => {
    it("a typed price followed by a long slider drag sends only the release", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      fireEvent.change(screen.getByRole("textbox", { name: "Maximum price" }), { target: { value: "300" } });
      const slider = screen.getByRole("slider", { name: "Maximum price slider" });
      fireEvent.pointerDown(slider);
      fireEvent.change(slider, { target: { value: "200" } });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 2)); // still holding the thumb
      fireEvent.pointerUp(slider);
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit.mock.calls[0][0]).toMatchObject({ maxPriceText: "200" });
    });

    it("closing during the typing pause sends nothing", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      const keyword = screen.getByRole("searchbox", { name: "Keyword" });
      fireEvent.change(keyword, { target: { value: "tent" } });
      fireEvent.keyDown(keyword, { key: "Escape" });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).not.toHaveBeenCalled();
    });

    it("Clear during the typing pause sends nothing, and the same word typed again searches again", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      const keyword = screen.getByRole("searchbox", { name: "Keyword" });
      fireEvent.change(keyword, { target: { value: "tent" } });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS));
      fireEvent.change(keyword, { target: { value: "tents" } });
      fireEvent.click(screen.getByRole("button", { name: "Clear" }));
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));
      expect(onCommit).toHaveBeenCalledTimes(1);

      fireEvent.change(keyword, { target: { value: "tent" } });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS));
      expect(onCommit.mock.calls.map((call) => call[0].keyword)).toEqual(["tent", "tent"]);
    });

    it("the mobile sheet does not search while typing, picking dates or moving a slider", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness presentation="sheet" />);
      const keyword = screen.getByRole("searchbox", { name: "Keyword" });
      fireEvent.change(keyword, { target: { value: "tent" } });
      fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-20" } });
      fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-12-22" } });
      const slider = screen.getByRole("slider", { name: "Maximum price slider" });
      fireEvent.change(slider, { target: { value: "100" } });
      fireEvent.pointerUp(slider);
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));
      expect(onCommit).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Apply" }));
      expect(onCommit.mock.calls).toEqual([
        [expect.objectContaining({ keyword: "tent", startDate: "2026-12-20", endDate: "2026-12-22", maxPriceText: "100" }), { close: true }],
      ]);
    });

    it("a parent that re-renders with a new onCommit after each search does not search again", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness rerenderOnCommit />);
      fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "lens" } });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).toHaveBeenCalledTimes(1);
    });

    it("opening with a search from the URL sends nothing", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness initial={draftFromParams(new URLSearchParams("q=tent&maxPrice=40&from=2026-12-20&to=2026-12-22"))} />);
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).not.toHaveBeenCalled();
    });

    it("a slider moved with the keyboard searches once per key release", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      const slider = screen.getByRole("slider", { name: "Minimum price slider" });
      fireEvent.keyUp(slider, { key: "Tab" });
      expect(onCommit).not.toHaveBeenCalled();
      fireEvent.change(slider, { target: { value: "5" } });
      fireEvent.change(slider, { target: { value: "10" } });
      fireEvent.keyUp(slider, { key: "ArrowRight" });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit.mock.calls[0][0]).toMatchObject({ minPriceText: "10" });
    });

    it("a slider drag cancelled by the browser searches once, and a later Tab onto it sends nothing", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      const slider = screen.getByRole("slider", { name: "Maximum price slider" });
      fireEvent.pointerDown(slider);
      fireEvent.change(slider, { target: { value: "120" } });
      fireEvent.pointerCancel(slider); // e.g. a touch drag taken over by scrolling: no pointerup follows
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit.mock.calls[0][0]).toMatchObject({ maxPriceText: "120" });

      fireEvent.keyUp(slider, { key: "Tab" });
      expect(onCommit).toHaveBeenCalledTimes(1);
    });

    it("a slider released outside itself searches when it loses focus, and a later Tab onto it sends nothing", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      const slider = screen.getByRole("slider", { name: "Minimum price slider" });
      fireEvent.pointerDown(slider);
      fireEvent.change(slider, { target: { value: "30" } });
      fireEvent.blur(slider); // the pointerup landed elsewhere
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit.mock.calls[0][0]).toMatchObject({ minPriceText: "30" });

      fireEvent.keyUp(slider, { key: "Tab" });
      expect(onCommit).toHaveBeenCalledTimes(1);
    });

    it("Enter on the mobile sheet applies: one search, and the sheet closes", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness presentation="sheet" />);
      const keyword = screen.getByRole("searchbox", { name: "Keyword" });
      fireEvent.change(keyword, { target: { value: "tent" } });
      fireEvent.keyDown(keyword, { key: "Enter" });
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit.mock.calls).toEqual([[expect.objectContaining({ keyword: "tent" }), { close: true }]]);
    });

    it("Enter that confirms an IME composition does not search", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      const keyword = screen.getByRole("searchbox", { name: "Keyword" });
      fireEvent.change(keyword, { target: { value: "かめら" } });
      fireEvent.keyDown(keyword, { key: "Enter", isComposing: true });
      expect(onCommit).not.toHaveBeenCalled();

      fireEvent.keyDown(keyword, { key: "Enter" });
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit.mock.calls[0][0]).toMatchObject({ keyword: "かめら" });
    });

    it("a slider moved just before the panel closes does not search when the panel opens again", () => {
      onCommit.mockClear();
      const props = {
        draft: createDefaultDraft(),
        onDraftChange: vi.fn(),
        onCommit,
        onClear: vi.fn(),
        onClose: vi.fn(),
        presentation: "inline" as const,
      };
      const { rerender } = render(<SearchOverlay open {...props} />);
      // An arrow key moves the slider, and Escape closes the panel before the key is released.
      fireEvent.change(screen.getByRole("slider", { name: "Minimum price slider" }), { target: { value: "30" } });
      rerender(<SearchOverlay open={false} {...props} />);
      rerender(<SearchOverlay open {...props} />);

      // Tabbing past the slider after reopening is not a search.
      fireEvent.blur(screen.getByRole("slider", { name: "Minimum price slider" }));
      expect(onCommit).not.toHaveBeenCalled();
    });

    it("unmounting during the typing pause sends nothing", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      const { unmount } = render(<Harness />);
      fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "tent" } });
      unmount();
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).not.toHaveBeenCalled();
    });

    it("typing a keyword, then dragging a slider and releasing outside it, searches once with both", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      render(<Harness />);
      fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "tent" } });
      const slider = screen.getByRole("slider", { name: "Maximum price slider" });
      fireEvent.pointerDown(slider);
      fireEvent.change(slider, { target: { value: "150" } });
      fireEvent.pointerUp(document.body); // released over the page, not the slider; focus stays on it
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onCommit.mock.calls[0][0]).toMatchObject({ keyword: "tent", maxPriceText: "150" });
    });

    it("switching to the mobile sheet during the typing pause sends nothing", () => {
      vi.useFakeTimers();
      onCommit.mockClear();
      const { rerender } = render(<Harness key="search" presentation="inline" />);
      fireEvent.change(screen.getByRole("searchbox", { name: "Keyword" }), { target: { value: "tent" } });
      rerender(<Harness key="search" presentation="sheet" />); // the window narrowed below the desktop breakpoint
      act(() => vi.advanceTimersByTime(SEARCH_TYPING_DELAY_MS * 5));

      expect(onCommit).not.toHaveBeenCalled();
      expect(screen.getByRole("searchbox", { name: "Keyword" })).toHaveValue("tent");
    });
  });
});
