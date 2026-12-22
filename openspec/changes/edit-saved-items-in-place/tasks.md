# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; unit tests with `bun test lib`; e2e with `npm run cy:run:e2e`.

## 1. Rules

- [ ] 1.1 Add `lib/saved-items/changes.ts` with `basesFor`, `datesFor`, `priceChanges`, `dateChanges`, `kindChanges`, `flightChanges`, moved from `SavedItemForm`. Unit-test price rounding and clearing, an end before the start, kind change stay → flight, and a flight with no pinned place.

## 2. Inline editing

- [ ] 2.1 Add `components/research/InlineField.tsx` (text + pencil, editor with Save/Cancel, Enter/Escape, focus return).
- [ ] 2.2 Move `ItemDetails` to `components/research/ItemDetails.tsx`; render name, kind, price, dates, flight legs, status, board, place and notes (note text for notes) as `InlineField`s. Remove the Edit button.
- [ ] 2.3 Add en/de strings (`boards.panel.editField`, `boards.panel.save`, `boards.panel.cancel`, `boards.panel.kind`).

## 3. Other screens

- [ ] 3.1 Inbox and trip Research tab: the row pencil opens `ItemDetails` in a dialog.
- [ ] 3.2 Delete `components/research/SavedItemForm.tsx` and its now-unused strings.

## 4. Tests and checks

- [ ] 4.1 Update Cypress (`boards.cy.ts`, `board-search.cy.ts`, `trip-research.cy.ts`) to edit in place: price, name, status, notes, place, and Escape cancels.
- [ ] 4.2 Run `npx tsc --noEmit`, `npm run lint`, `bun test lib` and the affected Cypress specs; check the panel on a narrow and a wide screen.
