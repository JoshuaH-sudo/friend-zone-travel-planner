# Design

## Context

- Trips, stops, accommodations, transports and expenses are RxDB collections (`lib/rxdb-schema.ts`, `lib/rxdb-database.ts`). Accommodations and transports belong to a stop, not directly to a trip.
- The trip page (`app/trip/[tripId]/page.tsx`) has `TabId = "overview" | "itinerary" | "map" | "budget"` and renders one tab component per id.
- `/search` keeps saved stays in localStorage (`fzt-saved-stays`), outside RxDB and outside any trip. Its helpers already do most of what saved items need: `parseStayUrl` (first link in pasted text), `platformOf` (brand from host), and `nightsOf` / `priceBreakdown` in `app/search/components/useSavedStays.ts`.
- `convert()` and `useExchangeRates()` already turn prices into the user's currency.
- Full export/import (`lib/app-data-transfer.ts`) reads each collection with `readArray`, and already treats a missing `expenses` array as empty. `exportRawDatabaseBackup` lists the collections by hand.
- The share link (`lib/share.ts`) is a compressed `ShareBundle` with `v: 1`.
- Design mock-ups: the "Friend Zone travel — research hub redesign" canvas (Research tab, phone list). Votes, the link inbox and the compare view shown there are not part of this change.

## Goals / Non-Goals

**Goals:**
- One place per trip for everything still being decided, kept in RxDB next to the trip so it is exported, imported and shared with it.
- Reuse the saved-stays link and price helpers rather than writing a second copy.
- Hand a chosen stay or journey to the existing accommodation and transport forms, so the itinerary and budget stay the only place for booked things.

**Non-Goals:**
- Changing `/search` or migrating its saved stays (follow-up `link-inbox` change).
- A compare view, votes, comments, share-sheet capture, or fetching anything from linked sites.
- Expenses: activities that get booked are not turned into expenses in this change.

## Decisions

### 1. A `savedItems` RxDB collection, keyed by trip

```ts
type SavedItemKind = "stay" | "flight" | "train" | "activity" | "link" | "note";
type SavedItemStatus = "idea" | "shortlisted" | "booked";

type SavedItemDocument = {
  id: string;
  tripId: string;            // ref: trips, indexed
  kind: SavedItemKind;
  status: SavedItemStatus;   // notes are stored as "idea" and the UI hides it
  url?: string;              // absent for notes
  platform?: string;
  name?: string;
  notes?: string;
  price?: number;            // multipleOf 0.01, minimum 0
  currency?: string;
  priceBasis?: "night" | "total" | "person";
  startDate?: string;        // "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM"
  endDate?: string;
  bookedRef?: { collection: "accommodations" | "transports"; id: string };
  createdAt: number;
  updatedAt: number;
};
```

`startDate`/`endDate` cover check-in/out, departure/arrival and an activity's day, so one schema serves every kind. `priceBasis: "person"` is added because flight and activity prices are usually per person. Schema version 0, so no migration strategy is needed.

*Alternative:* move `/search` saved stays into this collection now, with an optional `tripId`. Rejected for this change: it changes `/search` behaviour and its Cypress tests, and an item with no trip needs the inbox UI. `tripId` is required here and can be made optional in the inbox change with a schema migration.

### 2. Shared helpers move to `lib/saved-items/`
- `nightsOf` and `priceBreakdown` move from `useSavedStays.ts` to `lib/saved-items/price.ts`, and `useSavedStays.ts` re-exports them so `/search` imports keep working. `priceBreakdown` gains the `person` basis (total = price × travellers; travellers come from the trip later, default 1 for now and shown as "per person").
- `lib/saved-items/kind.ts`: `kindOf(url)` maps the host to a kind. Stay hosts reuse the keys of `BRANDS` in `lib/saved-stays/platform.ts` (exported for this). Flight, train and activity hosts are short lists in the same file (e.g. `skyscanner`, `kayak`, `google.*/travel/flights`, `ryanair`, `easyjet`, `lufthansa`; `bahn`, `thetrainline`, `omio`, `sncf-connect`; `getyourguide`, `viator`, `klook`, `tiqets`). Unknown hosts → `link`.
- `lib/saved-items/sort.ts`: `sectionsOf(items, toDefault)` returns the ordered, non-empty sections with items sorted and `cheapest` flags; `estimateOf(items, toDefault)` returns the total and the ids it used. Both are pure and take a converter, as `compareOptions` does on `/search`.

`platformOf` and `parseStayUrl` stay where they are and are imported as they are.

### 3. Research tab components
Under `app/trip/[tripId]/components/research/`:
- `ResearchTab.tsx`: queries `savedItems` for the trip with `useRxQuery`, renders the estimate, paste bar, filter chips and sections.
- `PasteBar.tsx`: a form with one input. Submit runs `parseStayUrl`; with a URL it inserts `{ kind: kindOf(url), platform: platformOf(url), status: "idea" }`; without one it inserts a note.
- `SavedItemRow.tsx`: platform badge, name, meta line, price, status select, open link (`target="_blank" rel="noopener noreferrer"`), edit and delete in a menu.
- `SavedItemForm.tsx`: dialog with fields per kind, built with react-hook-form and zod like the existing forms.
- `BookItemDialog.tsx`: stop picker (existing stops, or a new stop name when there are none), then the existing form (decision 4).

The tab is added to `TabId` as `"research"` and placed between Overview and Itinerary. The count in the label comes from the same query.

### 4. "Mark as booked" reuses the existing forms with initial values
`AccommodationForm` and `TransportForm` gain an optional `initialValues` prop and an `onSaved(id)` callback. They are not otherwise changed. `BookItemDialog` maps the item:
- stay → accommodation: `name`, `price` = total from `priceBreakdown`, `currency`, `checkIn = startDate`, `checkOut = endDate`.
- flight/train → transport: `type`, `name`, `price` (per-person price × 1 until travellers exist; the user edits it), `departureDateTime = startDate`, `arrivalDateTime = endDate`.

`onSaved` sets the item to `booked` with `bookedRef`. Cancelling closes the dialog without touching the item.

To return an item to Shortlisted when its record is deleted, `ResearchTab` also queries the trip's accommodations and transports (already loaded by `useTripData`) and, for any booked item whose `bookedRef.id` is missing, patches it to `shortlisted` and clears `bookedRef`. This is done in one effect guarded so it runs only when the set of record ids changes.

*Alternative:* delete hooks on the accommodation and transport collections. Rejected: RxDB middleware would run for imports and share-link restores too, and the check in the tab is enough because the status only matters where it is shown.

### 5. Export, import and share
- `exportAppData` / `importAppData` include `savedItems`. Import treats a missing array as empty, like `expenses`. `exportRawDatabaseBackup` adds the collection to its list.
- `ShareBundle` gains optional `savedItems?: SavedItemDocument[]`. `v` stays 1, because older readers ignore unknown fields and newer readers treat the field as optional. On restore, items get the new trip id like the other documents, and `bookedRef` ids are remapped with the same id map used for accommodations and transports.

### 6. Strings and accessibility
All labels go in `messages/en.json` and `messages/de.json` under a `research` namespace. Filter chips use `aria-pressed`; the status control is a real select; the paste input has a visible-to-screen-readers label; icon-only buttons have `aria-label`s.

## Risks / Trade-offs

- [Host lists for flights, trains and activities will miss sites] → Unknown hosts fall back to Link and the user can change the kind. The lists are data in one file and easy to grow.
- [Two places for saved stays until the inbox change lands] → `/search` stays as it is and is clearly not trip-specific. The inbox change will migrate them.
- [Prices per person vs per group are easy to mix up] → The basis is shown next to every price, and the estimate says it is an estimate.
- [Share links get larger] → Items are small text. If needed, the share flow can offer to leave out research later.

## Migration Plan

Adding a collection needs no data migration. Existing exports and share links import with no saved items. Rolling back means removing the tab and collection; the IndexedDB store for `savedItems` is left unused.
