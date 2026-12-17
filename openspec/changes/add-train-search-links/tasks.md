# Tasks

Unit tests run with `bun test lib` (`npm run test:unit`), UI tests with `npm run cy:run:e2e -- --spec <file>`, and types with `npx tsc --noEmit`. Every new string goes into both `messages/en.json` and `messages/de.json`.

## 1. Link builders

- [ ] 1.1 Add `lib/train-links/search.ts` (`TrainSearch`, `TrainSearchInput`, `RailClass`, `RAIL_CLASSES`, `toTrainSearch()`, design §3). Verify with `bun test lib/train-links/search.test.ts`.
- [ ] 1.2 Add the five providers in `lib/train-links/providers/` (design §4) and `lib/train-links/index.ts` (`trainProviders`, `buildTrainLinks`). Verify with `bun test lib/train-links` (exact URLs, slugs with accents and spaces, missing place) and `npx tsc --noEmit`.

## 2. Translations

- [ ] 2.1 Add `search.tabs.trains` and `search.trains.*` (labels, placeholders, class names, the "needs both places" hint, the note on which providers take dates) to both message files. Verify that both files parse and have the same keys (`node -e` key diff).

## 3. Trains tab

- [ ] 3.1 Add `trainCatalog` to `app/research/components/useProviderList.ts`. Extend `SearchKind` and `useSearchKind` with `"trains"`, add `railClass` to `TravelSearchValues` and the schema, and add the Trains tab to `TravelSearchForm` (From, To, trip type, dates, travellers, class; links or the hint; design §1–2, §5). Verify with `npx tsc --noEmit`, and on `/research` and a board page in `npm run dev`.

## 4. Cypress

- [ ] 4.1 Add `cypress/e2e/train-search.cy.ts` (design §6). Verify that it passes, and that `flight-search.cy.ts`, `search.cy.ts` and `board-search.cy.ts` still pass.

## 5. Checks

- [ ] 5.1 Run `npm run lint`, `npx tsc --noEmit`, `npm run test:unit` and `npm run build`. Verify that all pass.

## 6. Manual check

- [ ] 6.1 Open each provider's link for Berlin → München and London → Paris in a browser (this sandbox can't reach the rail sites). Verify that each opens on the right route, and that bahn.de shows the date and class; drop any parameter that a provider ignores, and note the result in design §4.

## Workflow follow-up

- Archive the change after review to create `openspec/specs/train-search-links/spec.md`.
