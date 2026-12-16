import React from "react";
import { Button } from "@/components/common/Button";
import { ModalPortal } from "@/components/common/ModalPortal";
import { cn } from "@/lib/cn";
import {
  PRICE_CEILING,
  PRICE_FLOOR,
  draftErrors,
  formatPrice,
  parsePrice,
  type SearchDraft,
} from "./searchDraft";
import "./SearchOverlay.css";

/** Typing in the keyword or price fields searches after this pause. */
export const SEARCH_TYPING_DELAY_MS = 400;

export type SearchCommitOptions = { close?: boolean };

export interface SearchOverlayProps {
  open: boolean;
  draft: SearchDraft;
  onDraftChange: (draft: SearchDraft) => void;
  /** Sends the search. Returns false when the draft is invalid and nothing was sent. */
  onCommit: (draft: SearchDraft, options?: SearchCommitOptions) => boolean;
  onClear: () => void;
  onClose: () => void;
  /** `inline` sits under the header on desktop; `sheet` covers the screen on mobile. */
  presentation?: "inline" | "sheet";
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  open,
  draft,
  onDraftChange,
  onCommit,
  onClear,
  onClose,
  presentation = "inline",
}) => {
  const keywordRef = React.useRef<HTMLInputElement>(null);
  const draftRef = React.useRef(draft);
  draftRef.current = draft;
  // The parent passes a new `onCommit` on every render, and every search re-renders it. Reading it through a ref
  // keeps that from re-arming the typing pause.
  const onCommitRef = React.useRef(onCommit);
  onCommitRef.current = onCommit;
  // Only the inline desktop panel searches by itself. The mobile sheet searches on Apply only: auto-search there
  // sent double requests.
  const autoSearch = presentation === "inline";
  const errors = React.useMemo(() => draftErrors(draft), [draft]);
  const minimumPrice = parsePrice(draft.minPriceText) ?? PRICE_FLOOR;
  const maximumPrice = parsePrice(draft.maxPriceText) ?? PRICE_CEILING;

  const typingTimerRef = React.useRef<number | null>(null);
  const cancelTypingSearch = React.useCallback(() => {
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;
  }, []);
  // Whether a slider moved since its last release (see releaseSlider).
  const sliderMovedRef = React.useRef(false);
  // A closed or unmounted panel, or one that just became the mobile sheet, must not search later.
  React.useEffect(() => {
    if (!open || !autoSearch) cancelTypingSearch();
    // A slider moved right before closing never gets its release: forget the move, so it can't search later.
    if (!open) sliderMovedRef.current = false;
  }, [open, autoSearch, cancelTypingSearch]);
  React.useEffect(() => cancelTypingSearch, [cancelTypingSearch]);

  // Searches start from the visitor's own actions, never from an effect that watches the draft: the draft also
  // changes when the URL does (and URL fields count as "touched"), and that must not send a request.
  /** Searches with the latest draft once typing pauses. Each keystroke restarts the wait. */
  const scheduleTypingSearch = () => {
    cancelTypingSearch();
    if (!autoSearch) return;
    typingTimerRef.current = window.setTimeout(() => {
      typingTimerRef.current = null;
      onCommitRef.current(draftRef.current);
    }, SEARCH_TYPING_DELAY_MS);
  };
  /** Searches now. A search waiting for the typing pause is dropped: this one covers it. */
  const commitNow = (nextDraft: SearchDraft, options?: SearchCommitOptions) => {
    cancelTypingSearch();
    return onCommitRef.current(nextDraft, options);
  };

  // A slider searches when it is released, and only if it moved since the last release: tabbing onto it, or clicking
  // its thumb without moving it, sends nothing.
  const moveSlider = (nextDraft: SearchDraft) => {
    onDraftChange(nextDraft);
    sliderMovedRef.current = true;
    // Drop any typed search still waiting (keyword or price): the release sends the whole draft, typed text included.
    cancelTypingSearch();
  };
  const releaseSlider = () => {
    if (!sliderMovedRef.current) return;
    sliderMovedRef.current = false;
    // On the mobile sheet this only forgets the move on purpose: the sheet searches on Apply.
    if (autoSearch) commitNow(draftRef.current);
  };

  // While a slider is held, a release anywhere on the page ends the drag: the pointerup does not always reach the
  // slider, and moving it dropped any typed search, so a lost release would search nothing at all.
  const releaseSliderRef = React.useRef(releaseSlider);
  releaseSliderRef.current = releaseSlider;
  const stopWatchingReleaseRef = React.useRef<(() => void) | null>(null);
  const watchSliderRelease = () => {
    stopWatchingReleaseRef.current?.();
    const onRelease = () => {
      stopWatchingReleaseRef.current?.();
      releaseSliderRef.current();
    };
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onRelease);
    stopWatchingReleaseRef.current = () => {
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      stopWatchingReleaseRef.current = null;
    };
  };
  React.useEffect(() => () => stopWatchingReleaseRef.current?.(), []);

  React.useEffect(() => {
    if (open) keywordRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const clearFilters = () => {
    cancelTypingSearch();
    sliderMovedRef.current = false;
    onClear();
    keywordRef.current?.focus();
  };

  const applySearch = () => commitNow(draft, { close: true });

  const changeDate = (field: "startDate" | "endDate", value: string) => {
    const nextDraft: SearchDraft = { ...draft, [field]: value || null, datesTouched: true };
    onDraftChange(nextDraft);
    if (autoSearch && nextDraft.startDate && nextDraft.endDate) commitNow(nextDraft);
  };

  const panel = (
    <div
      className={cn("search-overlay", `search-overlay--${presentation}`)}
      role="dialog"
      aria-label="Search and filters"
      aria-modal={presentation === "sheet" ? true : undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="search-overlay__top">
        <h2 className="search-overlay__title">Search</h2>
        <button type="button" className="icon-button" aria-label="Close search" onClick={onClose}>
          ×
        </button>
      </div>

      <form role="search" className="search-overlay__form" onSubmit={(event) => event.preventDefault()}>
        <label className="field">
          <span className="field__label">Keyword</span>
          <input
            ref={keywordRef}
            type="search"
            className="field__input"
            placeholder="Try “tent” or “camera”"
            value={draft.keyword}
            onKeyDown={(event) => {
              // Enter searches. The inline panel stays open, so the results update under it. On the mobile sheet Enter
              // (the keyboard's Search key) is Apply, so the sheet still searches only through Apply.
              // Enter that only confirms an IME composition (Japanese, Chinese, ...) is not a search.
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (autoSearch) commitNow(draft);
                else applySearch();
              }
            }}
            onChange={(event) => {
              onDraftChange({ ...draft, keyword: event.target.value, keywordTouched: true });
              scheduleTypingSearch();
            }}
          />
        </label>

        <fieldset className="search-overlay__group">
          <legend className="field__label">Dates</legend>
          <div className="row">
            <label className="field">
              <span className="field__label">Start date</span>
              <input
                type="date"
                className="field__input"
                value={draft.startDate ?? ""}
                onChange={(event) => changeDate("startDate", event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">End date</span>
              <input
                type="date"
                className="field__input"
                value={draft.endDate ?? ""}
                onChange={(event) => changeDate("endDate", event.target.value)}
              />
            </label>
          </div>
          {errors.dates ? <p className="field__error">{errors.dates}</p> : null}
        </fieldset>

        <fieldset className="search-overlay__group">
          <legend className="field__label">Price per day</legend>
          <div className="row">
            <label className="field">
              <span className="field__label">Minimum price</span>
              <input
                className="field__input"
                inputMode="numeric"
                value={draft.minPriceText}
                aria-invalid={errors.minPrice ? true : undefined}
                onChange={(event) => {
                  onDraftChange({ ...draft, minPriceText: event.target.value.replace(/[^0-9,]/g, ""), minPriceTouched: true });
                  scheduleTypingSearch();
                }}
              />
            </label>
            <label className="field">
              <span className="field__label">Maximum price</span>
              <input
                className="field__input"
                inputMode="numeric"
                value={draft.maxPriceText}
                aria-invalid={errors.maxPrice ? true : undefined}
                onChange={(event) => {
                  onDraftChange({ ...draft, maxPriceText: event.target.value.replace(/[^0-9,]/g, ""), maxPriceTouched: true });
                  scheduleTypingSearch();
                }}
              />
            </label>
          </div>
          {errors.minPrice ? <p className="field__error">{errors.minPrice}</p> : null}
          {errors.maxPrice ? <p className="field__error">{errors.maxPrice}</p> : null}
          <div className="search-overlay__sliders">
            <input
              type="range"
              min={PRICE_FLOOR}
              max={PRICE_CEILING}
              step={5}
              value={minimumPrice}
              aria-label="Minimum price slider"
              onChange={(event) => {
                const nextPrice = Math.min(Number(event.target.value), maximumPrice);
                moveSlider({ ...draft, minPriceText: formatPrice(nextPrice), minPriceTouched: true });
              }}
              onPointerDown={watchSliderRelease}
              onPointerUp={releaseSlider}
              onKeyUp={releaseSlider}
              // A drag can end without a pointerup on the slider (cancelled by scrolling, released outside it). Settle
              // it there, so the move is not left pending for the next Tab onto the slider.
              onPointerCancel={releaseSlider}
              onBlur={releaseSlider}
            />
            <input
              type="range"
              min={PRICE_FLOOR}
              max={PRICE_CEILING}
              step={5}
              value={maximumPrice}
              aria-label="Maximum price slider"
              onChange={(event) => {
                const nextPrice = Math.max(Number(event.target.value), minimumPrice);
                moveSlider({ ...draft, maxPriceText: formatPrice(nextPrice), maxPriceTouched: true });
              }}
              onPointerDown={watchSliderRelease}
              onPointerUp={releaseSlider}
              onKeyUp={releaseSlider}
              onPointerCancel={releaseSlider}
              onBlur={releaseSlider}
            />
          </div>
        </fieldset>
      </form>

      <div className="search-overlay__footer">
        <Button variant="ghost" onClick={clearFilters}>
          Clear
        </Button>
        <Button onClick={applySearch}>Apply</Button>
      </div>
    </div>
  );

  if (presentation === "sheet") {
    return <ModalPortal isOpen>{<div className="search-overlay-sheet">{panel}</div>}</ModalPortal>;
  }
  return panel;
};
