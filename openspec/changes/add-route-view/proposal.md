# Proposal

## Why

A board or trip often holds more than one way to do the same trip: two flights from Berlin to Lisbon on different days, a train or a flight from Lisbon to Porto, a flat in Porto for the first half of May and another for the second. Each choice changes the order of places and the dates. Today the Columns and Compare views show these options per place, but not how they join up. The user can't see the possible paths through the places, or compare them on a map.

## What Changes

- A new **Routes** view on the board page, next to Research, Columns and Compare (`?view=routes`), and a **Routes** tab on the trip page, which replaces the current Map tab.
- **Routes are worked out from the saved items.** Each flight leg, train and stay with dates is a part of a route. Parts that follow each other in place and time are joined into a chain: a journey to Lisbon, then a stay in Lisbon from that day, then a journey from Lisbon on the check-out day, and so on. Each longest chain is one route. Different journeys between the same places, or stays on different dates, give different routes. A **Planned order** route (the board's place order, or the trip's stop order) is always listed first, and on a trip the **Booked** itinerary (its stops with their booked accommodation and transport) is too.
- A **MapLibre map** shows the routes. Each route has its own colour. Its places are numbered markers in that colour, joined by a line in the order they are visited. Journeys are solid lines; gaps where no journey is saved (two stays in a row in different places) are dashed.
- A **route list** is shown on top of the map (a panel on the left on wide screens, a sheet at the bottom on phones). Each route shows its colour, its places in order ("Berlin → Lisbon → Porto → Berlin"), its dates, its estimated cost, and the items it is made of. Each route has a toggle; any number can be shown at once. The cheapest route is marked. The choice of shown routes is remembered per board or trip on the device.
- Place coordinates come from the bundled place data (`public/data/places/`), so working out and drawing routes sends no place names to any service. Places that cannot be found are listed under the map as "Not on the map".

## Capabilities

### New Capabilities
- `trip-routes`: Working out alternative routes from a board's or trip's saved items, and showing and toggling them on a map.

### Modified Capabilities
<!-- `research-boards` and `trip-research` are still in unarchived changes, so they cannot take a delta here. The board view switch and the trip tab rules this change adds are written as requirements of `trip-routes`. -->

## Out of scope

- Editing routes on the map, or turning a route into a trip or into bookings in one step.
- Routing along roads or rail lines. Lines are drawn straight (flights as great-circle arcs).
- Fetching coordinates from a geocoding service. Places not in the bundled data are not drawn.
- Travel time or distance totals per route.

## Impact

- New dependency: `maplibre-gl` (no React wrapper; a small client component owns the map).
- Map tiles and style: **OpenFreeMap** (`https://tiles.openfreemap.org/styles/liberty`), which is free and needs no API key or account. The style URL can be overridden with `NEXT_PUBLIC_MAP_STYLE_URL`.
- `lib/routes/` (new): pure functions to build route parts from items, chain them into routes, and price them; unit tests with `bun test`.
- `components/routes/` (new): `RouteMap`, `RouteList`, `RoutesView`, and a hook that finds coordinates in the place data.
- `app/board/[boardId]/page.tsx`: the Routes view. `app/trip/[tripId]/page.tsx`: the Routes tab in place of Map; `components/tabs/MapTab.tsx` is removed. `leaflet`, `react-leaflet` and `@types/leaflet` are removed once nothing uses them, with the Leaflet CSS import in `app/layout.tsx`.
- `messages/en.json`, `messages/de.json`: new strings.
- `cypress/e2e/routes.cy.ts` (new), with the map style request stubbed.
