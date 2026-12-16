# Tasks

The project has no unit test runner today. This change adds `bun test` (built into Bun, no new dependency) for the pure matcher in `lib/places/` only (design §10). UI behaviour is checked with Cypress (`npm run cy:run:e2e -- --spec <file>`), and types with `npx tsc --noEmit`. The Bun-only files (`scripts/` and `*.test.ts`) are left out of `tsconfig.json`, because the project has no Bun type package and adding `@types/bun` would put Bun's globals into the app's types. `npm run lint` crashes on every file (an `eslint-plugin-react` incompatibility that predates this change), so it can't be used to verify tasks. Every new string goes into both `messages/en.json` and `messages/de.json`.

## 1. Data build

- [x] 1.1 Add `.cache/` to `.gitignore` and write `scripts/build-places.ts` (design §1–2): download into `.cache/places/` from the OurAirports GitHub mirror and GeoNames; filter the airports; build the core and rest city tiers with en/de alternate names and `admin1`; and write `public/data/places/*.v1.json` and `NOTICE.md`. Verify with `bun scripts/build-places.ts`: it prints the row counts and the raw and gzipped sizes, and the totals are within the design's budget (raise `--min-population` if the gzipped city total is over 550 KB; it was, so the default is now 25,000). Spot-check LIS, OPO, LHR, Sintra and "Lissabon" in the output with `grep`.
- [x] 1.2 Add `lib/places/city-codes.ts` (design §3) and make the build script warn about missing member airports. Verify that a build prints no warnings, or that each warning is fixed or accepted.
- [x] 1.3 Commit the generated files. Verify that `git diff --stat` shows only `public/data/places/` and the script, and that the repository grows by about 1.4 MB.

## 2. Matcher (pure)

- [x] 2.1 Add the `"test:unit": "bun test lib"` script and `lib/places/normalise.ts` (accents, case, `ß`, punctuation, and a trailing ", Country" through `Intl.DisplayNames` for en/de). Verify with `bun test lib/places/normalise.test.ts` ("São Paulo", "Lisbon, Portugal", "Lissabon, Portugal", "Köln", "Portland, Maine" with no country split) and `npx tsc --noEmit`.
- [x] 2.2 Add `lib/places/match.ts` `searchCities()` and the own-places matcher (tiers, population order, country filter, at most 8, own places first with duplicates hidden). Verify with `bun test lib/places/match.test.ts` using fixture rows: "Par" → Paris before Paraná, "Lissabon", "Sao Paulo", "Portland, United States", "Lisbn" is tier 4 only.
- [x] 2.3 Add `lib/places/airports.ts` `resolveAirport()` (design §4: codes, a picked city's distance rule, free text, city-code preference). Verify with `bun test lib/places/airports.test.ts` covering every row of the design's worked-examples table: London → LON, New York → NYC, Porto → OPO, Sintra picked and typed → LIS, "Lisbon, Portugal" → LIS, "Lisbn" → no code, "Grandma's cabin" → nothing, Frankfurt → suggestions FRA and HHN.
- [x] 2.4 Add `lib/places/load.ts` (one fetch per file, module-level promises, index built once, a retry after a failure) and `lib/places/recent.ts` (`fzt-recent-places`, max 8, every storage call in try/catch). Verify with `npx tsc --noEmit` and `bun test lib/places/recent.test.ts` (dedupe, order, cap, broken JSON in storage).
- [x] 2.5 Consolidate onto `lib/places`: carry over the hand-kept names (`airport-names.ts`), add the free-text rules of design §4.3, and add `searchAirports()` and `optionForCode()` for the code picker. Delete the earlier `lib/airports/` and `scripts/build-airports.ts`. Verify with `bun test lib/places/airports.data.test.ts`, which runs the earlier matcher's cases against the real bundled data.

## 3. Place autocomplete UI

- [ ] 3.1 Add the `places.*` translation keys (group headings, attribution line, "no matches", the add-to-board label moved from `boards.search`) to both message files. Verify that both files parse and have the same keys (`node -e` key diff).
- [ ] 3.2 Generalise `DestinationCombobox` into `components/places/PlaceCombobox.tsx` (design §8): own-place groups, a cities group from the matcher, display names, the attribution footer, and `onPlaceChange` for coordinates. Keep the existing `data-cy` names. Switch `BoardSearch` to it and delete `DestinationCombobox.tsx`. Verify with `npx tsc --noEmit` and that the existing board Cypress specs (`cypress/e2e/boards.cy.ts` and `cypress/e2e/board-search.cy.ts`) still pass.
- [ ] 3.3 Use `PlaceCombobox` for the `/research` stays destination and the flight From field. Add `originPlace`/`destinationPlace` to `TravelSearchValues` (cleared when the text changes), feed board places, trip stops (with `fzt-geocode-cache-v1` coordinates when present) and recent places, and record recent places. Verify with `npx tsc --noEmit` and the new `cypress/e2e/place-autocomplete.cy.ts` (data stubbed with `cy.intercept` fixtures in `cypress/fixtures/places/`): suggestions while typing, "Par" order, "Lissabon", the German display name, free text kept, the keyboard pick, a board place first with no duplicate city, recent places on an empty field, editing dropping coordinates (checked through the auto code), and the attribution footer.
- [ ] 3.4 Lazy loading: core cities on first focus, the rest when idle, and no city request on page load. Verify in `place-autocomplete.cy.ts` with `cy.intercept` aliases (no request before focus, one request per file) and a failing intercept that leaves the field working as free text.

## 4. Airport auto-select UI

- [x] 4.1 Load airports when the Flights tab is shown. Add `originCodeSource`/`destinationCodeSource` and the debounced resolver in `TravelSearchForm`: auto fills or clears, manual is never touched, and clearing returns to auto (design §5). Verify with `npx tsc --noEmit` and new tests in `cypress/e2e/flight-search.cy.ts`: London → LON with the "Auto" badge, Porto → OPO, the Sintra pick → LIS with the airport name, "Lisbn" and "Grandma's cabin" leave it empty, and the airport request is made only after switching to Flights.
- [x] 4.2 (Built as `app/research/components/AirportCodeCombobox.tsx`, a hand-rolled combobox, with `useAirportAutofill.ts`.) Add `components/places/AirportCodeCombobox.tsx` on `components/ui/combobox.tsx` (or the `PlaceCombobox` pattern if base-ui can't take free typing) and use it in `placeWithCode()`. Update the `codeHint` text and add the new `search.flights.*` strings in both languages. Verify with `flight-search.cy.ts`: LON options listed first for London, typing "lcy" works, a manual LGW survives a From change, and clearing makes it automatic again.
- [x] 4.4 Home airport in Settings (`app/settings/HomeAirportSetting.tsx`) and board places remembering an airport (`BoardPlace.airportCode`, RxDB migration). Verify with `flight-search.cy.ts` "starts from the home airport set in Settings" and `board-search.cy.ts` "remembers the airport chosen for each place".
- [ ] 4.3 Update the existing "builds prefilled flight links" test so codes come from auto-select (London → LON, Lisbon → LIS) as well as typing, and add the all-five-providers scenario. Verify that `flight-search.cy.ts` passes.

## 5. Attribution and integration

- [ ] 5.1 Add the "Data sources" section to the support page (GeoNames CC BY 4.0 with a link, OurAirports public domain), in both languages. Verify that the key sets match and add a Cypress check on `/support`.
- [ ] 5.2 Run `npx tsc --noEmit`, `npm run lint`, `bun test lib`, `npm run build`, and the full Cypress suite. Verify that all pass, and that the first load of `/research` makes no `/data/places/` requests in the Network panel.

## Workflow follow-up

- Archive the change after review to create `openspec/specs/destination-autocomplete/spec.md` and `openspec/specs/airport-autoselect/spec.md`.
- Deferred, as separate changes: board places storing coordinates (RxDB migration), and opt-in online search through Photon.
