# Proposal

## Why

People planning a trip with friends often have more than one possible set of dates ("the 10th to the 14th, or the week after?"). Today the search page holds one date range, so comparing means retyping dates, reopening every provider, and remembering which saved link was for which dates. Saved stays already store their own dates, so the page can group them by date range and show which dates come out cheaper.

## What Changes

- The accommodation search form can hold up to 4 **date options** (named candidate date ranges), shown as chips under the dates field. One option is active at a time, and the dates field edits it. Options are kept on the device.
- With two or more options, the provider links show one link per provider per option: a grid on wide screens (providers as rows, options as columns), and tabs (one per option) on narrow screens. With one option or none, the links look as they do today.
- A new saved link starts with the **active** option's dates, the same rule as today's "dates from the search form" for a single range.
- The saved stays panel gets a **Group by: Platform | Dates** toggle. Grouping by dates gives each distinct date range among the saved stays its own group, earliest first, plus a "No dates" group.
- With two or more options, a **comparison summary** shows one card per option: number of saved stays, cheapest price per night, and cheapest total, converted to the currency set in Settings. The cheapest option for each measure is marked. Selecting a card makes that option active.

## Capabilities

### New Capabilities
- `stay-date-comparison`: Holding several candidate date ranges on the search page, building provider links for each, and comparing saved stays across them.

### Modified Capabilities
<!-- `booking-search-links` and `accommodation-link-previews` are still in the unarchived change `add-accommodation-search-links`, not in openspec/specs/, so they cannot take a delta here. The rules this change adds on top of them (active option feeds new saved links, per-option links) are written as requirements of `stay-date-comparison`. -->

## Impact

- `app/search/components/SearchDatesContext.tsx`: holds a list of date options and the active id instead of one range, and persists it in localStorage.
- `app/search/components/AccommodationSearchForm.tsx`: date-option chips. The dates field edits the active option.
- `app/search/components/ProviderLinks.tsx` and `useProviderList.ts`: build links per option, with grid and tabs layouts.
- `app/search/components/SavedStaysPanel.tsx` and `useSavedStays.ts`: group-by toggle, `groupByDates`, comparison cards.
- `messages/*` translation files: new strings.
- `cypress/e2e/search.cy.ts`: new end-to-end coverage.
- No new dependencies, no server calls, and the saved-stay storage format does not change.
