# Design

## Context

The saved links panel and the search form are siblings under `SearchDatesProvider`. Dates already live in that shared context (date options), so the panel can change them directly. Places live in `react-hook-form` state inside `TravelSearchForm`; the panel only sees them through `SearchPlacesContext`, which flows one way (form → panel) for new saved links. Airport codes have a `CodeState` (`auto`, `home`, `manual`) that decides whether autofill may replace them.

## Goals / Non-Goals

**Goals:** one click puts a saved link's destination, dates and flight details back into the form; nothing else in the form changes; the existing date options are respected.

**Non-Goals:** reading anything from the link's URL itself (no parsing provider query strings); saving the whole form on a link (travellers, price range, etc. are not stored today and stay out of scope); changing how links are saved.

## Decisions

### A pure "prefill" built from the link
`prefillFromLink(stay, fallbackDestination?)` in `lib/saved-items/prefill.ts` returns:

```ts
type SearchPrefill = {
  kind?: "stays" | "flights" | "trains";
  destination?: string;
  origin?: string;
  originCode?: string;
  destinationCode?: string;
  tripType?: "return" | "oneWay";
  dates?: { checkIn: string; checkOut: string }; // "" for a missing side
};
```

Undefined fields mean "leave as is". For a flight, places and codes come from the outbound leg (`fromPlace`/`from`, `toPlace`/`to`), the destination falls back to `toPlace`, and dates are the outbound and return departure days (the link's `checkIn`/`checkOut` already hold these). `isEmptyPrefill` tells the row whether to show the button. Being pure, it is covered by `bun test lib`.

*Alternative:* have the row call into the form directly via a ref. Rejected: the two are siblings in two different pages, and a context already joins them.

### Places go through a request on `SearchPlacesContext`
Add `prefill: { id: number; values: SearchPrefill } | null` and `requestPrefill(values)` to the places context. `TravelSearchForm` watches `prefill.id` in an effect and applies it once: `setValue(..., { shouldValidate: true })` for each set field, `setCodeStates` to `manual` for codes given (so the airport autofill does not replace them), `setKind` for the tab, then scrolls its root into view and sets a polite live-region message. The counter makes the same link usable twice in a row.

*Alternative:* lift the whole form state into context. Rejected as far larger than the feature needs.

### Dates go straight to the dates context
Add `applyDates({ checkIn, checkOut })` to `SearchDatesContext`, in one `setState`:
1. an option with the same range exists → make it active;
2. else the active option has no dates → fill it;
3. else fewer than `MAX_DATE_OPTIONS` → add an option with the dates and make it active;
4. else → replace the active option's dates.

This keeps a user's comparison options rather than overwriting one of them, which would be the surprising outcome. A one-way flight sets only the check-in side.

### Button placement
An icon button (`lucide` `SearchCheck` or `TextCursorInput`) beside Edit and Remove, `aria-label` "Use in search", `data-cy="saved-stay-use-in-search"`, hidden while editing. Icon-only keeps the row compact, matching its neighbours.

## Risks / Trade-offs

- [The board page passes `initialValues` for the destination] → a prefill overrides it for this visit only, the same as typing; nothing on the board changes.
- [Replacing the active option at 4 options loses those dates] → only when the user already has 4 options and none match; the chip shows the change straight away.
- [The places context now carries a request both ways] → kept separate from `places` so the form's own updates do not loop back.
