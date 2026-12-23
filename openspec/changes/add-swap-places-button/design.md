# Design

## Context

From (`origin`) and To (`destination`) live in `react-hook-form` state inside `TravelSearchForm`. Alongside them the form keeps:

- `picked`: the `PlaceRef` each field was chosen from (coordinates), keyed by `PlaceName`.
- on flights, `originCode` / `destinationCode` form values and `codeStates`, whose `CodeState` (`auto`, `home`, `place`, `manual`, with `forPlace`) decides whether `useAirportAutofill` may replace a code.

The flights tab renders each place with `placeWithCode`; the trains tab renders the two `placeInput`s in plain blocks. The board search reuses the same form and listens to `onPlaceTextChange`.

## Goals / Non-Goals

**Goals:** one click swaps everything tied to From and To and nothing else; autofill sees the swap as consistent and does not refill the codes.

**Non-Goals:** swapping dates or other fields; a swap button on the stays tab (it has only a destination); changing the saved links.

## Decisions

### One handler swaps the place, its pick and its code together
`swapPlaces()` reads current values with `getValues`, then:

1. `setValue("origin", destination)` and `setValue("destination", origin)` with `shouldDirty`.
2. `setPicked({ origin: picked.destination, destination: picked.origin })`.
3. `setValue` the two codes swapped, and `setCodeStates({ originCode: states.destinationCode, destinationCode: states.originCode })`. Each `CodeState.forPlace` already names the place it was set for, and that place moves with it, so autofill's "is this code still for this place?" check keeps passing and does not overwrite the code.
4. `onPlaceTextChange?.("origin", …)` and `onPlaceTextChange?.("destination", …)`.
5. `trigger` the fields among `origin`, `destination`, `originCode`, `destinationCode` that currently have an error, and those that received a non-empty value from a field with an error. A stale error clears, an invalid value (such as code "XY") keeps its error on its new side, and a field left empty is not flagged.

The codes are swapped on the trains tab too; they are harmless there and keep the flights tab right if the user switches back.

Considered: swapping only the text and letting autofill find codes again. Rejected because it would drop codes the user picked by hand.

### Placement
A shared `swapButton` JSX element in the form renders a `Button` (`variant="outline"`, `size="icon-sm"`, round) with the `ArrowDownUp` icon from `lucide-react`. It sits in a centred row between the From and To blocks, pulled up with negative margins so it lies in the gap and does not add much height. It has `aria-label` and `title` from `search.swapPlaces`, and `data-cy="search-swap-places"`. It is disabled while both place fields are empty.

## Risks / Trade-offs

- The flights tab fills From with the home airport once per form, when the setting first loads. A swap that leaves From empty does not bring it back. Only if the setting loads after a swap while From is empty would it fill From then, the same as on a fresh form.
