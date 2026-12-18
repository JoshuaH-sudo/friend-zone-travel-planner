# Tasks

Unit tests: `bun test lib`. Types: `npx tsc --noEmit`. UI: `npx cypress run --e2e --spec cypress/e2e/train-search.cy.ts` against `next dev`.

## 1. Provider URLs (done in PR #76, first revision)

- [x] 1.1 Deutsche Bahn, Omio, Rome2Rio, Google Maps parameters; Trainline documented (design §1).
- [x] 1.2 Slug folding for ł, ø, đ, æ, œ, ı, þ.
- [x] 1.3 `directOnly` in `TrainSearch` and a Direct trains only checkbox.
- [x] 1.4 `fields` per provider and `trainProviderFields`.

## 2. Hover highlighting

- [x] 2.1 Replace the info-button row with hover/focus on provider pills and grid rows (design §2). Verify with `npx tsc --noEmit`.
- [x] 2.2 Update the note text in both message files and drop the unused `fieldHints`/`fieldNames` keys.
- [x] 2.3 Update the Cypress field-hints test to hover (design §3). Verify that `train-search.cy.ts`, `flight-search.cy.ts`, `search.cy.ts` and `board-search.cy.ts` pass.

## 3. Review fixes

- [x] 3.1 Clear the hover when the hovered provider is removed.
- [x] 3.2 Grey out unused fields without `inert`.
- [x] 3.3 Separate `trainDirectOnly` from the flights' `directOnly`. Verify with `train-search.cy.ts` and `flight-search.cy.ts`.
