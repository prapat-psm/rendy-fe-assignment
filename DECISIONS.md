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

## Code review (REVIEW.md)

- **Cause:** `AddressListCard` keeps server state by hand. Its `try` blocks treat "the refresh after a save failed" as "the save failed", so the screen rolls back, or keeps a deleted row, while the server has already changed. Its versions then go stale, so the next action fails too. The `getProfile` refetch it awaits doesn't touch address data, and it is the most likely call to fail.
- **Fix:** test-first, following the superpowers TDD workflow (plan in `docs/superpowers/plans/`). Each cycle: write the failing tests, watch them fail for the expected reason, then write the smallest fix. Cycle 1: no rollback after a successful save. Cycle 2: row actions disabled during set default, and `CONFLICT` reloads the list and explains. Cycle 3: load error with "Try again", the list stays visible during a delete, and Escape is ignored mid-delete. Then a refactor to `features/address/hooks.ts` (`useQuery`/`useMutation` with invalidation), with every test kept green.
- **Tests added:** 6 in `AddressListCard.test.tsx`. They cover refresh failure after set default and after delete, overlapping actions, a stale-version delete, a load error and retry, and delete in progress. The 3 existing tests are unchanged and still pass.
- **After AI review:** the "Address deleted" toast moved from `mutate()`'s per-call `onSuccess` (skipped by TanStack Query once the component unmounts) to a hook-level `onDeleted` in `useDeleteAddress`, so a delete that finishes after the visitor leaves the page is still confirmed. Test (red first): leave the page during a slow delete.
- **Next steps / risks:** move the delete dialog onto FE-3's `ModalPortal` dialog mode and `Button` variants once that merges, which also covers focus. Decide with product what deleting the default address should do (REVIEW 8). The set-default flow still sends the whole address because the API has no partial update.

## Anything else

Problems you noticed but did not fix, and why.
