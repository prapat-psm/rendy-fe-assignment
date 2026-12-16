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
