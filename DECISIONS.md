# Decisions

Fill in one section per ticket. Short is fine; we read every line. Say what you found, not only what you changed.

## FE-1: Letters disappear from the header search

- **Cause:** `AppShell` copied the URL into the search draft on every URL change (`useEffect(..., [searchParams])`). A search moves the URL only after its results load, so on a slow connection the URL for "ca" lands while the field already says "cam", and the sync overwrites it with "ca". Related: every search navigated when its own request finished, so an older search answering late (or after a newer one, or after Clear) could still move the page to older results.
- **Fix:** (`src/app/layout/AppShell.tsx`, done test-first: each red test is committed before its fix)
  - When the panel's search navigates, it records the target href in a one-shot ref. The URL-to-draft sync skips exactly that one change (and clears the ref), because the draft already holds that search plus anything typed since. Every other change still syncs: Back/Forward, links, first load. A first version marked panel entries with history state; review pointed out that state sticks to the entry and would also skip later navigations that carry it along, so it was replaced (test added for that case).
  - Each search takes an increasing id and only the latest one navigates when its request finishes. Clear bumps the id, and so does any URL change the panel did not make (Back, a link), so a search still loading can't pull the visitor back. The older request still runs and fills the cache. Typing continuously faster than the latency means results update when typing pauses, not per letter; intended.
- **Tests added:** `src/app/layout/AppShell.headerSearch.test.tsx`, whole app, fake API latency 1500 ms, fake timers:
  - the QA steps ("ca", wait, "m"); several letters across several slow searches;
  - an older search answering after a newer one; no flash of results for a word already typed past; Clear while a search loads; an invalid draft (min > max) neither cancels the last valid search nor loses what was typed; a failed older search leaves the field alone; a category link clicked while a search loads is not undone;
  - a navigation that carries the panel entry's history state along still syncs the field;
  - safety net (passing before and after, failing if the sync were just removed): Back/Forward update field and header; a category link resets the field.
- **Next steps / risks:** Older requests are not cancelled (`LendlotApi` takes no `AbortSignal`); passing React Query's `signal` through would save bandwidth. Back while the panel is open re-syncs the draft and the typing timer may re-send the same search: FE-2's area. If FE-2 restructures `commitSearch`, keep the one-shot `panelNavigationHrefRef` skip and the "latest search wins" guard (including the bump on URL changes the panel did not make). If the latest search fails, the page still moves to it and shows the existing "Search isn't working right now" + Try again state; intended.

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

- **Cause:** `ModalPortal` only portals its children into `<body>` and locks scroll. It has no dialog semantics, no keyboard handling and no focus management, and the three Payouts pop-ups did none of it themselves (only the delete one had a bare `role="dialog"` with no name and no `aria-modal`). The delete confirmation also drew its own `.modal-btn` buttons because `Button` had no secondary or destructive variant and no 48 px size.
- **Fix (ModalPortal API, Button API):**
  - `ModalPortal` takes an optional `dialog` prop: `{ labelledBy, describedBy?, onClose?, initialFocusRef?, returnFocusRef? }`. With it, the children are wrapped in a `role="dialog"` `aria-modal="true"` element labelled by the caller's title id. On open, focus moves to `initialFocusRef` or the first focusable element. Escape calls `onClose` (leave it out to ignore Escape, e.g. while saving). Tab and Shift+Tab wrap inside, and focus that lands outside is pulled back. On close, focus goes back to `returnFocusRef` or to whatever had focus when the dialog opened (captured during render, so `autoFocus` inside can't hide it). Keys are handled on `document` so Escape and Tab still work after the focused button turns disabled and focus drops to `<body>`. A small stack makes only the innermost open dialog react.
  - `Button`: new `secondary` and `destructive` variants and an `m` size (48 px). `primary`/`s` stay the defaults.
  - Payouts: all three pop-ups use the dialog mode and shared `Button` (size `m` in footers). Add focuses the Bank select and ignores Escape while saving. Remove focuses Cancel so Enter can't remove an account by accident, and keeps the accessible name "Remove account" while busy (spinner and `aria-busy` instead of "Removing…"). "Bank account removed" sends focus back to "Add bank account" on close, because the row that started the flow is gone by then. The old `.modal-btn` styles are deleted.
- **How existing ModalPortal callers stay unchanged:** the dialog mode is opt-in. Without `dialog` the render path is the same `createPortal(children, document.body)` with no wrapper element, and the new effects return early, so the search sheet, `SlideOutDrawer` (which manages its own dialog) and the address delete confirmation behave exactly as before. A test pins this: no wrapper, no role, no focus change, Escape ignored, scroll lock as before.
- **How it was built:** test-first (superpowers TDD workflow, plan in `docs/superpowers/plans/2026-12-16-fe3-accessible-dialogs.md`). Each behaviour has a red commit with the failing test and a green commit with the code, so `git log` shows the order. The legacy-mode tests came first as characterisation tests (they pass on the old code by design) to guard "existing callers unchanged" through every step.
- **Tests added:** `ModalPortal.test.tsx` (legacy mode unchanged; role, `aria-modal` and name; initial focus default and via ref; Tab/Shift+Tab wrap, skipping disabled; focus recovery from `<body>` and from outside; Escape closes and returns focus; Escape ignored without `onClose`; `returnFocusRef`; only the innermost dialog handles Escape). `Button.test.tsx` (each variant and size, defaults, destructive loading keeps its name). `PayoutsPage.test.tsx` (each of the three pop-ups end to end: dialog name and description, initial focus, trap, Escape, Escape ignored while saving, focus return, shared buttons).
- **After AI review:** the remove pop-up can no longer be dismissed mid-request (Escape ignored, Cancel and Close disabled), and Close on the add pop-up is disabled while saving like Cancel. The dialog now moves focus on every Tab itself, so the cycle is exactly its own focusable list (controls in a disabled `fieldset` are skipped, any non-`false` `contenteditable` counts). The opener capture only flips state in effects, so a render React throws away can't skip or wipe it; StrictMode, Suspense, autoFocus and unmount-while-open tests guard it.
- **Next steps / risks:** the page behind is not made `inert`/`aria-hidden`, so a screen reader's virtual cursor can still reach it in browsers that ignore `aria-modal`; making the app root `inert` while a dialog is open is the next step. Backdrop click to close is not part of the opt-in yet. The focusable query has no visibility check (jsdom has no layout), ignores positive `tabindex` order and shadow DOM, so a focusable element hidden with CSS would be in the Tab cycle. `SlideOutDrawer` and the address delete confirmation could move onto the dialog mode later, after checking their own tests.

## FE-4: Open booking disappears

- **Cause:** `BookingsPage` decided what to render from `booking.isError` alone. React Query v5 keeps the last good `data` when a background refetch (window focus after `staleTime`, invalidation) fails, but it also flips the query to `status: "error"`. So any failed refresh of `getBooking` matched `bookingId && isError && !denied` and the whole page (list and drawer) was swapped for "Couldn't load bookings", even though the booking was still in hand. A second, quieter problem: a denial was stored as an error next to the old cached booking, so if a denial was followed by a failed refresh the page would fall back to the cached booking and show it again.
- **Fix:** `useBooking` now treats a denial (`FORBIDDEN` / `NOT_FOUND`) as an answer and resolves it to `null` instead of throwing. That replaces the cached booking, so nothing stale can come back. Only real failures stay errors. `BookingsPage` derives the role from `data` (`undefined` = nothing known yet, `null` or someone else's booking = "This page isn't available") and shows "Couldn't load bookings" only when there is an error and no data at all, i.e. the first load on this visit failed. The list already handled its own refetch errors this way (`isError && !data`).
- **Tests added (TDD, test first):** in `BookingsPage.test.tsx`. First two characterization tests that already passed and must keep passing: a first-load failure shows "Couldn't load bookings" and "Try again" recovers; a refresh that returns a booking now belonging to someone else shows "This page isn't available". Then one red-green cycle per bug: (1) a failed refresh keeps the drawer and the list (red: drawer gone); (2) a denied refresh shows "This page isn't available" and a later failed refresh does not bring the booking back (red: the stale booking reappeared). Each cycle is its own commit with the red output in the message.
- **Review follow-up:** after a failed refresh the drawer now says "Couldn't refresh this booking. Showing saved details." in a `role="status"` region with "Try again", so the person knows the details may be old (e.g. the lender cancelled while they were offline) and screen readers announce it. Test: "tells the person a refresh failed and lets them try again" (red first: no status region). Second review round: the `role="status"` region now stays mounted (empty) while the drawer is open so screen readers announce the change, "Try again" sits outside it, and while the retry is in flight the region says "Refreshing…" and the button is disabled. Tests (red first): empty status region on open, button outside the region, slow retry that fails again.
- **After AI review (round 3):** "Try again" uses `aria-disabled` instead of `disabled` while the retry runs, so keyboard focus stays on it and a second press sends nothing; when the retry works and the button goes away, focus moves to the drawer instead of falling to `<body>`. The retry tests use 1000 ms latency so a slow machine still sees the retry in flight. Tests (red first): focus kept during the retry, focus on the drawer after it works.
- **Next steps / risks:** the same "error with data" pattern is worth checking in other screens that branch on `isError` (e.g. listing detail). Actions in the drawer (when they exist) should probably be disabled while the details are known to be stale.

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
