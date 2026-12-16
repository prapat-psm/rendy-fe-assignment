# Lendlot web: frontend take-home

Lendlot is a peer-to-peer rental marketplace. Lenders list things they rarely use (a tent, a drill, a projector). Renters search, book and pay. This repository is the web app. It has no backend yet: `src/api/` defines the client interface (`LendlotApi`) and an in-memory fake that the dev server and the tests both use.

Plan for 2 hours. If you run out of time, stop and write in `DECISIONS.md` what you would do next. Use any tools you like, coding agents included. We care about what you ship, how you test it, and how you explain your decisions.

## Run it

Node 20 or later.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest, once
npm run test:watch
npm run typecheck
npm run build
```

The fake API answers after about 350 ms. Add `?latency=0` or `?latency=1500` to the first URL you open to change that. In dev builds the fake is on `window.lendlot`, so you can break things from the browser console:

```js
lendlot.control.failNext("getBooking");        // the next getBooking call fails with a network error
lendlot.control.failAlways("uploadAvatar");    // every upload fails until clearFailures()
lendlot.control.clearFailures();
lendlot.control.setLatency(2000, "searchListings");
lendlot.control.db.user;                        // the signed-in account
```

## The codebase

| Path | What |
|---|---|
| `src/api/` | `LendlotApi` (client.ts), domain types, `ApiError` with a typed `status` and `code`, and the fake in `fake/`. |
| `src/components/common/` | The shared component library: `Button`, `Input`, `ModalPortal`, `SlideOutDrawer`, `Checkbox`, `LoadingOverlay`, `Toast`/`useToast`, `EmptyState`. |
| `src/app/` | Routes, providers and the app shell (header, search panel). |
| `src/features/` | One folder per area: `search`, `bookings`, `payouts`, `listings`, `profile` (with `avatar/`), `address`, `trust`. |
| `src/test-utils/` | `renderWithProviders(ui, { route, api })` and `renderApp({ route, api })`: render with React Query (no retries), a memory router and the fake API. Both return `{ user, api, queryClient, router }`. |

Tests sit next to the code (`*.test.ts(x)`). They use Testing Library and query by role, label and text.

The signed-in member is Maya Chen. She rents a tent (`b1`) and a camera kit (`b2`) from Omar, and lends her drill (`b3`). She lists a drill and a projector. `createFakeApi({ seed: { user: { ... } } })` changes who she is, for example `{ emailVerified: false }`.

## What we ask

1. Work through the six tickets below. FE-1 to FE-5 are bugs reported by QA, support and an accessibility audit. FE-6 is a small feature.
2. Do the code review in `REVIEW.md`.
3. Fill in `DECISIONS.md` as you go: per ticket, the cause, the fix, the tests you added, and what you would do next.
4. Hand in as described below.

### Getting the code and handing in

1. Make your own **private** copy: click **Use this template**, then **Create a new repository**, choose your own account and set it to **Private**. Cloning this repository and pushing to a new private repository of your own works too. Please don't fork it: a fork of a public repository is public, so your solution would be visible to everyone.
2. Commit your work there. Small commits with clear messages help us follow your thinking.
3. When you are done, add the GitHub user `actingcoach` as a collaborator on your repository (Settings, then Collaborators), and reply to our email with the link.

After you hand in, we will have a 30-minute video call covering this exercise and the other one. You walk us through some of your fixes in each, and make one small change live in one of them, with screen sharing. Use AI as much as you like for the take-home; during the live change, please work without it (docs and search are fine). Have the project running before the call. Make sure you can explain every line you submit.

We run extra tests on your submission. They drive the app the way a user would, through the same roles, labels, routes and test helpers the visible tests use. So:

- Keep the existing routes, field labels, button names and headings unless a ticket asks you to change them. Add new ones freely.
- Keep `src/test-utils/` and the public surface of the fake API (`createFakeApi`, its `control` methods, `LendlotApi`) working. You may add to them.
- All visible tests must still pass.

## Tickets

### FE-1: Letters disappear from the header search while typing

Reported by support, several times, mostly from people on slow connections.

**Steps**

1. Open the home page on a desktop-width window with `?latency=1500`.
2. Click the search bar in the header and type `ca`.
3. Wait about half a second (the results start loading), then type `m` before they arrive.

**Actual:** when the results for "ca" arrive, the field changes back to `ca`. The `m` is gone, and the user has to type it again. Sometimes it happens to several letters in a row.

**Expected:** the field keeps everything the user typed, and the results catch up with the latest text. Pressing Back or Forward, or clicking a category link, still updates the field to match the page.

### FE-2: Searches are sent twice, and opening the search panel runs a search

Reported by the data team: `search_submitted` events are doubled, and the network log shows the same search request twice. Confirmed by QA on desktop.

**Steps**

1. Open the search panel, type `lens` and wait. Two search requests go out for `lens`.
2. Type `tent` and press Enter right away. Two requests again.
3. Drag the "Maximum price" slider and release it. Two requests.
4. Open `/?q=tent` and click the search bar without typing anything. A search request goes out.

**Expected:** one request per search the user makes (a pause in typing, Enter, Apply, picking dates, releasing a slider). Opening the panel sends nothing. Typing a word, clicking Clear, then typing the same word again searches again. On the mobile sheet, search runs only on Apply; keep that.

FE-1 and FE-2 are in the same flow. Fixing one can change how the other behaves.

### FE-3: Bank account pop-ups fail the accessibility audit

From the accessibility audit of the Payouts page (`/account/payouts`). It covers three pop-ups: "Add a bank account", "Remove this bank account?" and "Bank account removed".

**Findings**

- Screen readers do not announce them as dialogs, and do not read their titles.
- Escape does nothing.
- Keyboard focus stays on the page behind the pop-up, and Tab walks out of it into the page.
- After a pop-up closes, focus is lost instead of going back to the button that opened it.
- Design review: the remove confirmation draws its own buttons instead of using the shared `Button`.

**What to do:** fix this in the shared components, not in each pop-up. Extend `ModalPortal` (`src/components/common/ModalPortal.tsx`) so a caller can opt in to dialog behaviour: dialog role and modal state, labelled by its title, Escape to close, focus moved in on open, Tab kept inside, focus returned on close. Other screens already use `ModalPortal` without any of this (the search sheet, the drawer, the address delete confirmation) and must keep working exactly as today. Extend `Button` with the `secondary` and `destructive` variants and an `m` size (48 px high) from the design kit, then move the three pop-ups onto the new behaviour. Write component tests for what you add.

### FE-4: An open booking disappears and the page says "Couldn't load bookings"

Reported by support. It happens after users leave the tab open for a while.

**Steps**

1. Go to Bookings and open "Lakeside 4-person tent". The drawer shows the booking over the list.
2. In the console run `lendlot.control.failNext("getBooking")`.
3. Switch to another tab for a minute and come back (or anything else that refreshes the booking).

**Actual:** the list and the open booking are replaced by "Couldn't load bookings".

**Expected:** a failed refresh keeps what the user was looking at. If the booking could not be loaded at all on the first visit, "Couldn't load bookings" with "Try again" is still right. Opening someone else's booking must still say "This page isn't available", including when a refresh finds out the booking is no longer theirs.

### FE-5: A failed profile photo upload looks like it worked

Reported by support.

**Steps**

1. Go to Profile and run `lendlot.control.failNext("uploadAvatar")` in the console.
2. Click "Change photo" and choose an image.

**Actual:** the new photo stays on screen and nothing says anything went wrong. After a reload the old photo is back. The same happens when the upload works but saving the profile fails (`failNext("updateProfile")`).

**Expected:** while the photo uploads, the new photo previews with its progress. If anything fails, the old photo comes back and the user is told the photo did not upload.

**Also:** an engineer profiling the page saw blob URLs piling up in memory while a photo uploads. Please look at that too.

### FE-6: Only verified members can add listings

A feature, from the product team.

**Background.** The catalog API now refuses `createListing` and `updateListing` (which also hides a listing with `listed: false`) for a member whose session does not say their email is verified. It answers with an `ApiError` whose `status` is `FORBIDDEN` and whose `code` is `EMAIL_NOT_VERIFIED`. The web app still opens the add-listing wizard for everyone, and shows "Something went wrong" for this error.

The lending rule is not settled. For now the wizard checks the member's ID verification, and the API checks their email. So a member with a verified ID and an unverified email gets past the wizard and is then refused. The message must make sense to them.

**Requirements**

1. Before the add-listing wizard opens on "My listings" (`/lend`), check the member's ID verification (`Profile.idVerification`). If it is not `verified`, do not open the wizard. Explain why, and link to the Trust Center (`/trust`).
2. When creating, editing or hiding a listing fails with `EMAIL_NOT_VERIFIED`, show a clear message with a link to verify the email (`/account/verify-email`) instead of the generic error.
3. QA found that after verifying the email on `/account/verify-email`, publishing still fails until the member signs out and in again. A member who has just verified must be able to publish straight away.
4. Fully verified members can still add, edit and hide listings as today.

Build it from the shared components. Write component tests. Put your design notes in `DECISIONS.md`: where the checks live, how the error is recognised, and what you would change when the rule is settled.

## Code review

See `REVIEW.md`.
