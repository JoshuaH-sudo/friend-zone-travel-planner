# Tasks

Pure logic is unit-tested with `bun test lib`. Behaviour is checked with Cypress (`cypress/e2e/routes.cy.ts`, map style request stubbed), and types and lint with `npx tsc --noEmit` and `npm run lint`.

## 1. Route logic

- [x] 1.1 Add `lib/routes/parts.ts`: build journey and stay parts from saved items, board places and the start; and from a trip's stops, booked accommodations and transports. Unit tests: return flight gives two parts, unknown end is "Not on a route", undated stay is no part.
- [x] 1.2 Add `lib/routes/chain.ts`: follow rule, maximal chains, no revisits except back to the start, return-flight legs together, the 50-route cap and sort. Unit tests for the spec's train/flight, stays-on-different-dates and dates-that-do-not-join scenarios.
- [x] 1.3 Add `lib/routes/routes.ts`: Planned order and Booked routes, cost with "from", Cheapest mark, route keys. Unit test for the €700 example.

## 2. Map

- [x] 2.1 Add `maplibre-gl`. Add `components/routes/usePlaceCoordinates.ts` using the bundled airports and cities. Verify an unknown name is reported as missing.
- [x] 2.2 Add `components/routes/RouteMap.tsx` (client only): OpenFreeMap style with `NEXT_PUBLIC_MAP_STYLE_URL` override, coloured lines (solid/dashed, great-circle flights, offset for shared segments), numbered markers, popups, fit to bounds, still drawing when the style fails.
- [x] 2.3 Add `components/routes/RouteList.tsx` and `RoutesView.tsx`: panel over the map on wide screens and bottom sheet on phones, toggles, Show all / Hide all, default selection, localStorage memory, Not on a route / Not on the map lists.

## 3. Placement

- [x] 3.1 Add the Routes view to the board page (`?view=routes`).
- [x] 3.2 Replace the trip Map tab with Routes (`?tab=map` still works). Remove `MapTab.tsx`, Leaflet and its CSS import.
- [x] 3.3 Add en/de strings.

## 4. Checks

- [x] 4.1 Cypress `routes.cy.ts`: board Routes view lists the planned and derived routes, toggling shows two routes, selection survives reload, trip `?tab=map` opens Routes, phone layout at 390px.
- [x] 4.2 Run `npx tsc --noEmit`, `npm run lint`, `bun test lib`, `npm run build` and the relevant Cypress specs.

## Implementation notes

- Two stays in the same place never join (they are alternatives), and two stays in different places only join directly when no saved journey fits between them; otherwise every stay pair also gave a dashed "no journey" twin of each route.
- The Booked route orders stops by their first booking rather than by the stop list, which is creation order and can be scrambled by an import.
- MapLibre's worker is fetched and handed over as a `text/javascript` blob, because the dev server serves `.mjs` with no content type and module workers refuse it.
- City data has some cities only under their local name ("Sevilla"), so a one-typo match is tried after exact matches fail.
- The default route is the first in the list (most places, then cheapest), not the cheapest, which can be a partial route.
- Undated flights and trains are listed under "Not on a route" with the ones whose ends aren't places.
- `npm run lint` still fails before linting anything (`react/display-name`: `contextOrFilename.getFilename is not a function`), as on main. The new files were linted with a temporary config that sets `settings.react.version`, with no findings.
