# Code review

A teammate opened a pull request that touches `src/features/address/AddressListCard.tsx`. It works in the happy path and its tests pass. Review the whole file as it stands now, as you would on a real pull request.

Write your comments below. For each one give the line or lines, what is wrong or risky, why it matters to a user or to the next engineer, and what you would suggest. Mark each as **blocking**, **should fix** or **nit**. Put the most important first.

You may also refactor the component, but you do not have to. If you do, keep the visible tests passing and say in `DECISIONS.md` what you changed and why.

## Summary

Thanks for this. The happy path is solid and the tests read well. My main concern is that the component treats "a follow-up step failed" as "the change failed". When the server has already saved a change but the refresh that follows fails, the UI tells the user the opposite of what happened and keeps stale versions, so the next action fails too. Most of the other comments follow from hand-rolling server state (loading, error, versions, refetch) in `useState` instead of React Query, which the rest of the app uses.

Every behaviour claim below is backed by a test in `AddressListCard.test.tsx` that I wrote first and watched fail against the original file (TDD). I then fixed the component until it passed. The "What this branch fixes" section at the end maps each comment to its test.

## Comments

### 1. **Blocking**: a failed refresh after a successful save is reported as a failed save (lines 91–109, 139–146)

`handleSetDefault` and `handleDelete` run the mutation, then `refreshOwnProfile()`, then `loadAddresses()`, all in one `try`. If anything after the mutation throws, the `catch` treats the whole operation as failed.

- **Set default:** `updateAddress` succeeds, `getProfile` fails. The `catch` puts back `previousAddresses` and shows "Network request failed". The screen says Home is still the default, but the server has Studio as default. Both old versions are now stale, so the next "Use as default" or "Delete" on either address fails with `STALE_VERSION`.
- **Delete:** `deleteAddress` succeeds, `getProfile` fails. The user sees "We couldn't delete this address" and the address stays on screen. If they try again they get `NOT_FOUND`, so they see "We couldn't delete this address" again, for an address that no longer exists.

**Why it matters:** the user sees the opposite of what happened and can get stuck, unable to fix it without reloading. It also explains support tickets like "I deleted it but it's still there".

**Suggest:** split "the mutation failed" from "the refresh failed". Roll back and show an error only when the mutation throws. After it succeeds, always reload the list (in a `finally`, or through `invalidateQueries`), and never let a failed refresh undo a saved change. This is much simpler with `useMutation` and `onSettled: () => queryClient.invalidateQueries({ queryKey: addressKeys.all })` (see 5).

### 2. **Blocking**: `refreshOwnProfile` fetches data this screen doesn't use, and can only cause failures (lines 36–38, 105, 140)

`Profile` (`src/api/types.ts`) has no address or city field, so fetching it after every address change does nothing useful here. It adds a request to the critical path and, as comment 1 shows, is the most likely thing to break a successful save. It is also a blocking `fetchQuery` with `staleTime: 0` where a non-blocking `invalidateQueries` would be enough.

**Why it matters:** an extra round trip on every action, and the failure mode in 1. The next engineer will assume something on the profile depends on addresses and be afraid to remove it.

**Suggest:** remove it. If something really depends on the default address (for example the city renters see, mentioned on the page), invalidate *that* query, without awaiting it, and add a comment naming it. If the call is there for a backend side effect, that belongs in the API, not in a UI refetch.

### 3. **Blocking**: actions can overlap and use stale versions (lines 75–76, 186, 196)

"Delete" is disabled only while `loading`, not while `settingDefaultAddressId` is set. Click "Use Studio as default", then right away "Delete Home" → "Delete address". `updateAddress` bumps Home's version on the server (3 → 4), but the list on screen still has version 3, so the delete fails with `STALE_VERSION` and the user sees "We couldn't delete this address". (I reproduced this with `setLatency`.) The same thing happens if the set-default reload in comment 1 fails.

More generally, `STALE_VERSION` is never handled. The server's hint ("This address changed. Reload and try again.") is either hidden behind a generic message (delete) or shown while the list stays stale, so "try again" keeps failing (set default).

**Why it matters:** a user doing two quick, reasonable things gets an error and has to reload the page.

**Suggest:** disable all row actions while any mutation for this list is pending (or queue them). On `CONFLICT`/`STALE_VERSION`, reload the list and say "This address was changed somewhere else. We've refreshed it, please try again." Do not retry silently with the new version: the user should look at what changed first.

### 4. **Should fix**: a load error looks like an empty address book, with no way to retry (lines 58–65, 153–157, 159–207)

When `listAddresses` fails, `addresses` stays `[]`, so the user sees the error banner **and** "You haven't saved an address yet." There is no "Try again". The banner also shows the raw transport message ("Network request failed") instead of the fallback text. Treating `NOT_FOUND` as "no addresses" (line 59) hides real errors too: the list endpoint should return `[]`, not 404, and if it ever does return 404 that is a bug we want to see.

**Why it matters:** a user on a bad connection is told their addresses are gone, and may add them again, creating duplicates.

**Suggest:** use three separate states: loading, error (with "Try again", like `HomePage`'s search error) and loaded. Show friendly copy that you control, and log `err.message`. Drop the special case for `NOT_FOUND`, or add a comment linking to the API contract that requires it.

### 5. **Should fix**: server state is kept by hand instead of with React Query (lines 27–34, 40–73)

Every other feature (`bookings/hooks.ts`, `listings/hooks.ts`) uses `useQuery`/`useMutation`. Here, list, loading, error, refetch and "initial load settled" are all done by hand, which is why 1, 3, 4 and 6 are possible. Specific problems:

- No cancellation or race guard. Two `loadAddresses` calls in flight (one from set default, one from delete) can finish out of order, and the older response wins. Under `StrictMode` (`main.tsx`) the mount effect runs twice in dev and sends two requests.
- `initialLoadSettled` is read from the closure of the render that started the call. It works only because the first call comes from the first render. `onInitialLoadSettled` has no caller (`AddressesPage` doesn't pass it), so it is untested code.
- The `eslint-disable-next-line react-hooks/exhaustive-deps` (line 42) hides the fact that `loadAddresses` changes every render.
- `onAddressesLoaded` pushes server data up to the parent through a callback. With a shared `useAddresses()` hook the page could read `data.length` itself.

**Suggest:** add `features/address/hooks.ts` with `useAddresses()` (sorting in `select`) and `useSetDefaultAddress()`/`useDeleteAddress()` mutations that invalidate `addressKeys.all` on settle. Optimistic updates can use `onMutate`/`onError` with `setQueryData`. That removes about half of this file and fixes the race. If we are not doing that in this PR, at least file a follow-up.

### 6. **Should fix**: deleting hides the whole list behind the dialog, then focus is lost (lines 137, 141, 159)

`handleDelete` sets `loading` to true, and `loading ? null : …` unmounts the list. The list disappears behind the confirm dialog, the page jumps, and the "2 saved addresses" count stays out of date until the reload. After the dialog closes, the "Delete" button that opened it no longer exists, so focus goes to `<body>`. A keyboard or screen reader user ends up at the top of the page.

The initial `loading` state renders `null` (line 159), so screen readers get nothing and there is a blank gap. `LoadingOverlay` already exists for this.

**Suggest:** keep "the first load" (`isPending`) separate from "a mutation is running" (`isPending` on the mutation). Keep the list on screen during mutations and mark only the affected row busy. After a delete, move focus to a stable target, such as the next row's first action or the list heading. Use `LoadingOverlay` or a `role="status"` placeholder for the first load.

### 7. **Should fix**: the delete dialog is not accessible and doesn't use the shared components (lines 115–125, 209–233)

It has `role="alertdialog"`, `aria-modal`, labels and a description, which is good. But:

- Focus is not moved into the dialog on open (it stays on the row's "Delete" button behind it), Tab walks out into the page, and focus is not returned on close. These are the same failures the audit found on Payouts (FE-3).
- The `window` `keydown` listener closes the dialog on Escape **even while a delete is in progress**, while Cancel and the overlay click are disabled during the delete. The request keeps running in the background and the user gets no confirmation tied to the dialog. It also calls `preventDefault` on every Escape on the page while open, which can fight other handlers.
- It draws its own `link-button`s instead of the shared `Button` (the same design-review finding as FE-3), and `lockScroll={false}` lets the page scroll behind a modal for no clear reason.

**Suggest:** once FE-3 lands, use `ModalPortal`'s dialog mode (role, labelling, Escape, focus trap and return) and `Button variant="secondary"`/`"destructive"` with `loading`. Ignore Escape and overlay clicks while the delete is pending. Drop `lockScroll={false}` unless there is a reason, and if so add a comment saying what it is.

### 8. **Should fix**: deleting the default address leaves no default (line 134 onwards)

The server removes the default address and promotes nothing, so after deleting "Home" no address has the "Default" pill. The page says "Renters see the city of your default address", so what do renters see now? The UI doesn't warn about this.

**Suggest:** ask product. Then either promote another address (on the server, like `removeBankAccount` does for bank accounts), block deleting the default until another is chosen, or say so in the confirm text ("This is your default address. Renters will see …").

### 9. **Should fix**: `any` everywhere switches off the type checker (lines 49, 51, 58, 85, 107, 138, 161)

`data: any`, `(a: any, b: any)`, `address: any`, `err: any`. `api.listAddresses()` is already typed as `Address[]`. Because of `any`, `addresses.find(...)` returning `undefined` (line 138) goes straight into `address.version` and crashes with a `TypeError`, which then shows up as "We couldn't delete this address". `KIND_LABELS` is `Record<string, string>`, so a new `AddressKind` would quietly render a blank name and an `aria-label` of "Delete undefined".

**Suggest:** remove the `any`s. Use `catch (err: unknown)` with `isApiError`. Type `KIND_LABELS` as `Record<AddressKind, string>`. Look up the address in `handleDelete` before the `try`, or pass the `Address` in, as `handleSetDefault` does.

### 10. **Should fix**: "set default" sends the whole address (lines 91–104)

To change one flag we rebuild the full `AddressInput` from what's on screen. Optimistic concurrency protects against overwriting a newer edit, but any future optional field on `Address` that isn't copied here will be quietly cleared to `undefined` by a "set default" click. The compiler will not catch it, because the field is optional.

**Suggest:** if the API can take a partial update or has a `setDefaultAddress(id, version)` endpoint, use it. If not, spread the address (`const { id, version, ...input } = address`) so new fields come along automatically.

### 11. **Nit**: duplicated sort and an in-place sort (lines 51–55, 85–89)

The same comparator is written twice. The second one sorts `optimisticAddresses` in place. That works today because `.map` made a new array, but the next refactor could break it. Extract `sortDefaultFirst(addresses)` and use `toSorted` or a copy. With React Query this moves into `select`.

### 12. **Nit**: leftovers (lines 63, 144, 181)

- `event.stopPropagation()` on "Use as default": no parent listens for clicks, so remove it, or add a comment saying what it guards against.
- `console.error` in two places: use the app's error reporting, or remove it. It is noisy in test output too.
- `data || []` (line 50) is not needed with typed data.

## What this branch fixes

I fixed the component test-first (red, green, then refactor). The plan is in `docs/superpowers/plans/2026-12-16-address-list-card-review.md`. Every new test failed against the original file for the reason in its comment before I changed any code.

| Comment | Test in `AddressListCard.test.tsx` | Status |
|---|---|---|
| 1, 2 | "keeps the new default when the refresh after saving fails", "removes a deleted address even when the refresh after deleting fails" | Fixed: profile refetch removed; rollback only when the mutation fails |
| 3 | "disables every row action while a new default is being saved", "reloads the list and explains when a delete hits a stale version" | Fixed |
| 4 | "shows a load error with Try again instead of the empty state" | Fixed |
| 5, 9, 10, 11, 12 | All of the above (refactor kept them green) | Fixed: `features/address/hooks.ts` with `useQuery`/`useMutation`; no `any`; a single sort helper; set default spreads the address |
| 6 | "keeps the list on screen and ignores Escape while a delete is running" | Partly fixed: the list stays and the dialog can't close mid-delete. Focus after a delete is still open |
| 7 | Same test, for Escape | Partly fixed: the focus trap and shared `Button` wait for FE-3's `ModalPortal` dialog mode |
| 8 | None | Open: needs a product decision |
| PR review follow-ups | "shows a loading status…", "shows the loading status while retrying…", "explains a failed delete and returns focus…", "closes the dialog and confirms as soon as the delete succeeds" | Fixed: loading status, focus back to the row after a failed delete, and the delete no longer waits for the reload |

Still open, found in PR review:
- `aria-label="Use Studio as default"` doesn't contain the visible text "Use as default" (WCAG 2.5.3, Label in Name). This predates the branch. Suggested fix: keep the visible text and add the name in a visually hidden span.
- Row buttons use `disabled` while busy, so focus is dropped. Switch to `aria-disabled` with a guard in the handler, and set where focus goes after each action, together with FE-3's dialog mode.

## Suggested tests for the fix

All of these can use `renderApp({ route: "/account/addresses", api })` and `api.control`:

1. Set default, with `getProfile`/`listAddresses` failing after the update succeeds: the new default stays on screen and no "couldn't change" error is shown.
2. Delete, with the refresh failing: no "couldn't delete" message, and the address is gone after the reload.
3. `setLatency(…, "updateAddress")`: while set default is pending, row actions are disabled (or the delete succeeds).
4. Delete returns `STALE_VERSION`: the list reloads and the user is told why.
5. `failNext("listAddresses")`: shows an error with "Try again" and no empty-state text. "Try again" loads the list.
6. Delete dialog: focus moves in on open, Escape does nothing while deleting, and after a delete focus lands on a defined element (not `body`).
7. Deleting the default address: whatever behaviour product picks.
