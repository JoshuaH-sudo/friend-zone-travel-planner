# Proposal

## Why

The Routes list always starts with a **Planned order** row: the board's places in the order they were added, from and back to the start. It is not a real route (no dates, no items, no cost) and often repeats a place (e.g. "Berlin → Berlin → Tokyo, Japan → Berlin" when the origin is also a place), so it adds noise above the routes people actually compare. What people want instead is to mark the route they like best so it stays at the top and is the one shown on the map. (CRT-18)

## What Changes

- **BREAKING (UI only):** the Planned order route is removed from the Routes list and the map, on boards and on trips. No stored data is dropped.
- Each route row gets a **favourite** star button (`aria-pressed`, labelled "Favourite route" / "Unfavourite route"). One route per board or trip can be the favourite; starring another moves the star, pressing it again clears it.
- The favourite route is listed first (before Booked and the derived routes) and has a filled star.
- When nothing has been chosen on the device yet, the favourite route is shown on the map by default (ahead of Booked, then the first derived route). An explicit Show/Hide choice the user has made is still respected.
- The favourite is saved on the board or the trip, so it is kept in exports and imports. If the favourite route no longer exists (its items were removed or their dates changed), it is ignored and the list falls back to the usual order.
- With no derived routes and nothing booked, the list shows the existing empty hint and "0 routes"; the map shows no lines.
- English and German strings.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `trip-routes`: removes the Planned order route; adds a favourite route that is listed first and shown by default.

## Impact

- `lib/routes/routes.ts`: remove `plannedRoute` and the `"planned"` route kind; add a pure `withFavourite(routes, key)` helper (favourite first, flagged). Unit tests in `lib/routes/routes.test.ts`.
- `components/routes/RoutesView.tsx`: star button per row, `favouriteKey` / `onFavourite` props, `defaultShown` prefers the favourite, drop the planned colour and title.
- `components/routes/BoardRoutes.tsx`, `TripRoutes.tsx`: stop adding the planned route; read and write the favourite on the board / trip document.
- `lib/rxdb-schema.ts`, `lib/rxdb-database.ts`: optional `favouriteRouteKey` (string, max 2000) on `BoardDocument` (schema v1 → v2) and `TripDocument` (v4 → v5), with identity migrations. Additive only: no field is dropped or renamed.
- `messages/en.json`, `messages/de.json`: remove `routes.planned`; add favourite labels.
- Cypress: update `cypress/e2e/routes.cy.ts` (planned-order tests replaced with favourite tests).
- No new dependencies.
