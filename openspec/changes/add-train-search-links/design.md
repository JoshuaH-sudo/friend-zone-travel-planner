# Design

## Context

- `/research` and the board page render `TravelSearchForm` (`app/research/components/TravelSearchForm.tsx`). It holds one `react-hook-form` form with Stays and Flights tabs. Shared values (destination, travellers) live in the one form, and the dates come from `SearchDatesContext` as date options, so they carry over between tabs.
- Links are built by pure modules: `lib/booking-links/` (stays) and `lib/flight-links/` (flights). Each has a neutral search type, a `to…Search()` that keeps only valid values, and one file per provider documenting its URL format. `useProviderList` turns a `ProviderCatalog` into the ordered list with favourites and removed providers, and `ProviderLinks` renders it (pills, or a grid or tabs per date option).
- Places use `PlaceCombobox` (`components/places/`). Airport codes come from `useAirportAutofill`, which trains don't need.
- Unit tests run with `bun test lib` (`lib/flight-links/search.test.ts`, `providers/expedia.test.ts`). UI tests are Cypress specs in `cypress/e2e/`.
- This sandbox's network can't reach any rail site, so no URL format below could be fetched and checked from here.

## Goals / Non-Goals

**Goals:**
- A Trains tab that looks and behaves like the Flights tab, sharing every detail the two have in common.
- `lib/train-links/` with the same shape as `lib/flight-links/`, so a provider is one file and a test.
- Links that work with the place names people type ("Berlin", "München", "Paris"), with no station lookup.

**Non-Goals:**
- Station data or station IDs, departure times, railcards, and any API call.
- A new saved item type: trains are already a saved item kind.

## Decisions

### 1. A third tab in the same form
`SearchKind` becomes `"stays" | "flights" | "trains"`. `useSearchKind` restores `"trains"` from `localStorage` as it does `"flights"`. The Trains tab gets a `TrainFront` (lucide) icon. The tab list stays one row: three short labels fit at 375 px.

The tab reuses the form's existing values: `origin`, `destination`, `tripType`, `adults`, `children`, `childAges`, plus the shared date options. One new value, `railClass: "second" | "first"` (default `"second"`), is added to `TravelSearchValues`.

The From and To fields reuse `placeInput("origin")` and `destinationInput` without the airport code boxes. The airport data isn't loaded for this tab: `useAirportData(kind === "flights")` stays as it is.

*Alternatives:* a separate form for trains. It would lose the carry-over between tabs, which the other two tabs already have.

### 2. Validation
The form's zod schema already requires `origin` and `destination`, so the same errors show on the Trains tab. Links are shown only when both are filled in; otherwise a hint (`search.trains.needPlaces`), like Flights. Dates follow the Flights rules: return trips use the date range and may compare date options; one-way trips use a single departure date and compare departure days.

### 3. `lib/train-links/`
```ts
type RailClass = "second" | "first";
type TrainSearch = {
  origin?: string; destination?: string;   // trimmed, with a trailing "(ABC)" airport code removed
  departDate?: string; returnDate?: string; // YYYY-MM-DD, return only on return trips and after departDate
  tripType: TripType;
  adults?: number; childAges?: number[];
  railClass: RailClass;
};
type TrainProvider = { id; label; build(search): string | undefined };
export const trainProviders: TrainProvider[];
export function buildTrainLinks(search: TrainSearch): TrainProviderLink[];
export function toTrainSearch(input: TrainSearchInput): TrainSearch;
```
`toTrainSearch` keeps only valid values, as `toFlightSearch` does, and reuses the same limits (adults 1–30, children 0–10, ages 0–17). From and To are shared with Flights, where people may type a place with its code ("Lisbon (LIS)"), so a trailing bracketed code is removed. The home airport from Settings fills From with its place label ("London"), which rail sites read as a city. A provider whose link needs both places returns `undefined` when one is missing; `ProviderLinks` already shows `unavailableText` in its place.

Every provider file documents its params with an example, as the flight providers do, and builds URLs with `URL`/`URLSearchParams` or `encodeURIComponent`, never by joining raw text.

### 4. Providers
Chosen because their links take plain place names. Each format is from the provider's public pages or documentation; none could be fetched from this sandbox, so each must be opened by hand in a browser during implementation (task 6.1), and any part that doesn't work is dropped from that provider.

- **Deutsche Bahn** (`https://www.bahn.de/buchung/fahrplan/suche#…`): parameters go in the hash. `so` / `zo` take the From / To text, `hd` the departure as `YYYY-MM-DDT08:00:00` (08:00 as a sensible default, since the form has no time), `kl` the class (`2` or `1`), and `r` one entry per traveller group (`13:16:KLASSENLOS:<n>` for adults). Return date and child passengers are added only if the manual check shows bahn.de reads them; otherwise the user sets them on bahn.de. The most complete link, and it covers most of Europe, not only Germany.
- **Trainline** (`https://www.thetrainline.com/en/train-times/<from>-to-<to>`): a route page with times and a search box filled with the route. Slugs are lower case, accents removed (`lib/places/normalise.ts`), non-letters replaced by `-`. Its results page needs station URNs, so dates and passengers can't be passed. Rare routes may not have a page.
- **Omio** (`https://www.omio.com/trains/<from>/<to>`): the route page, slugged the same way. Results pages need Omio position IDs.
- **Rome2Rio** (`https://www.rome2rio.com/map/<From>/<To>`): free text in two path segments (encoded with `encodeURIComponent`). It shows every way to get there, trains included, with links on to the operator. It takes free text for any two places.
- **Google Maps** (`https://www.google.com/maps/dir/?api=1&origin=…&destination=…&travelmode=transit`): Google's documented Maps URLs API. Public transport directions for any two places. It has no date parameter for `api=1`.
- **Checked and left out**: SNCF Connect, Trenitalia, ÖBB, Renfe and Rail Europe (no documented link format that takes free text), Seat61 (a guide, not a search).

*Alternatives:* only national operators with full prefill. That covers one country each and needs station IDs for most of them.

### 5. Provider list
`useProviderList.ts` gets `trainCatalog` (`storageKey: "fzt-search-train-providers"`, ids from `trainProviders`, `build: buildTrainLinks`). Nothing else changes in `ProviderLinks`; `unavailableText` is `search.trains.needPlaces`' short form ("needs both places").

### 6. Tests
- `lib/train-links/search.test.ts`: valid values kept, bad ones dropped, return date dropped on one-way trips and when not after departure, bracketed airport code removed.
- `lib/train-links/providers/*.test.ts`: the exact URL for Berlin → München on a fixed date with two adults in 1st class, plus slugs with accents and spaces ("São Paulo", "Frankfurt am Main"), and a missing place giving `undefined`.
- `cypress/e2e/train-search.cy.ts`: the tab switches and is remembered; From, To, dates and travellers carry over from Flights and Stays; the hint shows until both places are in; the five links with exact `href`s, `target="_blank"` and a safe `rel`; class and one-way change the DB link; star, remove and add back.

## Risks / Trade-offs

- **URL formats can change** without notice, and none could be fetched here. → Each provider is one small documented file, and the manual check in task 6.1 is required before the change is done.
- **Route pages miss rare routes** (Trainline, Omio). → Rome2Rio and Google Maps take any two places as free text, and the user can remove providers they don't like.
- **Only bahn.de takes dates and travellers.** → The tab says so in a short note under the form, so people aren't surprised.
- **Flight-style text in From or To** ("Lisbon (LIS)") names an airport, not a station. → The bracketed code is removed, and rail sites find the city from "Lisbon".
