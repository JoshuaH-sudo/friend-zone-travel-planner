# Proposal

## Why

On the Flights tab, Skyscanner, Kayak and Momondo only get a link once the user has typed a 3-letter code for both the origin and the destination. Most people don't know that Porto is OPO or that "all London airports" is LON, so these three providers usually show "needs codes". The place fields are also plain text: there are no suggestions, not even for the places the user has already put on a board, and a typo or a German name ("Lissabon") goes straight to the providers.

Both problems can be fixed on the device, with no account and no server, by bundling two open datasets: OurAirports (public domain) for airports, and the GeoNames city list (CC BY 4.0) for city names and coordinates.

## What Changes

- **Place autocomplete.** The stays destination and the flight From and To fields suggest places as the user types. The user's own places come first: board places, trip stops and recent searches. After them come cities from a bundled GeoNames list, ranked by population, matched on English and German names and ignoring accents ("Lissabon", "Mailand", "Sao Paulo"). Picking a suggestion is optional: free text still works everywhere it works today.
- **Picking a city keeps its coordinates** and a clean display name ("Lisbon, Portugal"). The coordinates stay in the form state for this search; nothing new is saved to the database.
- **Airport codes picked automatically.** When a place has one confident airport match, its code is filled in: a single airport (Porto → OPO), a multi-airport city code (London → LON, New York → NYC), or the nearest large or medium airport to a picked city (Sintra → LIS). When there are several possible codes, they are offered as suggestions and none is filled in. A code the user typed or chose is never overwritten.
- **The code inputs become a code picker** listing the matching airports ("London – all airports (LON)", "London Heathrow (LHR)"). An auto-picked code is marked as automatic and shows the airport it stands for.
- **One shared place picker.** The board's `DestinationCombobox` becomes a shared component used by `/research`, the board search and the flight From field. On boards, it keeps the "add to board" option.
- **Data is loaded only when needed.** Airports are loaded when the Flights tab opens. Cities are loaded when the user starts typing in a place field. Neither is part of the JavaScript bundle.
- **Attribution.** GeoNames is credited under the suggestions and on the support page, as CC BY 4.0 requires. OurAirports gets a courtesy credit.
- **A home airport in Settings** pre-fills From when nothing else says where from.
- **Board places remember a chosen airport**, so choosing LGW for a board's London brings LGW back next time (`BoardPlace.airportCode`, with an RxDB migration).
- **A unit test runner for the matcher.** `bun test` (built into Bun, no new dependency) runs the matcher's worked examples exactly. Cypress covers the UI.

## Capabilities

### New Capabilities
- `destination-autocomplete`: suggesting places for the destination and origin fields, from the user's own places first and then a bundled city list, with coordinates kept for a picked city.
- `airport-autoselect`: turning a place into an IATA airport or city code from bundled airport data and a hand-kept list of city codes, filling the code only when the match is confident and never over a code the user set.

### Modified Capabilities
<!-- None. Flight search is in PR #67 and booking search links are in the unarchived change `add-accommodation-search-links`, so neither is in openspec/specs/ yet and they cannot take a delta here. Where this change alters their behaviour (codes filled automatically, the destination field becoming a picker), the rule is written as a requirement of the new capabilities. -->

## Impact

- **New data build**: `scripts/build-places.ts`, run by hand with `bun scripts/build-places.ts`. It writes committed JSON to `public/data/places/` (`airports.v1.json`, `cities-core.v1.json`, `cities-rest.v1.json`, `admin1.v1.json`, `NOTICE.md`). Downloads go to a gitignored `.cache/places/`.
- **New library code**: `lib/places/` (`normalise.ts`, `city-codes.ts`, `match.ts`, `airports.ts`, `load.ts`, `recent.ts`) and `lib/places/*.test.ts`.
- **UI**: `components/places/PlaceCombobox.tsx` (generalised from `app/board/[boardId]/components/DestinationCombobox.tsx`), `components/places/AirportCodeCombobox.tsx`, and changes to `app/research/components/TravelSearchForm.tsx` (`placeWithCode`, the origin input and the destination input) and `app/board/[boardId]/components/BoardSearch.tsx`.
- **Flight links**: `lib/flight-links/search.ts` keeps `airportCode()` as it is. The auto-picked code arrives through the existing `originCode`/`destinationCode` fields, so no provider changes.
- **Translations**: new `places.*` keys and new `search.flights.*` keys, in both `messages/en.json` and `messages/de.json`.
- **Tests**: `package.json` gets a `test:unit` script (`bun test lib`). There's a new `cypress/e2e/place-autocomplete.cy.ts`, `cypress/e2e/flight-search.cy.ts` is extended, and data fixtures go in `cypress/fixtures/places/`.
- **Size**: 84 KB (gzipped) when the Flights tab opens, about 140 KB (cities and regions) when a place field is first focused, and about 300 KB more in the background after that. The repository grows by about 1.4 MB of JSON.
- **Dependencies**: none new.
- **Database**: `BoardPlace` gains an optional `airportCode`, with a schema version bump and migration. Settings gain an optional `homeAirport`.

## Out of Scope

- Online place search. Photon (komoot) could be an opt-in setting later. Nominatim's usage policy forbids autocomplete, so it won't be used for this.
- Storing coordinates on board places. Deferred: it needs another RxDB migration, and a board place's name can be looked up in the city list when it's used.
- Train stations, ferry ports, and airports with no scheduled service.
- Translating city names into languages other than English and German.
