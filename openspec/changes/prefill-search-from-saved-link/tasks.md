# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; unit tests with `bun test lib`; e2e with `npm run cy:run:e2e`.

## 1. Prefill from a link

- [x] 1.1 Add `lib/saved-items/prefill.ts` with `SearchPrefill`, `prefillFromLink(stay, fallbackDestination?)` and `isEmptyPrefill`. Unit-test a stay with destination and dates, a stay with only a check-in, a return flight, a one-way flight, a train, and a plain link with nothing to fill.

## 2. Shared state

- [x] 2.1 Add `applyDates` to `SearchDatesContext` with the four rules from design.md. Verify with `npx tsc --noEmit`.
- [x] 2.2 Add `prefill` and `requestPrefill` to `SearchPlacesContext`. Verify with `npx tsc --noEmit`.

## 3. Form

- [x] 3.1 In `TravelSearchForm`, apply a new prefill once: set fields with validation, mark given codes manual, switch tab, scroll into view and announce it in a polite live region.

## 4. Saved link row

- [x] 4.1 Add the "Use in search" button to `StayRow`, shown when the prefill is not empty and not while editing; it calls `applyDates` and `requestPrefill`. Add en/de strings (`search.savedStays.useInSearch`, `search.savedStays.usedInSearch`).

## 5. Tests and checks

- [x] 5.1 Cypress (`search.cy.ts`): a stay link with a destination and dates fills both; an existing matching option is made active instead of added; a new option is added when the active one has other dates; travellers stay unchanged; the button is hidden for a link with nothing to fill.
- [x] 5.2 Cypress (`search.cy.ts`, with the other "Use in search" tests): a saved one-way flight switches to Flights and fills From, To, both codes and One way.
- [x] 5.3 Run `npx tsc --noEmit`, `npm run lint` (crashes loading `react/display-name` on `main` too; not run), `bun test lib` and the affected Cypress specs.
