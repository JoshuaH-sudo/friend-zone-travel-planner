# Design

## Context

- `SearchDatesContext` holds one `{ checkIn?, checkOut? }`. The search form copies its valid dates into it so `SavedStaysPanel` can fill in a new link's dates.
- The form keeps `checkIn`/`checkOut` as react-hook-form fields and validates `checkOut > checkIn` with zod. `toAccommodationSearch()` drops dates unless both are valid.
- `buildAccommodationLinks(search)` is pure. `useProviderList(search)` adds the user's hidden and favourite providers (localStorage `fzt-search-providers`) and returns one list.
- Saved stays (localStorage `fzt-saved-stays`) already store `checkIn`/`checkOut`. `groupByPlatform()`, `priceBreakdown()`, `nightsOf()` and `convert()` already exist.
- `components/ui/tabs.tsx` exists. `useIsMobile()` exists but switches at 640px; the spec asks for a grid only from 1024px.

## Goals / Non-Goals

**Goals:**
- Make the context the single owner of date options, so the form, links and saved stays all read one source.
- Reuse the existing link builder, provider preferences and price helpers without changing them.
- Keep the one-option UI and its Cypress selectors unchanged.

**Non-Goals:**
- Storing a date option on a saved stay. Stays match options by their dates alone.
- Fetching prices from providers.
- Comparing by anything other than dates (for example guests or price range per option).

## Decisions

### 1. Date options live in `SearchDatesContext`, persisted under `fzt-search-dates`
The shape is `{ options: DateOption[]; activeId: string }`, with `DateOption = { id, checkIn, checkOut }` (empty string when not chosen, matching `DateRangeValue`). The context exposes `options`, `active`, `setActive`, `updateActive({from,to})`, `addOption`, `removeOption`, plus derived `validOptions`: options with valid dates that do not duplicate an earlier option. It loads and saves with the same `loaded` guard that `useSavedStays` and `useProviderList` use, so hydration is safe.

*Alternative:* keep the options in react-hook-form with `useFieldArray`. Rejected because the saved stays panel and the links both need the list outside the form, and that is the context's job already.

### 2. The dates field writes straight to the context, not to form fields
`checkIn`/`checkOut` are removed from the form's zod schema and default values. `DateRangePicker` gets `from`/`to` from the active option and calls `updateActive`. The date errors (check-out after check-in, duplicate option) are computed from the active option at render time and shown with the same `search-dates-error` selector. `toAccommodationSearch` is called with the active option's dates, so the single-list links behave exactly as before.

*Alternative:* sync both ways between form fields and the context with effects. Rejected: two sources of truth, and effect loops when switching options.

### 3. Per-option links reuse `useProviderList`
`useProviderList` gains a `buildFor(search)` that applies the same order and hidden/favourite preferences to any search. `ProviderLinks` takes `searches: { option, search }[]`. With fewer than two, it renders today's list unchanged. With two or more, it renders the grid or the tabs. The existing star and remove buttons stay on the provider name cell (grid) or in the pill (tabs), so the preferences still apply across all columns.

### 4. Grid or tabs chosen with a `useMediaQuery("(min-width: 1024px)")` hook
A small generic hook goes next to `useIsMobile` in `components/hooks/`. Only one layout is in the DOM, so Cypress selectors stay unique. Tailwind `hidden lg:block` on both layouts was rejected because it duplicates every link in the DOM.

Selecting a tab calls `setActive`, so tabs, chips and summary cards always agree on the active option.

### 5. Grouping and comparison as pure functions in `useSavedStays.ts`
- `groupByDates(stays)` returns one `{ key, checkIn?, checkOut?, stays }` per distinct `checkIn|checkOut`, sorted by check-in, with a "none" group for stays without dates last. It does not depend on the date options, so every range a stay was saved for gets its own group.
- `compareOptions(stays, validOptions, toDefault)` returns one entry per option: count, `minPerNight`, `minTotal` (computed with `priceBreakdown` against the **option's** nights, which equal the stay's because the dates match exactly), and `cheapestNight` / `cheapestTotal` flags with ties included. The flags are set only when two or more entries have prices. `toDefault` converts with `convert()` and exchange rates, so the function stays pure and testable.

The group-by choice is stored under `fzt-saved-stays-group`.

### 6. Chips and "Add dates" in the form
Chips are rendered under the dates field only when `options.length >= 2`. "Add dates" is a ghost button shown when the active option is valid and `options.length < 4`. Chips use `aria-pressed` for the active state. Remove is a separate icon button beside each chip, as the provider pills do it.

## Risks / Trade-offs

- [A 4-column grid in the 3/5-width search card is tight at 1024px] → Grid cells hold only a short "Open ↗" link. The column heading carries the range. Provider names sit in the first column.
- [Comparison cards match stays to options by exact dates, so editing an option's dates leaves stays saved for the old dates out of its card] → This is intended. A stay belongs to the dates it was booked for, and it still has its own group when grouping by dates.
- [Removing date fields from the zod schema changes how date errors are shown] → Keep the same `data-cy` selectors and messages, and keep the existing Cypress date tests passing unchanged.
- [A visitor who used the single-range version has no `fzt-search-dates` key] → The list starts with one empty option. Nothing to migrate, because the old dates were never stored.

## Migration Plan

No data migration. Ship behind no flag. Rollback means reverting the commit. The new localStorage keys are ignored by the old code.
