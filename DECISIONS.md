# Decisions

Fill in one section per ticket. Short is fine; we read every line. Say what you found, not only what you changed.

## FE-1: Letters disappear from the header search

- **Cause:**
- **Fix:**
- **Tests added:**
- **Next steps / risks:**

## FE-2: Searches sent twice

- **Cause:**
- **Fix:**
- **How FE-1 and FE-2 affect each other:**
- **Tests added:**
- **Next steps / risks:**

## FE-3: Bank account pop-ups

- **Cause:**
- **Fix (ModalPortal API, Button API):**
- **How existing ModalPortal callers stay unchanged:**
- **Tests added:**
- **Next steps / risks:**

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
