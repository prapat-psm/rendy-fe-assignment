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
