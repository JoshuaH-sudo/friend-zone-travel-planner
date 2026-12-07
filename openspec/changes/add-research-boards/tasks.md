# Tasks

The project has no unit test runner. Behaviour is checked with Cypress (`npm run cy:run:e2e`; new specs `cypress/e2e/boards.cy.ts` and `cypress/e2e/library.cy.ts`), and types and lint with `npx tsc --noEmit` and `npm run lint`.

## 1. Data

- [x] 1.1 Add `BoardDocument`/`boardSchema` and the `boards` collection. Bump `savedItems` to version 1 with optional `tripId`, `boardId` (indexed) and `placeId`, and a no-op migration. Verify with `npx tsc --noEmit` and that an existing database with saved items opens.
- [x] 1.2 Add `ensureTripBoards` with the `boardsBackfilled` settings flag and call it from the database provider. Verify with Cypress: seed a trip with items in schema v0 data, reload, a board with the trip's name holds them and the trip's Research tab is unchanged; a second reload creates no second board.
- [x] 1.3 Add `lib/saved-items/place.ts` (`placeOf`). Verify through the place-matching scenarios in 4.2.
- [x] 1.4 Add `placeSummaryOf` and `compareOf` to `lib/saved-items/sort.ts`. Verify through the summary and compare scenarios in 3.3 and 3.4.

## 2. Shared components

- [x] 2.1 Move `PasteBar`, `SavedItemRow` and `SavedItemForm` to `components/research/`, taking optional `tripId`/`boardId`/`placeId`. Verify the full existing `trip-research.cy.ts` passes unchanged.
- [x] 2.2 Add board and place pickers to `SavedItemForm`. Verify with Cypress: moving an item to another board and place from the form.

## 3. Board page

- [x] 3.1 Add `BoardForm` (create, edit, delete with items to Inbox) and `/board/[boardId]`. Verify with Cypress: create "Where to in May?" with 4 travellers and 4 nights; delete a board with 3 items and find them in the Inbox.
- [x] 3.2 Add places: add, rename, reorder, remove (items to "No place"), leading. Verify with Cypress for each, and the Leading label in both views.
- [x] 3.3 Add `ColumnsView`, `PlaceColumn` and `PlaceSummary`, including the board-with-no-places fallback and the "set nights" message. Verify with Cypress using the spec's Porto summary example (€122, €116, €238).
- [x] 3.4 Add `CompareView` and the view switch. Verify with Cypress: three place columns, Cheapest mark with ties, sideways scroll box at 390px.
- [x] 3.5 Add `ItemPanel` (aside on wide, sheet on narrow). Verify with Cypress at 1280px and 390px: editing a price updates the row, the summary and Compare.
- [x] 3.6 Move items between places from the row menu and the panel. Verify with Cypress: Porto → Lisbon updates both summaries.
- [ ] 3.7 (Optional) Drag items between columns with `@dnd-kit`. Verify with a Cypress drag test, or cut it. *Not done in this pass: items move between places from the row menu and the item panel (3.6).*

## 4. Library, Inbox and navigation

- [x] 4.1 Move the trips list to `/trips` and update `home.cy.ts`. Verify the updated `home.cy.ts` passes.
- [x] 4.2 Build the Library at `/`: save box with board picker (default Inbox, place matching on save), board cards, Recently saved with kind filters, first-visit state. Verify with Cypress: Inbox save, save to a board matching Porto, no match when two places appear, empty state.
- [x] 4.3 Build `/inbox` with a board picker per item. Verify with Cypress: sorting an item with "seville" in its URL lands in the Seville column.
- [x] 4.4 Update `AppLayout` navigation (desktop list with Boards section and Inbox count; phone bottom bar). Add `/trips`, `/inbox` to the sitemap. Verify with Cypress at 1280px and 390px.

## 5. Plan as a trip

- [x] 5.1 Add `PlanTripDialog` and the trip page's `?tab=research`. Verify with Cypress using the spec's "Plan Lisbon" example: trip name, start date, Lisbon stop, 3 items in the Research tab, 2 ideas only on the board; the board then links to the trip instead of offering the action.

## 6. Export, import and sharing

- [x] 6.1 Include `boards` in export, import and the raw backup. Verify with Cypress: export, clear, import restores boards and items' board links; an export from before this change imports.
- [x] 6.2 Add the board share link and import with new ids and no trip link. Verify with Cypress: opening a shared board adds it to the Library and creates no trip; an old trip share link still imports as a trip.

## 7. Search and boards

- [x] 7.1 Add a Search view to the board page: place picker, destination and travellers prefilled, dates kept per board, a save bar putting found links in the chosen place with the search dates. Verify with Cypress.
- [x] 7.2 Add "New board from this search" on /search, prefilling the board form and optionally copying the saved stays into the place. Verify with Cypress: ticked and unticked.

## 8. Integration

- [ ] 8.1 Add en/de strings for everything above. Run `npx tsc --noEmit`, `npm run lint` and the full Cypress suite. Check the Library, Board and phone screens against the canvas page "V2 — Research-first".
