# Design

## Context

- `add-trip-research` (implemented on this branch) added the `savedItems` collection (schema version 0, `tripId` required and indexed), `lib/saved-items/` (`kindOf`, `priceBreakdown`, `sectionsOf`, `estimateOf`, `totalOf`, `convertedTotalOf`), and the trip Research tab components in `app/trip/[tripId]/components/research/` (`PasteBar`, `SavedItemRow`, `SavedItemForm`, `BookItemDialog`).
- `app/page.tsx` is the trips list. `components/layout/AppLayout.tsx` holds the navigation (`/`, `/search`, `/settings`).
- `lib/share.ts` encodes a `ShareBundle` (`v: 1`) with lz-string; `lib/app-data-transfer.ts` exports and imports every collection, treating missing arrays as empty.
- Design: canvas page "V2 — Research-first".

## Goals / Non-Goals

**Goals:**
- Research works with no trip at all, and the trip Research tab keeps working unchanged.
- Reuse the Research tab's components and pure helpers on the board page instead of building a second set.
- Keep everything local and fetch nothing, as before.

**Non-Goals:**
- Items in several boards, votes, shared editing, weather/holidays/events, Map and Notes views, share-sheet capture (see proposal).

## Decisions

### 1. A `boards` collection with places inside the document

```ts
type BoardPlace = { id: string; name: string };

type BoardDocument = {
  id: string;
  name: string;
  description?: string;
  color?: string;             // same palette as trip banner colours
  travellers?: number;        // 1–50
  nights?: number;            // 1–365
  budgetPerPerson?: number;
  currency?: string;
  origin?: string;            // starting point, as trips have
  places: BoardPlace[];       // order = display order, max 12
  leadingPlaceId?: string;
  tripId?: string;            // ref: trips (not indexed: optional)
  createdAt: number;
  updatedAt: number;
};
```

Places live in the board document because they are few, always read with the board, and reordered as a whole. *Alternative:* a `places` collection. Rejected: more queries and reactive joins for no gain at this size.

### 2. `savedItems` schema version 1

`tripId` becomes optional; `boardId?` and `placeId?` are added. The Dexie storage cannot index optional fields, so the `tripId` index is dropped and `boardId` is not indexed (`createdAt` is indexed instead); trip, board and Inbox queries scan the small local collection. The migration strategy for version 1 returns the document unchanged. Inbox = items with no `boardId`. RxDB cannot index or query "field is missing" efficiently, so the Inbox query is `find({ selector: { boardId: { $exists: false } } })` over the small item set; acceptable for local data.

*Alternative:* `boardIds: string[]` for items in several boards. Rejected for now: RxDB indexes do not cover array fields, and the design's "Also in" is a follow-up.

### 3. One-time boards for existing trips
After the database opens, `ensureTripBoards(db)` runs once, guarded by a `boardsBackfilled` flag on the settings document (settings schema version bump with a no-op migration). For each trip with saved items and no board whose `tripId` is that trip, it inserts a board `{ name: trip.name, color: trip.bannerColor, origin: trip.startLocation, tripId }` and patches those items with its `boardId`. Running it from the provider rather than inside an RxDB migration strategy keeps migrations pure (they cannot insert into other collections).

### 4. Pure helpers added to `lib/saved-items/`
- `place.ts`: `placeOf(item, places)` normalises (lower case, NFD with accents stripped) the URL's host and path and the item's name, and returns the id of the single place whose normalised name occurs as a whole word, or `undefined`.
- `sort.ts` gains `placeSummaryOf(items, board, toDefault)`, returning `{ flights?, stayPerNight?, estimate?, estimateParts, missing: ("nights"|"travellers")[], count }` following the spec's estimate rule, and `compareOf(board, items, toDefault)` returning one summary per place with `cheapest` flags (ties included, only when two or more places have an estimate). Flights "there" and "back" are told apart by comparing the item's departure with the place's other flights: the earliest departing half is "there". When that is ambiguous (one flight, or all on one day) the single cheapest flight is doubled and the summary says "one way × 2".

### 5. Routes and components
- `app/page.tsx` → Library. The current trips list moves verbatim to `app/trips/page.tsx`; its "New trip" dialog is unchanged. `home.cy.ts` visits `/trips`.
- `app/inbox/page.tsx` → Inbox.
- `app/board/[boardId]/page.tsx` with `components/BoardHeader.tsx`, `ColumnsView.tsx`, `CompareView.tsx`, `PlaceColumn.tsx`, `PlaceSummary.tsx`, `ItemPanel.tsx`, `BoardForm.tsx`, `PlanTripDialog.tsx`.
- `PasteBar`, `SavedItemRow` and `SavedItemForm` move from `app/trip/[tripId]/components/research/` to `components/research/` and take an optional `boardId`/`placeId`/`tripId` instead of assuming a trip. The trip Research tab imports them from the new place. `SavedItemForm` gains board and place pickers.
- `ItemPanel` uses the base-ui `Sheet`/`Dialog` already in `components/ui/` on narrow screens (`useMediaQuery("(max-width: 1023px)")` from `compare-date-options`) and an inline aside on wide screens, so only one is in the DOM.
- Moving items between places: a place select in the row's menu and in the panel. Drag and drop between columns with `@dnd-kit` (already a dependency) is a task of its own and can be cut if it slips.

### 6. Plan as a trip
`PlanTripDialog` confirms the name and start date, then in one async function: inserts the trip (banner colour from the board), inserts the stop when a place is chosen, sets `board.tripId`, and bulk-patches the chosen items with `tripId`. It then routes to `/trip/<id>?tab=research`; the trip page reads `tab` from the query to open that tab. If any step fails, the created documents are removed and a toast explains the error.

### 7. Export, import and sharing
- `exportAppData`/`importAppData`/`exportRawDatabaseBackup` include `boards`; missing = empty.
- `share.ts` gets `BoardShareBundle = { v: 1; kind: "board"; board; items }`. Trip bundles keep no `kind` and are read as trips. On import the board and items get new ids (`generateId`), place ids are kept (they are local to the board), and `tripId`/`bookedRef` are dropped. The share route checks `kind` to decide which import to run.

### 8. Navigation
`AppLayout` lists Library (`/`), Inbox (`/inbox`, with count), Trips (`/trips`), Search, Settings, and on wide screens a Boards section listing boards by most recently updated. On phones, a bottom bar holds Boards (Library), Inbox, Search, Trips, as in the design.

## Risks / Trade-offs

- [Moving the trips list off `/` breaks habits and the e2e tests] → Trips stays one click away in the navigation; `home.cy.ts` is updated in the same task.
- [Place matching by name is crude] → It only acts on exactly one match and the user can always change the place.
- [Estimate rules are opinionated] → The summary shows its parts and what is missing; the rule is in one pure function and easy to change.
- [Moving shared components can break the trip Research tab] → The move is its own task, verified by the existing `trip-research.cy.ts` before anything else changes.

## Migration Plan

`savedItems` v0 → v1 is a no-op migration. `boards` is a new collection. `ensureTripBoards` runs once after upgrade. Older exports and share links import unchanged. Rolling back: the `boards` store and the new item fields are ignored by the previous version only if `savedItems` is not downgraded, so roll back by restoring an export taken before the upgrade.
