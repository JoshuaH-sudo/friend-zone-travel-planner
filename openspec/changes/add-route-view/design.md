# Design

## Context

- Boards (`BoardDocument`) have ordered `places`, an optional `origin`, and `travellers`. Saved items (`SavedItemDocument`) have a `kind`, optional `placeId`, `startDate`/`endDate`, a price, and for flights `flight: { outbound, return? }` with `fromPlace`/`toPlace` names and `from`/`to` airport codes per leg.
- `lib/saved-items/place.ts` already matches flight ends to board places (`samePlace`, airport codes) and `lib/saved-items/sort.ts` prices items (`totalOf`, `convertedTotalOf`, per-person prices).
- Trips have ordered stops; booked accommodations and transports belong to a stop. A trip's Research tab shows the saved items with its `tripId`.
- The trip page's Map tab uses Leaflet with OSM raster tiles and looks up stop names one by one on Nominatim.
- `lib/places/` loads bundled airports (`airports.v1.json`, IATA code → lat/lng) and cities (`cities-core.v1.json`, `cities-rest.v1.json`, names and alternate names → lat/lng) from `public/data/places/` on demand.
- A sibling change (CRT-9) adds a train form to the Research tab. If it gives trains from/to places, trains become journeys the same way flights are (decision 2); if not, a train is placed by its `placeId` only.

## Goals / Non-Goals

**Goals:**
- Show every reasonable path through the saved options, without the user drawing anything.
- Keep the derivation pure and unit-tested; keep the map a thin view over it.
- No paid tile provider, no API key, and no place names sent to a geocoder.

**Non-Goals:**
- Road or rail routing, travel times, editing routes, booking a route (see proposal).

## Decisions

### 1. Places, the "nodes" of a route
- On a board: the board's places, plus the **start** (the board's `origin`, else the home airport's label from Settings) when set.
- On a trip: the trip's stops (as `{ id: stop.id, name: stop.name }`), plus the trip's `startLocation`.
- An item belongs to a place by its `placeId`; on a trip, items whose `placeId` is not a stop are matched to a stop by name (`placeOf` with the stops as places).
- A journey end belongs to a place when `samePlace` or the airport code matches (the existing `isEnd`), or to the start when its name or code matches the start.

### 2. Route parts (`lib/routes/parts.ts`)

```ts
type RoutePart =
  | { type: "journey"; itemId: string; legIndex: 0 | 1; mode: "flight" | "train" | "bus" | "car";
      from: string; to: string; depart?: string; arrive?: string } // place ids, dates
  | { type: "stay"; itemId: string; at: string; from: string; to: string }; // check-in, check-out
```

- A flight or train with legs (`flight` details) gives one journey per leg whose two ends are known places and which has a departure (the leg's own, else the item's start date for the outbound and end date for the return). Flights and trains that give no journey are listed as "Not on a route".
- A stay gives a part when it has a place and both dates.
- Activities, links and notes are not parts.
- On a trip, booked transports and accommodations make the Booked route (decision 4), not parts.

### 3. Chaining parts into routes (`lib/routes/chain.ts`)
Part B can **follow** part A when, comparing days only:
- place: A ends where B starts (a journey's `to`, a stay's `at`), or both are stays in different places and no saved journey fits between them (a gap with no journey saved, drawn dashed). Two stays in the same place never follow each other: they are alternatives, not one visit;
- time: B starts on the day A ends or the day after (overnight arrivals and early departures). Journeys with no date are not parts (decision 2).
- the two legs of one return flight stay together: a route that uses the outbound leg must use its return leg if it reaches the return's departure place, and the return leg is never used without the outbound.
- no place is visited twice, except that a route may end at its first place (a round trip).

A route is a chain that cannot be extended at either end. Chains are found with a depth-first search from every part; a finished chain is kept only if no part could be put in front of it while keeping every rule (checked by replaying the rules over the longer chain). The search stops after 2000 finished chains; at most 50 routes are kept, sorted by places visited (most first), then estimated cost (cheapest first, unpriced last), then start date. The view says when more routes exist than are shown.

Two stays in one place that both fit the same gap give two routes. This is what the ticket asks for (accommodation on different dates = different paths), and it keeps one item per part, so a route's cost is a plain sum.

*Alternative:* one route per sequence of places, with the stay and journey options listed inside it. Rejected because the dates differ between the options, which is the difference the user wants to see; and the list's per-route items already make the choices visible.

### 4. Fixed routes
- **Planned order**: the board's places in order (start → places → start when a start is set), or the trip's stops in order. No items, no cost. Always first.
- **Booked** (trips only): the stops that have bookings, in the order of their first booking (the stop order breaks ties), each reached by its booked transports (filed under the stop, so from the previous booked stop or the start) and with its accommodations. Shown when the trip has any booking.

### 5. Cost
A route's cost is the sum of its items' totals for the group, converted to the user's currency with the existing `convertedTotalOf` (stays: total for their nights; per-person prices × the board's `travellers`, or 1 on a trip). A return flight counts once. A route with any unpriced item shows "from" before its cost. The cheapest priced route (ties included) is marked when two or more routes have a cost.

### 6. Coordinates (`components/routes/usePlaceCoordinates.ts`)
For each place name: an airport code saved on the board place (or in brackets in the name, or a city code such as LON) → airport coordinates; else the best exact city match (`searchCities` on the core index, then all cities) for the name; else a match allowing one typo, because the data has local spellings only for some cities ("Sevilla" for "Seville"). Results are memoised per name. Nothing is fetched except the bundled data files, which the place autocomplete already loads. Places with no match are listed under the map and their routes are drawn without them (the line joins the places before and after).

### 7. Map (`components/routes/RouteMap.tsx`)
- `maplibre-gl` directly, created in an effect in a client component loaded with `next/dynamic({ ssr: false })`. The map is created once and its sources updated when the shown routes change.
- MapLibre looks for its worker next to its own file, which the bundler moves, and the Next dev server serves `.mjs` without a JavaScript content type, which a module worker needs. The component references the worker with `new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url)` (the bundler emits it), fetches it once and passes a `text/javascript` blob URL to `setWorkerUrl`. If that or WebGL fails, a message replaces the map and the list still works.
- Style: `process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty"`. OpenFreeMap needs no key and no sign-up; attribution (OpenFreeMap, OpenMapTiles, OpenStreetMap) is shown by MapLibre's attribution control from the style.
- One GeoJSON source with a feature per shown route segment and one per marker. Line colour and dash come from feature properties. Flights are drawn as great-circle arcs (sampled points), other parts straight. When two shown routes share a segment, each gets a small `line-offset` by its index so both stay visible.
- Markers are HTML markers (number of the place in that route) in the route colour, so they need no glyphs and still draw on the fallback style. Shown routes' markers are nudged sideways like their lines. Clicking a marker shows a popup with the place name and the route's stays there.
- The map fits the bounds of the shown routes when the selection changes.
- Colours: grey for the Planned order, then an 8-colour palette chosen for contrast on the light map style and with each other, assigned in list order; routes beyond 8 reuse the palette (dashes are kept for gaps).

### 8. List and toggles (`components/routes/RouteList.tsx`)
- Wide screens: a panel over the left of the map, scrolling on its own. Phones: a sheet at the bottom of the map that can be expanded.
- Each row: colour swatch, a checkbox (the toggle), places in order, date range, cost and Cheapest mark, and an expandable list of its items (name, kind icon, date). Selecting an item opens it in the existing item panel on boards.
- Default shown routes: Booked (if any), else the first derived route (most places, then cheapest), else Planned order. The cheapest route overall can be a partial one, so it is not the default. "Show all" / "Hide all" actions.
- Shown routes are stored in localStorage under `fzt-routes-shown:<board|trip>:<id>` as route keys (the joined item ids and leg indices, so a key survives reloads and stays valid until those items change).

### 9. Placement
- Board: `View` gains `"routes"`; the switch label is "Routes". The view uses the board's items and places.
- Trip: the `map` tab id becomes `routes`; `?tab=map` still opens it. `MapTab.tsx` and the Leaflet dependencies are removed.

## Risks / Trade-offs

- [Too many routes on a big board] → The search is capped and sorted; the list shows the best 50 and says so.
- [Date rules too strict or too loose] → The one-day tolerance is one constant in `chain.ts`, covered by unit tests.
- [OpenFreeMap is a free community service with no SLA] → The style URL is one environment variable; any MapLibre style (e.g. a self-hosted one, or a keyed provider) can replace it. If the style fails to load, routes and markers still draw on a blank background and the list still works.
- [Bundled city data names a different city with the same name] → Matching prefers the board place's airport code and then the most populous city, as the autocomplete does.
- [Removing the Map tab] → The Routes tab shows the same stops in order (Planned order), plus the booked itinerary.

## Migration Plan

No data changes. The new dependency is client-only. Rolling back restores the Map tab and Leaflet.
