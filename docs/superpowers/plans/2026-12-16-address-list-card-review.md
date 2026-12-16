# AddressListCard review fixes: implementation plan

> **For agentic workers:** Use superpowers:executing-plans with superpowers:test-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Turn the blocking and should-fix findings in `REVIEW.md` into failing tests first, then fix `AddressListCard` until they pass, without changing its routes, labels or button names.

**Files**
- Modify `src/features/address/AddressListCard.tsx` (component)
- Create `src/features/address/hooks.ts` (`useAddresses`, `useSetDefaultAddress`, `useDeleteAddress`) during the refactor step
- Modify `src/features/address/AddressListCard.test.tsx` (new tests next to the 3 existing ones)

**Test helpers:** `renderApp({ route: "/account/addresses", api })`, `api.control.failNext`, `api.control.setLatency`, `api.control.db.addresses`.

## Task 1: a failed refresh never undoes a saved change (REVIEW 1, 2)
- [ ] RED: set default, then `getProfile`/`listAddresses` fails. Expect Studio first, no alert, server default `a-work`.
- [ ] RED: delete Studio, then the refresh fails. Expect no "couldn't delete", Studio gone, "Address deleted" toast.
- [ ] Run, watch both fail for the expected reason.
- [ ] GREEN: drop `refreshOwnProfile`; roll back only when the mutation throws; reload after success without failing the action.
- [ ] Run the file, all green. Commit.

## Task 2: overlapping actions and stale versions (REVIEW 3)
- [ ] RED: while set default is pending, every "Delete …" button is disabled.
- [ ] RED: delete answers `STALE_VERSION`: the list reloads and the alert says the address changed elsewhere.
- [ ] Run, watch fail. GREEN: disable row actions while any mutation is pending; on CONFLICT reload and show the conflict copy. Commit.

## Task 3: load error and delete state (REVIEW 4, 6, 7)
- [ ] RED: `failNext("listAddresses")`: alert with friendly copy, no empty-state text, "Try again" reloads the list.
- [ ] RED: while a delete is pending the list stays on screen and Escape does not close the dialog.
- [ ] Run, watch fail. GREEN: separate first-load, error and mutation states; ignore Escape and overlay clicks while deleting. Commit.

## Task 4: refactor to React Query (REVIEW 5, 9, 11, 12)
- [ ] Move server state into `hooks.ts` (`useQuery` + `useMutation`, invalidate `addressKeys.all` on settle), remove `any`, one sort helper, drop leftovers.
- [ ] Full suite, typecheck and build green. Commit.

## Out of scope
- Dialog focus trap and shared `Button` variants: FE-3 adds them to `ModalPortal`/`Button`; switch the delete dialog once that lands.
- Deleting the default address (REVIEW 8): needs a product decision.
