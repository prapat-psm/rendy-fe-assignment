# FE-3 Accessible bank account pop-ups: Implementation Plan

> Workflow: superpowers `writing-plans` → `test-driven-development` (red → green → refactor per behaviour) → `verification-before-completion`.
> Each task: write the failing test, run it and watch it fail for the expected reason, write the minimal code, run the whole suite, commit.

**Goal:** The three Payouts pop-ups pass the accessibility audit, fixed once in the shared `ModalPortal` and `Button`.

**Architecture:** `ModalPortal` gains an optional `dialog` prop. Without it the render path is unchanged (children portalled straight into `<body>`). With it, children are wrapped in a `role="dialog"` `aria-modal="true"` element and the portal manages Escape, initial focus, Tab trapping and focus return. `Button` gains two variants and one size. The Payouts pop-ups opt in.

**Tech stack:** React 18, Vitest, Testing Library (`user-event`), jsdom.

**Spec:** README.md, ticket FE-3.

## Global constraints

- Keep routes, labels, button names and headings ("Add a bank account", "Remove this bank account?", "Bank account removed", "Add account", "Remove account", "Cancel", "Done", "Close").
- Existing `ModalPortal` callers (search sheet, `SlideOutDrawer`, address delete confirmation) must behave exactly as today.
- Keep `src/test-utils/` and the fake API surface working. All visible tests stay green.
- `Button` size `m` is 48 px high.

## Review focus (inputs the spec implies but does not spell out)

1. Focus drops to `<body>` when the focused button becomes disabled (loading). Escape and Tab must still work. → Task 4/5 tests "Escape from body", "Tab from body".
2. The element that opened a pop-up is gone when it closes (row removed after "Remove account"). → Task 6 `returnFocusRef` test + Task 7 Payouts test.
3. One pop-up closes and another opens in the same render (remove → removed). The new one must keep focus. → Task 7 Payouts test.
4. Escape while saving must not close the Add form (Cancel is disabled then). → Task 4 "no onClose ignores Escape".
5. Two dialogs open at once: only the innermost reacts. → Task 6 nesting test.

---

### Task 1: Button variants and size m

**Files:** Modify `src/components/common/Button.tsx`, `Button.css`. Test `Button.test.tsx`.
**Produces:** `variant?: "primary" | "secondary" | "destructive" | "ghost"`, `size?: "s" | "m" | "l"`, exported types `ButtonVariant`, `ButtonSize`.
- [ ] Red: tests that `secondary`, `destructive` and `m` render `btn--secondary`, `btn--destructive`, `btn--m`; destructive + loading keeps its name and is busy.
- [ ] Green: add the class maps and CSS.

### Task 2: Pin today's ModalPortal behaviour (characterisation)

**Files:** Create `src/components/common/ModalPortal.test.tsx`.
- [ ] Tests for current behaviour: no wrapper, no dialog role, focus untouched, Escape ignored, scroll lock on/off. These pass on the current code by design; they are the safety net that guards "existing callers unchanged" for every later task.

### Task 3: Dialog semantics

**Produces:** `ModalDialogOptions { labelledBy: string; describedBy?: string; onClose?: () => void; initialFocusRef?: RefObject<HTMLElement>; returnFocusRef?: RefObject<HTMLElement> }`, prop `dialog?: ModalDialogOptions`.
- [ ] Red: `getByRole("dialog", { name })` with `aria-modal="true"` and description.
- [ ] Green: wrap children when `dialog` is set.

### Task 4: Focus in on open, Escape

- [ ] Red: first focusable gets focus; `initialFocusRef` wins; Escape calls `onClose`; no `onClose` → Escape ignored; Escape still works when focus is on `<body>`.
- [ ] Green: layout effect for focus; document `keydown` listener for Escape.

### Task 5: Focus trap

- [ ] Red: Tab from last → first, Shift+Tab from first → last, disabled controls skipped; Tab from `<body>` goes in; focus moved outside is pulled back.
- [ ] Green: Tab handling in the document listener; `focusin` listener.

### Task 6: Focus return, nesting

- [ ] Red: focus returns to the opener (Escape and close button); `returnFocusRef` wins; only the innermost dialog handles Escape.
- [ ] Green: capture opener during render; restore in cleanup; open-dialog stack.

### Task 7: Payouts pop-ups

**Files:** Modify the three modal components, `PayoutsPage.tsx`, `payouts.css`. Test `PayoutsPage.test.tsx`.
- [ ] Red: each pop-up is a named modal dialog, takes focus (Bank select / Cancel / Done), closes on Escape, returns focus (opener / opener / "Add bank account"), remove pop-up uses shared `Button` `secondary`/`destructive` `m`.
- [ ] Green: opt in, replace `.modal-btn`.

### Task 8: DECISIONS.md and verification

- [ ] `npm test`, `npm run typecheck`, `npm run build` fresh, read output.
