# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; unit tests with `bun test lib`; e2e with `npm run cy:run:e2e`.

## 1. Routes logic

- [ ] 1.1 Remove `plannedRoute` and the `"planned"` kind from `lib/routes/routes.ts`; add `favourite?: boolean` to `Route` and `withFavourite(routes, key)`. Update `lib/routes/routes.test.ts` (drop the planned-order test; test favourite first, no match, and Cheapest kept).

## 2. Stored favourite

- [ ] 2.1 Add optional `favouriteRouteKey` to `BoardDocument` (schema v2) and `TripDocument` (schema v5) with identity migrations in `lib/rxdb-database.ts`. Verify with `npx tsc --noEmit` and an existing database loading in the app.

## 3. UI

- [ ] 3.1 `RoutesView`: drop planned colour/title; add `favouriteKey` and `onFavourite` props, the star button per row, and favourite-first `defaultShown`; starring a hidden route shows it.
- [ ] 3.2 `BoardRoutes` and `TripRoutes`: stop adding the planned route, apply `withFavourite`, and save the favourite on the document.
- [ ] 3.3 en/de strings: remove `routes.planned`; add `routes.favourite` and `routes.unfavourite`.

## 4. Tests and checks

- [ ] 4.1 Cypress (`routes.cy.ts`): no Planned order row on a board or trip; starring a route moves it first and keeps it after reload; starring another moves the star; unstarring clears it; the favourite is shown by default on a fresh device.
- [ ] 4.2 Run `npx tsc --noEmit`, `npm run lint`, `bun test lib` and `routes.cy.ts`.
