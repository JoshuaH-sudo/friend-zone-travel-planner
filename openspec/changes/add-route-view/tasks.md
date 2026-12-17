# Tasks

Pure logic is unit-tested with `bun test lib`. Behaviour is checked with Cypress (`cypress/e2e/routes.cy.ts`, map style request stubbed), and types and lint with `npx tsc --noEmit` and `npm run lint`.

## 1. Route logic

- [ ] 1.1 Add `lib/routes/parts.ts`: build journey and stay parts from saved items, board places and the start; and from a trip's stops, booked accommodations and transports. Unit tests: return flight gives two parts, unknown end is "Not on a route", undated stay is no part.
- [ ] 1.2 Add `lib/routes/chain.ts`: follow rule, maximal chains, no revisits except back to the start, return-flight legs together, the 50-route cap and sort. Unit tests for the spec's train/flight, stays-on-different-dates and dates-that-do-not-join scenarios.
- [ ] 1.3 Add `lib/routes/routes.ts`: Planned order and Booked routes, cost with "from", Cheapest mark, route keys. Unit test for the €700 example.

## 2. Map

- [ ] 2.1 Add `maplibre-gl`. Add `components/routes/usePlaceCoordinates.ts` using the bundled airports and cities. Verify an unknown name is reported as missing.
- [ ] 2.2 Add `components/routes/RouteMap.tsx` (client only): OpenFreeMap style with `NEXT_PUBLIC_MAP_STYLE_URL` override, coloured lines (solid/dashed, great-circle flights, offset for shared segments), numbered markers, popups, fit to bounds, still drawing when the style fails.
- [ ] 2.3 Add `components/routes/RouteList.tsx` and `RoutesView.tsx`: panel over the map on wide screens and bottom sheet on phones, toggles, Show all / Hide all, default selection, localStorage memory, Not on a route / Not on the map lists.

## 3. Placement

- [ ] 3.1 Add the Routes view to the board page (`?view=routes`).
- [ ] 3.2 Replace the trip Map tab with Routes (`?tab=map` still works). Remove `MapTab.tsx`, Leaflet and its CSS import.
- [ ] 3.3 Add en/de strings.

## 4. Checks

- [ ] 4.1 Cypress `routes.cy.ts`: board Routes view lists the planned and derived routes, toggling shows two routes, selection survives reload, trip `?tab=map` opens Routes, phone layout at 390px.
- [ ] 4.2 Run `npx tsc --noEmit`, `npm run lint`, `bun test lib`, `npm run build` and the relevant Cypress specs.
