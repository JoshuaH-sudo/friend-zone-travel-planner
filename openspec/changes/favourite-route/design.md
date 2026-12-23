# Design

## Context

Routes are built in `lib/routes/routes.ts` and listed by `RoutesView`. Each route has a stable `key`: `"booked"` for the trip's bookings, or the joined part keys for a derived route, so a key stays the same while the same items with the same dates make up the route. The shown routes are remembered per device in localStorage (`fzt-routes-shown:<board|trip>:<id>`). Boards and trips are RxDB documents, stored locally and included in data export/import.

## Goals / Non-Goals

**Goals:** remove the Planned order row; let the user mark one route per board or trip as their favourite, keep it at the top and show it by default.

**Non-Goals:** several favourites or a ranking; favourites that survive changes to the route's items (a changed route is a different route); syncing between devices beyond what export/import already does.

## Decisions

### Remove the Planned order route
`plannedRoute`, the `"planned"` kind and `PLANNED_COLOR` go. Colours are assigned from the palette in list order as before. The default selection becomes: favourite, else Booked, else the first derived route, else nothing. A board with places but no dated items shows the empty hint over a map with no lines.

### Favourite stored on the document, keyed by route key
`favouriteRouteKey?: string` on `BoardDocument` and `TripDocument`. Derived route keys join one key per part, so they can be long; the schema allows up to 4000 characters, which covers a route through all 12 places plus the start with 100-character item ids. Writing uses `incrementalPatch` with `updatedAt`, as other board/trip edits do.

*Alternative:* localStorage next to the shown routes. Simpler (no schema change), but the favourite would be lost on export/import, clearing site data or another browser, and the favourite reads as a decision about the plan, not a view setting.

### Ordering
A pure `withFavourite(routes, key)` sets `favourite: true` on the matching route and keeps the order, so route colours (assigned by position) do not change when a route is starred; with no match it returns the list unchanged. The Routes view lists the favourite first with `favouriteFirst`. It runs after `markCheapest`, so the Cheapest mark is unaffected. The favourite is placed first even before Booked.

### Default shown
`defaultShown` picks the favourite first. It only applies when nothing is remembered for the board or trip on this device (or every remembered route is gone), so starring a route does not change what the user has chosen to show. Starring a route that is hidden also shows it, so the star never refers to something invisible on the map.

### UI
A star icon button (lucide `Star`, filled when favourite) at the right of each row's title, before the cost. It is a separate button, not part of the row's checkbox label. Labels: en "Favourite route" / "Unfavourite route", de "Als Favorit markieren" / "Favorit entfernen".

## Risks / Trade-offs

- [Schema bump on two collections] → Additive optional field with identity migrations, like the earlier `airportCode` and `homeAirport` bumps. Export files from older versions import unchanged; exports from this version imported into an older build would fail schema validation on the new field, as with every earlier additive field.
- [Favourite disappears when its items change] → Intended: it is ignored rather than guessed. The star can simply be set again.
- [Removing the Planned order hides place order on boards with no dated items] → The board's places are still listed in its Places view; the Routes view is about joined-up options.

## Resolved Questions

- Where the favourite is kept: on the board or trip document (confirmed in review).
- Order on trips: the favourite is listed above the Booked route (confirmed in review).
