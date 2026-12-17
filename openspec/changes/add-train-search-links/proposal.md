# Proposal

## Why

The research search card on `/research` (and on boards) has Stays and Flights tabs that turn one set of details into prefilled links on outside sites. Trains are a common way to travel between European cities, and the app already saves train links (`kind: "train"`). But there is no train search, so people retype the origin, destination, dates and travellers into each rail site by hand. A Trains tab built the same way as Flights fixes that, with no account, back end or provider API.

## What Changes

- **A third tab, "Trains"**, beside Stays and Flights in `TravelSearchForm`, with a train icon. The last tab picked is remembered as it is today (`fzt-search-kind` can now be `"trains"`).
- **Train form fields**: From and To (the shared place picker, with no airport code boxes), Return or One way, the dates (the shared date range or a single departure date for one-way, with date options), adults, children and each child's age, and travel class (2nd or 1st).
- **Shared details carry over** between all three tabs: From, To, trip type, dates and date options, adults, children and child ages. Rooms and price stay with stays; airport codes, cabin and direct-only stay with flights.
- **Prefilled links** to five providers once both From and To are filled in: **Deutsche Bahn** (bahn.de, the most complete link: places, departure date and class), **Trainline**, **Omio**, **Rome2Rio** and **Google Maps** (public transport directions). Each opens in a new tab. Until both places are entered, the tab shows a short hint in place of the links.
- **The same provider controls as the other tabs**: star (listed first), remove and add back, kept per tab in `localStorage` (`fzt-search-train-providers`), and one link per provider per date option when there are two or more options.
- **Pure link builders** in a new `lib/train-links/`, laid out like `lib/flight-links/`: a provider-neutral `TrainSearch`, `toTrainSearch()` for turning raw form values into it, and one documented file per provider.
- **English and German translations** for every new string.
- **Tests**: `bun test` unit tests for `toTrainSearch()` and every provider's URL, and a new Cypress spec `cypress/e2e/train-search.cy.ts`.

## Capabilities

### New Capabilities
- `train-search-links`: A Trains tab in the research search that turns origin, destination, dates, travellers and class into prefilled search links on Deutsche Bahn, Trainline, Omio, Rome2Rio and Google Maps.

### Modified Capabilities
<!-- None. Stay and flight search (`booking-search-links`, and flight search from PR #67) have not been archived into openspec/specs/, so they cannot take a delta here. The rules this change adds to the shared form (a third tab, fields carried over to it) are written as requirements of the new capability. -->

## Impact

- **New library code**: `lib/train-links/` (`index.ts`, `search.ts`, `providers/deutsche-bahn.ts`, `trainline.ts`, `omio.ts`, `rome2rio.ts`, `google-maps.ts`) with `*.test.ts` files beside them.
- **UI**: `app/research/components/TravelSearchForm.tsx` (third tab, train fields, `railClass` value, `SearchKind` gains `"trains"`), `app/research/components/useProviderList.ts` (`trainCatalog`). The board search (`app/board/[boardId]/components/BoardSearch.tsx`) gets the tab too, since it renders the same form.
- **Translations**: `search.tabs.trains` and new `search.trains.*` keys in `messages/en.json` and `messages/de.json`.
- **Tests**: `lib/train-links/*.test.ts` (run by the existing `test:unit` script) and `cypress/e2e/train-search.cy.ts`. `cypress/e2e/flight-search.cy.ts` and `search.cy.ts` should pass unchanged.
- **Dependencies**: none new. Slugs for route pages reuse `lib/places/normalise.ts` for accents.
- **Database**: none. Nothing new is saved apart from the `localStorage` provider list.
- **External systems**: it relies on each provider's public URL format. These are not versioned APIs and can change without warning. This sandbox cannot reach the rail sites, so each format has to be checked by hand in a browser (see design.md).

## Out of Scope

- Station lookup or station IDs. Providers that need internal station IDs for a fully prefilled results page (Trainline and Omio results, SNCF Connect, Trenitalia, Rail Europe) get their route page instead, or are left out.
- Departure times, railcards and discount cards, seat reservations, and bikes.
- Buses and ferries (Omio and Rome2Rio show them anyway, but the tab is about trains).
- Saving searches, or changes to how saved train links are stored or shown.
