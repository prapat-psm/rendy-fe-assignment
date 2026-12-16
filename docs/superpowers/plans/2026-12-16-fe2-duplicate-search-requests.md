# FE-2 Duplicate Search Requests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One `searchListings` request (and one `search_submitted` event) per search the visitor makes: a pause in typing, Enter, Apply, picking both dates, releasing a slider. Opening the panel sends nothing. Same word after Clear searches again. Mobile sheet searches only on Apply.

**Architecture:** Only `src/features/search/SearchOverlay.tsx` changes. Searches start from the visitor's events (change, Enter, release, Apply), never from an effect that watches the draft. `AppShell` (shared with FE-1) is not touched.

**Tech Stack:** React 18, React Router 6, TanStack Query 5, Vitest + Testing Library (fake timers), in-memory fake API (`api.control.calls`).

**Spec:** README.md, ticket FE-2.

## Root cause (systematic-debugging, Phase 1 evidence)

Instrumenting the typing-pause effect while typing `lens` showed it re-armed twice *after* the search, with the same keyword, because `onCommit` was a new function each time (`AppShell` re-renders on navigate and on the URL→draft sync). Result: `searchListings` called twice with `{ q: "lens" }`.

Other causes found by reading the code:
1. Enter / Apply / dates / slider release call `onCommit` directly but never cancel the timer the same edit started.
2. `draftFromParams` sets `*Touched` from the URL, so opening the panel on `/?q=tent` satisfies the effect's guard and searches.
3. Sliders search on every `pointerup`/`keyup`, even when they did not move (Tab onto a slider).
4. On the mobile sheet, Enter, dates and slider release still search, but the ticket says only Apply should.

## Global Constraints

- Keep routes, labels (`Keyword`, `Start date`, `End date`, `Minimum price`, `Maximum price`, `Minimum price slider`, `Maximum price slider`), button names (`Apply`, `Clear`, `Search listings`) and headings.
- Keep `src/test-utils/`, `createFakeApi`, `control`, `LendlotApi` unchanged.
- Don't add deduplication in `commitSearch`: an explicit repeat (Enter, Apply, same word after Clear) must reach the server.

## Review Focus

- A draft change that comes from the URL (Back/Forward, category link, FE-1 sync) must never send a request.
- Timer outliving the panel (close, unmount, switch to sheet).
- Keyboard slider use (Tab, arrows).
- Typing in a price field then dragging the slider.

## Tasks (each one: RED → verify fail → GREEN → verify pass → commit)

- [ ] **1. Typing pause sends one request.** App test `AppShell.searchRequests.test.tsx`: type `lens`, settle, expect exactly one `searchListings({ q: "lens" })` and one `search_submitted`. GREEN: keep `onCommit` in a ref and drop it from the effect deps.
- [ ] **2. Enter right after typing sends one request.** App test. GREEN: keep the timer id in a ref; Enter clears it before committing.
- [ ] **3. Slider release sends one request; opening on `/?q=tent` sends nothing.** App tests. GREEN: remove the draft-watching effect; text fields schedule the pause from `onChange`; sliders, dates, Apply cancel it and commit now.
- [ ] **4. Unmoved slider sends nothing (Tab key-up, click on thumb).** GREEN: `sliderMovedRef`, set in `onChange`, consumed on release.
- [ ] **5. Typed price then slider release sends only the release.** Component test. GREEN: slider `onChange` cancels the pending typing search.
- [ ] **6. Closing during the pause sends nothing.** Component test. GREEN: cancel on close and unmount.
- [ ] **7. Clear during the pause sends nothing; same word typed again searches again.** Component test. GREEN: cancel on Clear.
- [ ] **8. Mobile sheet searches only on Apply.** Component test (Enter, dates, slider). GREEN: `autoSearch = presentation === "inline"` gates them.
- [ ] **9. Lock in: both dates → one request, Apply → one request, same word after Clear in the full app, parent re-render does not re-search.** Regression tests.
- [ ] **10. Refactor, DECISIONS.md, full verification** (`npm test`, `npm run typecheck`, `npm run build`).
