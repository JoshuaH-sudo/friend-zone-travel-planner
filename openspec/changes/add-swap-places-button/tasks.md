# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; e2e with `npm run cy:run:e2e`.

## 1. Form

- [ ] 1.1 Add `swapPlaces` to `TravelSearchForm`: swap place text, `picked`, codes and `codeStates`; notify `onPlaceTextChange` for both; re-check only fields already showing errors.
- [ ] 1.2 Add the swap icon button between From and To on the Flights and Trains tabs, with label, tooltip, `data-cy` and disabled state.
- [ ] 1.3 Add en/de strings (`search.swapPlaces`).

## 2. Tests and checks

- [ ] 2.1 Cypress (`flight-search.cy.ts`): with From "Berlin" (BER) and To "Amsterdam" (AMS), the swap button gives From "Amsterdam" (AMS) and To "Berlin" (BER), and the codes are still the same after the airport list settles.
- [ ] 2.2 Cypress (`train-search.cy.ts`): the swap button swaps From and To text; it is disabled while both are empty.
- [ ] 2.3 Run `npx tsc --noEmit`, `npm run lint` and the affected Cypress specs.
