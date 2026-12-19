# Proposal

## Why

A saved link remembers what the search form looked like when it was saved: its destination, dates and, for a flight, the places, airports and trip type. To search again for something like a saved link (for example, to check other providers for the same stay dates, or to look at a flight again), the user has to type those details back into the form by hand. A button on the link can put them back in one click.

## What Changes

- Each saved link row gets a **Use in search** button (an icon button next to Edit and Remove). It shows only when the link holds at least one detail the form can take: a destination, a date, or flight places or airports.
- Selecting it fills the search form from the link:
  - **Destination**: the link's destination (on a board, the place the link is filed under when the link has none of its own).
  - **Dates**: the link's check-in and check-out go into the date options. If an option already has those dates, it becomes active. Otherwise the dates fill the active option when it is empty, or are added as a new active option. When all 4 options are in use, they replace the active option's dates.
  - **Flights**: From and To places, their airport codes (kept as the user's own choice so they are not auto-replaced), and trip type: return when the flight has a return leg, one way when it does not.
  - **Tab**: the form switches to Stays for a stay, Flights for a flight and Trains for a train. Activities and plain links leave the tab as it is.
- Fields the link does not hold (travellers, rooms, price range, cabin, direct only, rail class) keep their current values.
- After filling, the form scrolls into view (on narrow screens it sits below the saved list), and a short status message says the search was filled from the link.
- Works on the `/app/research` page and on a board's search, which share the saved list and the form.
- English and German strings.

## Capabilities

### New Capabilities
- `saved-link-search-prefill`: Filling the travel search form from the details kept on a saved link.

### Modified Capabilities
<!-- None. -->

## Impact

- `app/app/research/components/SearchDatesContext.tsx`: an `applyDates` action on the dates context (pick, fill, add or replace an option), and a prefill request on the places context that the form listens for.
- `app/app/research/components/TravelSearchForm.tsx`: apply a prefill request (`setValue` on the fields, mark codes as manual, switch tab), scroll into view and announce it.
- `app/app/research/components/SavedStaysPanel.tsx`: the button on `StayRow`, and a pure helper that turns a saved link into a prefill (in `lib/saved-items/`, with unit tests).
- `messages/en.json`, `messages/de.json`: button label and status message.
- Tests: unit tests for the helper (`bun test lib`) and Cypress tests in `cypress/e2e/search.cy.ts` and `flight-search.cy.ts`.
- No new dependencies, no stored data changes.
