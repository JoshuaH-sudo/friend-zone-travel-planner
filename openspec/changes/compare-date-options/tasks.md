# Tasks

The project has no unit test runner. Behaviour is checked with Cypress (`npm run cy:run:e2e`, spec `cypress/e2e/search.cy.ts`), and types and lint with `npx tsc --noEmit` and `npm run lint`.

## 1. Date options state

- [x] 1.1 Rewrite `SearchDatesContext` to hold `{ options, activeId }` with `active`, `validOptions`, `setActive`, `updateActive`, `addOption` (max 4) and `removeOption`, persisted under `fzt-search-dates` with a `loaded` guard. Verify with `npx tsc --noEmit`.
- [x] 1.2 Add `components/hooks/useMediaQuery.ts` and verify with `npx tsc --noEmit`.

## 2. Search form

- [x] 2.1 Remove `checkIn`/`checkOut` from the form schema. Drive `DateRangePicker` from the active option, and show the check-out-after-check-in and duplicate-option errors under `search-dates-error`. Verify that the existing date tests in `search.cy.ts` still pass.
- [x] 2.2 Add the "Add dates" button and the date option chips with select and remove. Add en/de strings. Verify with new Cypress tests: adding, switching, removing down to one, the limit of 4, the duplicate error, and reload restoring the options and the active one.

## 3. Provider links per option

- [x] 3.1 Add `buildFor(search)` to `useProviderList`, applying order and hidden/favourite preferences. Verify the single-list Cypress tests still pass.
- [x] 3.2 Render the grid (≥1024px) and the tabs (narrower) in `ProviderLinks` when two or more valid options exist. Tabs set the active option. Verify with Cypress at 1280px and 390px viewports: link URLs carry each option's dates, and a removed provider is absent from every column.

## 4. Saved stays comparison

- [x] 4.1 Make new saved links use the active option's dates (and the edit form's fallback dates too). Verify with a Cypress test that saves while the second option is active.
- [x] 4.2 Add `groupByDates` and a Platform/Dates toggle persisted under `fzt-saved-stays-group`. Verify with Cypress: one group per distinct date range in date order, "No dates" last, and a stay moving groups after its dates are edited.
- [x] 4.3 Add `compareOptions` and the summary cards (count, from per night, from total, approximate conversion, "no prices yet", cheapest marks with ties). Selecting a card sets the active option. Verify with Cypress using the spec's €90/€100 vs €300-total example and the different-winners example.

## 5. Integration

- [ ] 5.1 Run `npx tsc --noEmit`, `npm run lint` and the full `search.cy.ts`, and check the one-option page looks and behaves as before.
