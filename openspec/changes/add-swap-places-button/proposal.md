# Proposal

## Why

To search the other direction (for example, to check the way home), the user has to clear From and To and type both places again, and on flights pick both airports again. A button between the two fields can swap them in one click. (CRT-20)

## What Changes

- The Flights and Trains tabs of the search form get a small round icon button (two vertical arrows) centred between the From and To fields.
- Selecting it swaps From and To:
  - the place text,
  - the suggestion each place was picked from, so its coordinates stay with it,
  - on flights, the airport codes, with how each code was set (auto, home, saved for place or typed by the user) moving with it, so autofill does not replace a code the user chose.
- Errors that were already showing on From or To are checked again after the swap. Fields without errors do not start showing them.
- The page is told about both new place texts, as typing would, so a board's saved links follow the swap.
- The button has an accessible label ("Swap From and To") and a matching tooltip. It is disabled while both fields are empty.
- Works on `/app/research` and on a board's search, which share the form.
- English and German strings.

## Capabilities

### New Capabilities
- `swap-search-places`: Swapping From and To on the flight and train search forms.

### Modified Capabilities
<!-- None. -->

## Impact

- `app/app/research/components/TravelSearchForm.tsx`: a `swapPlaces` handler and a `SwapPlacesButton` element placed between From and To on the flight and train tabs.
- `messages/en.json`, `messages/de.json`: the button label.
- Tests: Cypress tests in `cypress/e2e/flight-search.cy.ts` and `cypress/e2e/train-search.cy.ts`.
- No new dependencies (the icon comes from `lucide-react`, already used), no stored data changes, no migrations.
