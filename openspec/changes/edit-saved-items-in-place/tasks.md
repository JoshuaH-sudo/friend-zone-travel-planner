# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; unit tests with `bun test lib`; e2e with `npm run cy:run:e2e`.

## 1. Rules

- [x] 1.1 Add `lib/saved-items/changes.ts` with `SavedItemChanges`, `basesFor`, `datesFor`, `priceChanges`, `dateChanges`, `flightChanges`, `kindChanges`; use them in `SavedItemForm`. Unit-test price rounding and clearing, an end before the start, kind change stay → flight and flight → stay, and a flight with no pinned place.

## 2. Inline editing

- [x] 2.1 Add `data-slot="popover-content"` to `components/ui/popover.tsx`.
- [x] 2.2 Add `components/research/InlineField.tsx` (text + pencil, draft, click-away and Enter save, Escape discards, one open field via `openId`).
- [x] 2.3 In `ItemPanel.tsx`, render name, kind, price, dates, flight legs, status, board, place and notes (note text for notes) as `InlineField`s. Remove the Edit button and modal.
- [x] 2.4 Add en/de strings.

## 3. Tests and checks

- [x] 3.1 Update Cypress (`boards.cy.ts`, `board-search.cy.ts`) to edit in place: price saves on click-away, name saves on Enter, Escape discards, opening a second field saves the first, status and place save on pick.
- [x] 3.2 Run `npx tsc --noEmit`, `npm run lint` (crashes loading `react/display-name`, as on `main`; not run), `bun test lib` and the affected Cypress specs; check the panel on a narrow and a wide screen.
