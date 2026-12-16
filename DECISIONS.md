# Decisions

Fill in one section per ticket. Short is fine; we read every line. Say what you found, not only what you changed.

## FE-1: Letters disappear from the header search

- **Cause:**
- **Fix:**
- **Tests added:**
- **Next steps / risks:**

## FE-2: Searches sent twice

- **How I worked:** first I found the root cause, then fixed it test-first, with a separate red/green commit for each behaviour (Superpowers `systematic-debugging` → `writing-plans` → `test-driven-development`). The plan and the evidence are in `docs/superpowers/plans/2026-12-16-fe2-duplicate-search-requests.md`. Each `fix(search)` commit message says which test was red and why.
- **Cause:** the desktop panel searched from a `useEffect` that watched the draft, its `*Touched` flags and `onCommit`, and armed its 400 ms timer again whenever any of them changed:
  - `onCommit` is a new function on every `AppShell` render, and each search re-renders `AppShell` (navigate, then the URL→draft sync). I logged the effect while typing `lens`: it armed twice more after the search with the same keyword, and `searchListings({ q: "lens" })` ran twice (step 1).
  - Enter, Apply, dates and slider release searched directly but never cancelled the timer from the same edit (steps 2 and 3).
  - `draftFromParams` marks URL fields as touched, so opening the panel on `/?q=tent` met the effect's guard and searched (step 4).
  - Smaller: sliders searched on every `pointerup`/`keyup`, even without moving. Tab onto a slider counted. The mobile sheet searched on Enter, dates and slider release, even though it should search only on Apply.
- **Fix (`SearchOverlay.tsx` only):** a search now starts only from something the visitor does, never from an effect.
  - The keyword and price fields start the typing pause from `onChange`.
  - Enter, Apply, both dates and slider release go through `commitNow`, which cancels any search that is still waiting first.
  - A slider searches on release only if it moved, and moving it drops a pending typed-price search.
  - Clear, closing the panel, unmounting it and switching to the mobile sheet cancel a pending search. This is on purpose: text typed less than 400 ms before Escape or close is not searched, because closing is not a search action. The text stays in the draft and is searched on the next search action.
  - `onCommit` is read through a ref.
  - One `autoSearch` flag limits everything except Apply to the inline panel. On the mobile sheet, Enter (the keyboard's Search key) runs Apply, so the sheet still searches only through Apply. Prapat confirmed this after the PR review.
  - A slider move is also settled on `pointercancel` and `blur`, so a drag that ends without a `pointerup` on the slider can't leave a search pending for the next Tab.
  - Enter that only confirms an IME composition (Japanese, Chinese) does not search (`isComposing`), found in the AI review.
  - Closing the panel also forgets a slider move whose release never came (Escape before the arrow key is released), so tabbing past the slider after reopening sends nothing. Found in the AI review.
  - I did not add deduplication to `commitSearch`, so an explicit repeat (Enter, Apply, the same word after Clear) still reaches the server, as the ticket asks.
- **How FE-1 and FE-2 affect each other:** FE-1's bug (the URL→draft sync overwriting typed text) also fed FE-2, because the overwrite changed the draft and armed the old effect again. Now searches are tied to events, so no draft change that comes from the URL (Back/Forward, a category link, FE-1's sync) can send a request. FE-2 doesn't touch `AppShell`, so FE-1's guards there stay as they are.
- **Tests added:**
  - `src/app/layout/AppShell.searchRequests.test.tsx` drives the whole app and counts `searchListings` calls and `search_submitted` events for these cases: a typing pause, Enter, slider release, both dates, Apply, opening on `/?q=tent`, Tab or click on an unmoved slider (also with real `user.tab()`), an invalid price range on Enter/Apply, the same word after Clear, and staying quiet after a search.
  - `SearchOverlay.test.tsx` adds unit cases: a long slider drag after a typed price, Escape or Clear during the pause, the mobile sheet searching only through Apply (Enter = Apply), a lost slider release (`pointercancel`, blur), unmount during the pause, a parent re-rendering with a new `onCommit`, opening with a draft from the URL, and keyboard slider moves.
  - 11 of these fail against the original `SearchOverlay.tsx`.
- **Next steps / risks:**
  - Each separate arrow-key release on a slider is one search. A short debounce on keyboard releases would fix that if analytics care.
  - `commitSearch` could drop a search identical to one still loading. TanStack Query already shares an in-flight fetch for the same key.

## FE-3: Bank account pop-ups

- **Cause:**
- **Fix (ModalPortal API, Button API):**
- **How existing ModalPortal callers stay unchanged:**
- **Tests added:**
- **Next steps / risks:**

## FE-4: Open booking disappears

- **Cause:**
- **Fix:**
- **Tests added:**
- **Next steps / risks:**

## FE-5: Failed photo upload

- **Cause (both problems):**
- **Fix:**
- **Tests added:**
- **Next steps / risks:**

## FE-6: Only verified members can add listings

- **Design:** where the ID check lives, how `EMAIL_NOT_VERIFIED` is recognised and shown, how the session is refreshed.
- **Shared components used or extended:**
- **What changes when the lending rule is settled:**
- **Tests added:**
- **Open questions for product:**

## Anything else

Problems you noticed but did not fix, and why.
