# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; e2e with `npm run cy:run:e2e`.

## 1. Form

- [x] 1.1 Add `swapPlaces` to `TravelSearchForm`: swap place text, `picked`, codes and `codeStates`; notify `onPlaceTextChange` for both; re-check only fields already showing errors.
- [x] 1.2 Add the swap icon button between From and To on the Flights and Trains tabs, with label, tooltip, `data-cy` and disabled state.
- [x] 1.3 Add en/de strings (`search.swapPlaces`).

## 2. Tests and checks

- [x] 2.1 Cypress (`flight-search.cy.ts`): with From "London" (auto LON) and To "Lisbon" (typed OPO), the swap button gives From "Lisbon" (OPO) and To "London" (LON), the codes still hold after autofill runs, and the Kayak link reads OPO-LON.
- [x] 2.2 Cypress (`train-search.cy.ts`): the swap button swaps From and To text and is disabled while both are empty; an error already showing clears after a swap and the now-empty field gets no new one.
- [x] 2.3 Run `npx tsc --noEmit`, `npm run lint` (crashes loading `eslint-plugin-react` on `main` too; not run) and the affected Cypress specs.
