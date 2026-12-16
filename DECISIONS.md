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

- **What I found:** the most serious problem in `AddressListCard` is that a failed refresh *after* a successful save is reported as a failed save. The UI rolls back or keeps a deleted row, and its versions go stale, so the next action fails as well. I reproduced this, the overlapping-actions `STALE_VERSION` case and the "error plus empty state" case against the fake API with throwaway tests (`failNext`, `setLatency`) before writing the comments.
- **Refactor:** none. The review is comments only, so the PR author can choose the fix. The main suggestion is to move to `useQuery`/`useMutation` with invalidation, plus FE-3's dialog mode and `Button` variants for the delete confirmation.
- **Tests:** none committed. REVIEW.md lists the tests I would ask for with the fix.
- **Next steps / risks:** product needs to decide what happens when the default address is deleted (comment 8).

## Anything else

Problems you noticed but did not fix, and why.
