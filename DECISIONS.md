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

- **Design:**
  - *ID check (wizard gate).* Lives in `MyListingsPage` (`requestAddListing`), in front of the "Add listing" button only, because that is the one entry point product asked to gate; edit and hide are left to the API. It reads `Profile.idVerification` from the existing `useProfile` query. A cached `verified` opens the wizard at once (no extra request, no change for verified members). Any other cached value is re-fetched before the member is turned away, so someone who has just passed the ID check in another tab is not blocked by a stale profile. If not verified, the wizard stays closed and an inline notice (`IdVerificationNotice`) says why, with wording per state (unverified, pending, rejected), and links to the Trust Center. If the profile hasn't loaded yet, the click waits for it. If it can't be loaded, the member is told we couldn't check their account; we fail closed rather than open the wizard.
  - *Recognising `EMAIL_NOT_VERIFIED`.* `isEmailNotVerified(error)` in `src/api/errors.ts` matches on `ApiError.code`, never the message text. The page routes that one error to `EmailVerificationNotice` ("Verify your email to manage listings", link to `/account/verify-email`); every other error keeps the generic toast. In the wizard (publish, save changes) the notice is passed through the wizard's existing `error` slot so it appears next to the button that failed and the wizard stays open. For hide/show it appears above the list. The notice names the email explicitly: a member with a verified ID and an unverified email reaches this point, and an ID message would contradict the gate they just passed. It is persistent (`role="alert"`, not a toast) so the link doesn't disappear after five seconds.
  - *Session refresh.* Cause of the QA bug: the catalog reads `emailVerified` from the session cookie claims, which are only issued at sign-in. `verifyEmail()` updated the account but not the cookie, so the claim stayed false until a new sign-in. Fix in two places: (1) `VerifyEmailPage` calls `api.refreshSession()` right after a successful verification (via `refreshSessionClaims`, which also updates the cached `["session"]` query); a failed refresh is not reported as a failed verification. (2) As a safety net, the listing mutations (`withCurrentSession` in `listings/hooks.ts`) catch `EMAIL_NOT_VERIFIED`, refresh the session once, and retry only if the new claims say verified. That covers verifying in another tab or device, or a refresh that failed in (1). A refused write changed nothing, so the retry is safe, and it happens at most once.
- **Shared components used or extended:** `Button` (`loading` while the ID is being checked), `SlideOutDrawer` through `ListingWizard`'s `error` prop, `Toast` for the generic and "couldn't check" errors, the global `.banner` style for the notices. No changes to shared components were needed, so nothing here overlaps with the FE-3 `ModalPortal`/`Button` work. An inline notice was chosen over a pop-up for the ID gate: it needs no focus management and stays visible while the member reads it.
- **What changes when the lending rule is settled:** the rule is in one function on the client (`requestAddListing`) and one on the server. Once product decides, the server should own it and return a single reason code (for example `LENDER_NOT_VERIFIED` with which requirement is missing), and the client should ask the server ("can I lend?") instead of re-implementing the rule from `Profile`. If it becomes "ID and email", the gate also checks `emailVerified` up front so nobody fills in the wizard only to be refused at the end. The two notices would then become one checklist-style notice listing what is still missing.
- **Tests added** (written first, red then green; the commits show each cycle). `MyListingsPage.test.tsx`: the wizard stays closed with the right message and a Trust Center link for unverified, pending and rejected IDs; the round trip through the Trust Center then opens the wizard; a stale cached profile is re-checked before blocking; a click before the profile has loaded waits for it; a failed profile check is reported and the wizard stays closed; a late ID check does not replace a wizard the member opened meanwhile (found in review); `EMAIL_NOT_VERIFIED` on publish, edit and hide shows the verify-email link instead of the generic error and changes nothing; the notice clears when the wizard is opened again; verify the email then publish in the same session; a session older than the verification is re-issued once and the publish succeeds; the same for hide; no retry when the re-issued session is still unverified or the refresh fails, and never more than one retry; other errors keep the generic toast. `VerifyEmailPage.test.tsx`: the cached session claims follow the refresh; a failed refresh still shows the email as verified. The existing add/edit/hide tests cover fully verified members.
- **Open questions for product:** Which rule wins: ID, email, or both? Should edit and hide also need a verified ID (today only add does)? Should "pending" members be allowed to prepare a draft listing that goes live when the check passes? Following the verify-email link from inside the wizard loses what was typed; should drafts be kept?

## Anything else

Problems you noticed but did not fix, and why.
