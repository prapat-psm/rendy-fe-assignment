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
  - *Photo stays after a failure:* `AvatarUploadSection` set `pendingFile` to show the preview and only cleared it after `mutateAsync` resolved. The `catch {}` swallowed the error, so on any failure (`uploadAvatar` or the follow-up `updateProfile` inside the same mutation) `pendingFile` stayed set: the preview of the unsaved photo stayed on screen and nothing was shown. The saved profile was never changed, which is why a reload brought the old photo back.
  - *Blob URL leak:* `URL.createObjectURL(pendingFile)` ran in the render body and was never revoked. Every re-render during the upload (each progress tick, any parent re-render) minted a new blob URL holding the file in memory, and none of them were ever released.
- **Fix:** the change handler creates exactly one preview URL per chosen photo and stores it in state; a `useEffect` keyed on that URL revokes it in its cleanup, so it is released when the upload ends (success or failure) or the page unmounts. StrictMode's double effect run only happens on mount, when there is no preview yet, so it cannot revoke a URL still on screen. The preview is cleared in `finally`, so on failure the saved `avatarUrl` is shown again. A failure sets an inline `role="alert"` message ("Your photo didn't upload, so we kept your previous one. Please try again.", or "Your photo didn't upload. Please try again." for a member with no photo yet) next to the button, using the same slot as the validation error; it clears when the member picks another file. I chose an inline alert over a toast so the message does not disappear before the member reads it, and screen readers still announce it.
- **Tests added** (`AvatarUploadSection.test.tsx`): preview shows a `blob:` URL with a progress bar during the upload, then the saved URL; failure of `uploadAvatar` and of `updateProfile` each restore the old photo, show the alert, leave the profile unchanged and re-enable "Change photo"; the alert clears on a successful retry; exactly one blob URL is created per photo and it is revoked on success, on failure, and on unmount mid-upload. Written test-first (red, then green, one behaviour per cycle; see the commit history): cycle 1 failed upload/save, cycle 2 clearing the message on retry, cycle 3 one revoked URL per photo (old code made 5 per upload and revoked none), cycle 4 revoke on unmount (the first, minimal cycle-3 fix revoked only when the request ended, so this test drove the move to `useEffect`), cycle 5 (from review) no mention of a previous photo when the member had none, cycle 6 (from review) the underlying error is logged with `console.error` (as `AddressListCard` does) so support can tell a network failure from a refusal; a test also guards that a validation message replaces the upload-failure message. A later refactor from review (no new test, all green) creates the URL in the change handler together with the state that shows it, so the preview appears on the first render instead of one render after an effect. The preview-with-progress test already passed on the old code; it guards that the revert does not break the preview.
- **Next steps / risks:** when `uploadAvatar` succeeds but `updateProfile` fails, the uploaded file is orphaned on the CDN; the backend should expire unreferenced uploads, or the client could retry just the `updateProfile` step with the uploaded URL instead of re-uploading. The message does not distinguish a network failure from a server refusal (for example `FILE_TOO_LARGE`, which client validation already blocks); if the API grows more refusal codes, map them to specific messages. Navigating away mid-upload still lets the request finish and update the profile, which is probably what the member wants.

## FE-6: Only verified members can add listings

- **Design:** where the ID check lives, how `EMAIL_NOT_VERIFIED` is recognised and shown, how the session is refreshed.
- **Shared components used or extended:**
- **What changes when the lending rule is settled:**
- **Tests added:**
- **Open questions for product:**

## Anything else

Problems you noticed but did not fix, and why.
