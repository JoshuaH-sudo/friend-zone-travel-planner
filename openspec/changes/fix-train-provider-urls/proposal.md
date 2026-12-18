# Proposal

## Why

CRT-14: the train provider links drop details the sites can take. Deutsche Bahn ignores the return date and direct trains, while Omio, Rome2Rio and Google Maps get no dates at all. The form has no "direct services" option. Users also can't tell which of their inputs each site actually uses.

## What Changes

- **Provider URLs** carry every detail each site accepts:
  - Deutsche Bahn: English site (`int.bahn.de/en`), return date (`rd`, `rza=D`), direct trains only (`d=true`).
  - Omio: `departure_date` / `return_date` (`DD/MM/YYYY`) on the route page.
  - Rome2Rio: `route=Train`, `departureDate`, `returnDate`.
  - Google Maps: `/maps/dir/<From>/<To>/data=…!8j<ts>!3e3`, which is transit with a departure time.
  - Trainline: unchanged route page, because its results page needs station URNs the browser can't look up.
- Route slugs fold letters that have no accent to strip (`Wrocław` → `wroclaw`).
- A **Direct trains only** checkbox on the trains form, kept apart from the flights' direct-only option (`trainDirectOnly`).
- Each train provider declares the form **fields** its link carries.
- **Hover highlighting:** hovering a provider's link, or focusing it with the keyboard, outlines the form fields that provider uses and greys out the ones it ignores. Greyed-out fields stay usable. Leaving the link restores the form. A one-line note above the links explains this. There are no per-provider info buttons or popovers.

## Capabilities

### Modified Capabilities

- `train-search-links`: provider URL parameters, direct trains option, field highlighting on hover.

## Out of scope

- Trainline results-page links (needs a server-side URN lookup).
- Field highlighting for the stays and flights providers.
- Touch devices: there is no hover, so no highlighting there. The note still explains that sites differ.

## Impact

- `lib/train-links/*`, `app/app/research/components/{TravelSearchForm,ProviderLinks}.tsx`, `app/app/research/components/fieldHint.ts`, `messages/{en,de}.json`, `cypress/e2e/train-search.cy.ts`.
