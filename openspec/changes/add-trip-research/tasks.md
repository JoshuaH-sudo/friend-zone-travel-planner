# Tasks

The project has no unit test runner. Behaviour is checked with Cypress (`npm run cy:run:e2e`, new spec `cypress/e2e/trip-research.cy.ts`), and types and lint with `npx tsc --noEmit` and `npm run lint`.

## 1. Data

- [ ] 1.1 Add `SavedItemDocument` and `savedItemSchema` (version 0, `tripId` indexed) to `lib/rxdb-schema.ts`, and the `savedItems` collection to `lib/rxdb-database.ts`. Verify with `npx tsc --noEmit` and that the app loads with existing data.
- [ ] 1.2 Move `nightsOf` and `priceBreakdown` to `lib/saved-items/price.ts`, add the `person` basis, and re-export them from `useSavedStays.ts`. Verify the existing `search.cy.ts` still passes unchanged.
- [ ] 1.3 Add `lib/saved-items/kind.ts` (`kindOf`) and export `BRANDS` from `lib/saved-stays/platform.ts`. Verify with `npx tsc --noEmit`, and with Cypress scenarios in 3.1 for Airbnb, Skyscanner and an unknown host.
- [ ] 1.4 Add `lib/saved-items/sort.ts` (`sectionsOf`, `estimateOf`). Verify through the Cypress tests in 3.3 and 3.5.

## 2. Research tab shell

- [ ] 2.1 Add `"research"` to `TabId` and the tab between Overview and Itinerary, with the count in its label. Add en/de strings under `research`. Verify with Cypress: the tab is shown, empty state on a new trip, count after adding items.

## 3. Saving and showing items

- [ ] 3.1 Add `PasteBar`: link or share text → link item with platform and kind; plain text → note; empty input does nothing; input clears after saving. Verify with Cypress using the spec's share-message, plain-text and unknown-host scenarios.
- [ ] 3.2 Add `SavedItemForm` (name, kind, price with currency and basis, dates per kind, notes). Verify with Cypress: editing a stay shows €142 per night and €568 total; changing a Link to Activity moves it to Activities.
- [ ] 3.3 Add `SavedItemRow` and the sections with filter chips, sorting and Cheapest marks. Verify with Cypress: section order, filter chips, mixed-currency ordering (stub exchange rates), one-priced-item has no mark, ties both marked.
- [ ] 3.4 Add the status select, open-link action and delete with confirmation. Verify with Cypress: shortlisting keeps sort position; the link has `target="_blank"` and `rel="noopener noreferrer"`; deleting asks first.
- [ ] 3.5 Add the estimate (cheapest Shortlisted per kind + all Booked, group and per person). Verify with Cypress using the spec's €356 + €568 = €924 example.

## 4. Mark as booked

- [ ] 4.1 Add `initialValues` and `onSaved` props to `AccommodationForm` and `TransportForm` without changing their behaviour when unset. Verify the existing `trip-details.cy.ts` still passes.
- [ ] 4.2 Add `BookItemDialog`: stop picker (or new stop name when the trip has none), prefilled form, Booked status and `bookedRef` on save, unchanged status on cancel. Verify with Cypress: the spec's booking, cancelling and no-stops scenarios.
- [ ] 4.3 Return Booked items to Shortlisted when their record is gone. Verify with Cypress: book a stay, delete its accommodation in Itinerary, the item shows Shortlisted; deleting a Booked item leaves its accommodation.

## 5. Export, import and sharing

- [ ] 5.1 Include `savedItems` in `exportAppData`, `importAppData` (missing array = empty) and `exportRawDatabaseBackup`. Verify with Cypress: export, clear, import restores items; an old export file without `savedItems` imports.
- [ ] 5.2 Add optional `savedItems` to `ShareBundle`, remapping `tripId` and `bookedRef` ids on restore. Verify with Cypress: a shared trip opens with its items and booked links intact; an old share link (fixture) opens with an empty Research tab.

## 6. Integration

- [ ] 6.1 Run `npx tsc --noEmit`, `npm run lint` and the full Cypress suite. Check the tab at 390px and 1280px wide against the design canvas, and that nothing is requested from linked sites (Network panel while pasting links).
