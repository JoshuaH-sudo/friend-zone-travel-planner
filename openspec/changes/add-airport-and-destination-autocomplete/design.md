# Design

## Context

- `/research` has one shared react-hook-form for the Stays and Flights tabs (`app/research/components/TravelSearchForm.tsx`). The flight fields are `origin`, `originCode`, `destination` (shared with stays) and `destinationCode`. `placeWithCode()` puts a 3-letter `Input` beside each place field. The form takes a `renderDestination` prop, which boards use to swap in `DestinationCombobox`.
- `lib/flight-links/search.ts` reads the codes with `airportCode(place, code)`. It uses the code field, then a bare code typed as the place ("lis"), then a code in brackets ("Lisbon (LIS)"). In `lib/flight-links/index.ts`, Skyscanner, Kayak and Momondo have `needsCodes: true` and show "needs codes" until both codes are known.
- `app/board/[boardId]/components/DestinationCombobox.tsx` is a hand-made ARIA combobox (listbox, `aria-activedescendant`, arrow, Enter and Escape keys) over the board's place names, with an "add to board" option. `components/ui/combobox.tsx` wraps base-ui's `Combobox`.
- Board places (`BoardPlace = { id, name }` in `lib/rxdb-schema.ts`) and trip stops (`StopDocument`) have names only, no coordinates. `MapTab.tsx` geocodes stop names with Nominatim and caches the results in localStorage (`fzt-geocode-cache-v1`).
- The app is local-first: no account, no back end for user data. Translations are in `messages/en.json` and `messages/de.json`. The only automated tests are Cypress specs in `cypress/e2e/`. Bun is used for installs.

## Goals / Non-Goals

**Goals:**
- Fill in airport codes for the common case without the user knowing them, so all five flight providers have links.
- Suggest places as the user types, with their own places first, working offline once the data is cached.
- Keep matching pure and separate from React, so it can be tested exactly.
- Keep the first load unchanged: data is fetched only when a feature needs it.

**Non-Goals:**
- Online geocoding, street addresses, or points of interest.
- Changing the database schema.
- Choosing the best airport on price or routes. "Nearest large or medium airport" is the rule.

## Decisions

### 1. Build script and sources

`scripts/build-places.ts` is a single Bun script (`bun scripts/build-places.ts`). Bun runs TypeScript directly and has `fetch` and gzip/zip support, so no dependency is needed. It:

1. Downloads into `.cache/places/` (gitignored), skipping files already there, and uses `--refresh` to download them again:
   - `https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv`, the GitHub mirror of ourairports.com, which is reachable from more networks. The script records the mirror's commit SHA in `NOTICE.md` (from the GitHub API, or `git ls-remote` when the API is rate-limited).
   - `https://download.geonames.org/export/dump/cities15000.zip` (the smallest GeoNames extract that includes towns of 25,000), `admin1CodesASCII.txt` and `alternateNamesV2.zip`. The last one is large (about 180 MB compressed). It is read line by line and only kept for rows whose `geonameid` is in the city set and whose `isolanguage` is `en` or `de`, skipping historic, colloquial and short names.
2. Filters and writes the files in §2, then checks the city-code list (§3) against the airports and prints each file's row count and its raw and gzipped size.

**The output is committed** to `public/data/places/`. The build and CI never contact GeoNames or OurAirports, which may be blocked, rate-limited or changed. A maintainer refreshes the data a few times a year and reviews the diff. Each file name carries a format version (`.v1`), so a format change can't be served from an old cache.

*Alternatives:* generating the files during `next build`. This makes every build depend on two outside hosts and on a 180 MB download. Another option was an npm package with airport data (such as `airport-codes`), but they are unmaintained, larger, or carry their own licence terms.

### 2. JSON formats and sizes

All files are arrays of rows (arrays, not objects), so key names aren't repeated about 30,000 times. Coordinates are rounded to 2 decimals (about 1 km), which is plenty for finding the nearest airport.

**`airports.v1.json`**: `{ "source": {...}, "rows": [[iata, name, municipality, isoCountry, size, lat, lng], ...] }`
- Keeps only rows with `type` of `large_airport` or `medium_airport`, a non-empty 3-letter `iata_code`, and `scheduled_service = yes`. `size` is `1` (large) or `2` (medium).
- Example: `["LIS","Lisbon Humberto Delgado Airport","Lisbon","PT",1,38.78,-9.14]`.
- Measured (December 2026): 3,244 rows, 221 KB raw, 84 KB gzipped.

**`cities-core.v1.json`** (population ≥ 100,000) and **`cities-rest.v1.json`** (25,000–99,999): `{ "source": {...}, "rows": [[name, ascii, cc, admin1, population, lat, lng, alt], ...] }`
- `ascii` is `0` when it is the same as `name`. `population` is rounded to 2 significant figures, since it only orders results. There's no GeoNames id: nothing needs one, and it cost about 16% of the size. `alt` is a list of distinct English and German names, without the main name or the ASCII name (Lisbon: `["Lissabon"]`). It is left out when empty.
- Example: `["Lisbon",0,"PT","14",520000,38.73,-9.15,["Lissabon"]]`. At most 4 alternate names are kept per city, preferred names first.
- Measured (December 2026): core is 6,328 rows, 310 KB raw, 119 KB gzipped. Rest is 16,592 rows, 783 KB raw, 304 KB gzipped. Together they are about 420 KB gzipped.
- **Trimming:** the first build, with 15,000 as the cut-off, 4-decimal coordinates, exact populations and ids, came to 950 KB gzipped (28,000 rows in `rest`). Dropping the id, rounding, and raising the cut-off to 25,000 gave the sizes above. Big cities still arrive in one small request, and smaller towns follow. The `--min-population` flag sets the cut-off, and the script warns when the city total goes over 550 KB gzipped.

**`admin1.v1.json`**: `{ "PT.14": "Lisbon", "US.NY": "New York", ... }`, about 3,900 entries and about 40 KB gzipped. Loaded with the core cities. It's used only to tell same-named places apart ("Portland, Oregon" vs "Portland, Maine").

**Country names** are not bundled. `new Intl.DisplayNames([locale], { type: "region" })` gives "Portugal" / "Portugal", "Germany" / "Deutschland". A reverse map from English and German names to ISO codes is built from the same API at load.

*Alternatives:* splitting cities by first letter. Rejected because alternate and word-prefix matches ("Mailand" → Milan, "York" → New York) start with other letters, so most queries would need several files. Bundling one file of 32,000 cities on the first keystroke was also rejected: it's about 480 KB before the first suggestion appears.

### 3. City codes

`lib/places/city-codes.ts` is a hand-kept list:

```ts
export const CITY_CODES: Record<string, { name: string; cc: string; airports: string[] }> = {
  LON: { name: "London", cc: "GB", airports: ["LHR", "LGW", "STN", "LTN", "LCY", "SEN"] },
  NYC: { name: "New York", cc: "US", airports: ["JFK", "LGA", "EWR"] },
  PAR: { name: "Paris", cc: "FR", airports: ["CDG", "ORY", "BVA"] },
  // TYO, MIL, ROM, WAS, CHI, STO, OSA, SEL, BJS, SAO, BUE, MOW,
  // YTO, RIO, JKT, REK, SPK
};
```

Each code also has `names` (English, German and local spellings, such as "Mailand" or "Peking"). Codes that are also an airport's own code (IST, BKK, SHA, OSL, HOU) and cities left with one scheduled airport (BER, YMQ) aren't listed, because they can't mean "all airports". Each code has its member airports and the country, which tells London, GB apart from London, Ontario. The build script warns when a member airport is missing from `airports.v1.json`. A city code is preferred whenever a place matches two or more of its airports. It is shown as "London – all airports (LON)".

*Alternative:* working out groups from airports' `municipality`. Rejected because the municipality field is unreliable (Gatwick is "Crawley" in some exports, Newark is "Newark"), and providers accept only the official IATA metropolitan codes.

### 4. Matching rules (`lib/places/match.ts`, pure)

**Normalise** (`normalise.ts`): NFD, remove combining marks, lower case, `ß` → `ss`, turn punctuation other than commas into spaces, and collapse whitespace. The input is then split at the last comma. If the part after it is a country name (English or German) or an ISO code, it becomes a country filter and the part before it is the query. Otherwise the whole input is the query.

**City search** `searchCities(query, data, { country?, limit = 8 })`. Each city is matched on its name, ASCII name and alternate names, all normalised. The first rule that matches gives the tier:
1. exact name
2. the name starts with the query
3. a word in the name starts with the query (only for queries of 3 or more characters)
4. one edit away, a typo (only for queries of 5 or more characters, and only names of a similar length)

The results are ordered by tier, then by population, highest first. The country filter removes cities in other countries. Tier 4 results are only ever suggestions.

**Your own places** are matched with the same normalisation (tiers 1 to 3, ordered by tier and then by how recent they are) and always listed first, before cities, so a board place "Lisbon" comes before the city Lisbon. If a city has the same name and country as one of your places, the duplicate city entry is hidden.

**Airport resolution** `resolveAirport(input, airports, cityCodes)` returns either `{ kind: "confident", code, label, reason }` or `{ kind: "suggestions", options }`. It works in this order:
1. **A code already typed as the place or in brackets**: the same rule `airportCode()` uses. Confident.
2. **Picked city with coordinates**: find large airports within 100 km and medium airports within 60 km, sorted by distance. If two or more belong to one city code, use the city code (confident). If there is exactly one, or the nearest is a large airport more than twice as close as the next, use it (confident). If there are several otherwise, give suggestions. If there are none, give suggestions from the nearest three within 250 km.
3. **Free text**: match the normalised query against city-code names, airport `municipality`, and airport names, using tiers 1 to 3 only, plus the country filter. If a city code matches by name, or two or more matching airports share a city code, use the city code (confident). If exactly one airport matches, it's confident. With several, give suggestions. With none, and the city data loaded, treat a city with exactly that name (tier 1, biggest first) as if it was picked (rule 2). A matching municipality wins over a matching airport name, so "Porto" is OPO and not "Salgado Filho Porto Alegre". Otherwise there's nothing.

**Worked examples**

| Input | Result | Why |
|---|---|---|
| "Par" (typing) | Suggestions: Paris (FR), then Paraná (AR), Parma… | All tier 2; Paris has the highest population. |
| "Lissabon" | Lisbon, Portugal | Tier 1 on the German alternate name. |
| "Lisbon, Portugal" | Lisbon (PT) → LIS | "Portugal" is a country filter; tier 1; one airport in municipality Lisbon. |
| "London" | LON (auto) | The city-code name matches, and LHR/LGW/LCY share LON. London, Ontario is ruled out by the GB country on the city code unless the text says "Canada". |
| "New York" | NYC (auto) | The city-code name matches. |
| "Porto" | OPO (auto) | One airport in municipality Porto. |
| "Sintra" (picked from the city list) | LIS (auto) | No airport in Sintra; LIS is a large airport about 25 km away, and the next large airport (FAO) is about 230 km away. |
| "Sintra" (typed, not picked) | LIS (auto) once cities are loaded | No airport match, so it falls back to the best tier 1 city (rule 3). |
| "Lisbn" | Suggestion "Lisbon, Portugal", code left empty | Only a tier 4 typo match: never automatic. |
| "Grandma's cabin" | No suggestions, no code | Free text is kept. Google Flights and Expedia use the text, and the other providers still show "needs codes". |
| "Frankfurt" | Suggestions FRA, HHN | Both municipalities start with "Frankfurt" (FRA's is "Frankfurt am Main"), so it's a prefix match on two airports with no shared city code. The code stays empty until the user chooses. |

### 5. Auto vs manual codes

Two fields that aren't validated are added to `TravelSearchValues`: `originCodeSource` and `destinationCodeSource`, set to `"auto" | "manual"`, defaulting to `"auto"`.

- Typing in the code field or choosing an option in the code picker sets `"manual"`.
- When the place text or the picked place changes, the resolver runs (debounced by about 200 ms). If the source is `"auto"`, the code is set to the confident result, or cleared when there isn't one. If the source is `"manual"`, the code is left alone. Suggestions are still offered in the picker.
- Clearing the code field sets the source back to `"auto"`, so the next place change can fill it again.
- An auto code shows a small "Auto" badge (`data-cy="search-<field>-auto"`) and the airport or city-code name below the field ("Humberto Delgado Airport, Lisbon"), so the user can see what was chosen.
- `initialValues` from a board start as `"auto"`.

*Alternative:* filling the code only when the user presses a button. Rejected because the point is that Skyscanner, Kayak and Momondo work without extra steps, and the badge makes the automatic choice visible and easy to replace.

### 6. Where coordinates live

`originPlace` and `destinationPlace` are added to the form values. Each is `undefined` or `{ label: string; name: string; cc: string; lat: number; lng: number }`.
- They are set when the user picks a city, or one of their own places that has coordinates.
- They are cleared as soon as the field text no longer equals `label`. If the user edits "Lisbon, Portugal" into something else, the coordinates no longer describe it.
- The shared stays destination uses the same `destinationPlace`, so picking "Lisbon, Portugal" on Stays also gives the Flights tab its coordinates. Stays links keep sending the display name as text, and "Lisbon, Portugal" already works on every stays provider.
- Recent places are stored in localStorage `fzt-recent-places`: up to 8 entries of `{ label, name, cc, lat, lng }`, newest first. An entry is added when the user picks a city. They aren't part of the data export, like the other search-page preferences.
- **Board places don't get coordinates in this change.** It would mean bumping `boardSchema` from version 0 to 1 with a migration strategy, and changing how boards are exported. A board place's name is looked up in the city list when it's used instead (tier 1, best population), which covers almost every board place. This can be revisited if wrong guesses show up.
- **Trip stops** have no coordinates either. If `fzt-geocode-cache-v1` (from `MapTab`) has an entry for a stop's name, it's used. Otherwise the stop is looked up by name like a board place.

### 7. Lazy loading (`lib/places/load.ts`)

- `loadAirports()`, `loadCoreCities()` and `loadAllCities()` each `fetch()` one file from `/data/places/…` once, keep the parsed result in a module-level promise, and build their normalised search index once. Later calls reuse it.
- The Flights tab calls `loadAirports()` when it becomes active (or on mount when it's the remembered tab).
- A place field calls `loadCoreCities()` on focus. After the core list arrives, `loadAllCities()` runs in `requestIdleCallback` (or `setTimeout` as a fallback). Until then, suggestions come from the user's own places and the core list. Results update when more data arrives.
- If a load fails (offline on first use), the fields work as plain text and show no error, and the code picker lists only what has loaded. Loading is tried again the next time the field gets focus.
- The files come from `public/`, so they're served as static assets with normal HTTP caching. They aren't in the JavaScript bundle.

*Alternative:* `import("…json")`. This was rejected because large JSON in a JS chunk is slower to parse than `Response.json()`, and it would put the data into the bundle graph and build output.

### 8. UI

- **`components/places/PlaceCombobox.tsx`** is generalised from `DestinationCombobox`. It keeps the same keyboard and ARIA behaviour, which the board Cypress tests already cover. It takes `field` (`DestinationFieldProps`, plus `place` and `onPlaceChange`), `ownPlaces` (grouped as "On this board", "Trip stops" and "Recent"), and an optional `onCreate`. Below them it shows a "Cities" group from the matcher. Each city row shows "Lisbon" with "Lisbon, Portugal" muted beneath it, adding the admin1 name only when two results share a name and country. The list ends with the attribution footer (§9). `data-cy` stays `search-destination-input` / `destination-option` / `destination-create`, and the new attributes are `place-option-city` and `place-attribution`.
- `/research` uses it for the stays destination (no `onCreate`) and the flight From field (`search-origin-input`). `BoardSearch` uses it with board places and `onCreate`. `DestinationCombobox.tsx` becomes a thin wrapper and is then removed.
- **`components/places/AirportCodeCombobox.tsx`** replaces the 3-letter `Input` in `placeWithCode()`. It's built on `components/ui/combobox.tsx` (base-ui) if that supports free typing of a value that isn't in the list. If not, it's a second instance of the `PlaceCombobox` pattern. Options are the resolver's suggestions, with city codes first ("London – all airports (LON)", then "London Heathrow (LHR)", "London Gatwick (LGW)", …). Typing a code still works and is checked against `AIRPORT_CODE_REGEX` as it is today. The existing `data-cy="search-originCode-input"` stays on the input.
- The `codeHint` text changes to say codes are filled automatically when possible.

### 9. Attribution

- GeoNames (CC BY 4.0) requires credit. The suggestion list shows a one-line footer "City data: GeoNames (CC BY 4.0)" that links to geonames.org, translated. The support page gets a "Data sources" section crediting GeoNames (with a licence link) and OurAirports ("public domain, thanks to OurAirports").
- `public/data/places/NOTICE.md` records both sources, their licences, the download date and the OurAirports commit, and notes that the data was filtered.
- No logos or other branding.

### 10. Tests

There's no unit test runner today. This change adds **`bun test`**, which is built into Bun, the project's package manager, so no dependency is needed. It runs `lib/places/*.test.ts`, which use small fixture rows (about 40 airports and about 60 cities, including every place in §4) instead of the full files. A `test:unit` script runs `bun test lib`. The worked examples in §4 become table-driven tests. These rules are hard to check exhaustively through Cypress.

Cypress covers the UI with `cy.intercept("/data/places/*")` fixtures, so the tests don't depend on data refreshes.

*Alternative:* Vitest. Rejected because it's a new dev dependency and needs config, while `bun test` needs neither. Covering the matcher in Cypress only was also rejected: it's slow, and each example needs a full page.

## Risks / Trade-offs

- [A city code or airport becomes out of date] → The data is refreshed by a script and the diff is reviewed, and the city-code list is checked against the airports on every build. A wrong auto code is shown with its airport name and can be replaced in one step.
- [A "nearest airport" choice is reasonable but not what the user wanted (for example, Faro vs Lisbon for the Algarve)] → Only a confident result is filled. Otherwise the user chooses, and the choice sticks as manual.
- [About 500 KB of city data on a slow connection] → The two tiers keep the first results to about 80 KB, and the rest loads when the browser is idle. There's a population cut-off option if the measured size is too large.
- [The repository grows by about 1.4 MB] → It's only rewritten on a data refresh.
- [GeoNames attribution is missed] → It's in the dropdown footer, on the support page and in `NOTICE.md`, and a Cypress test checks the footer.
- [Same-named cities (Portland, Valencia, San José)] → They are ranked by population, the admin1 and country are shown, and a ", Country" suffix filters them.

## Migration Plan

There are no data migrations. New form fields have defaults, and localStorage keys are new. To roll back, revert the UI to the plain inputs. The data files and `lib/places/` can stay unused.
