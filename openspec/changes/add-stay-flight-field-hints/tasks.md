# Tasks

Unit tests: `bun test lib`. Types: `npx tsc --noEmit`. Lint: `npm run lint`. UI: Cypress specs below against `next dev`.

## 1. Provider fields

- [x] 1.1 `StayField`, `fields` on every accommodation provider, `accommodationProviderFields`, unit tests.
- [x] 1.2 `FlightField`, `fields` on every flight provider, `flightProviderFields`, unit tests.

## 2. Form

- [x] 2.1 Make `fieldHint.ts` generic and switch the used style to the overlay (design §3).
- [x] 2.2 Wrap the stays and flights fields in hints and pass `onProviderHover` and the note to their `ProviderLinks`.
- [x] 2.3 Add the note text to `messages/en.json` and `messages/de.json`.

## 3. Checks

- [x] 3.1 Cypress hover tests in `search.cy.ts` and `flight-search.cy.ts`. `train-search.cy.ts` still passes.
- [x] 3.2 `bun test lib`, `npx tsc --noEmit`. (`eslint` crashes in `eslint-plugin-react` on untouched files with ESLint 10, before and after this change.)
