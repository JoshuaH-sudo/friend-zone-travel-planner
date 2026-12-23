# Proposal

## Why

On a board, the From, To and destination place fields already offer to add typed text as a new board place, but only as the last row of the dropdown ("Add “Madrid” to places"). The row is easy to miss, and it sits below the city suggestions. A button at the end of the input makes the action visible as soon as the typed place is not on the board yet (CRT-21).

## What Changes

- Place fields that can add a board place (`PlaceCombobox` with `onCreate`) show a **+** icon button at the end of the input while the field has focus and its text is not empty and not already a board place. A board place matches the way the add handlers match it, so "Lisbon, Portugal" counts as Lisbon. The dropdown's add row stays.
- Selecting the button adds the place exactly as the add row does: the place is added to the board and the field keeps the typed text. A picked city keeps its coordinates when its label is what was added.
- The button is for pointer use and stays out of the tab order. Keyboard users add from the list's add row, as before.
- Saved link forms on a full board (12 places) no longer offer to add a place.
- The button has a tooltip explaining what it does ("Add “{name}” to this board's places"), and the same text as its accessible name.
- Fields that cannot add a place (no `onCreate`, e.g. the `/app/research` page outside a board) do not show the button.
- English and German strings.

## Capabilities

### New Capabilities
- `place-inline-add`: An add button inside a place field for typed places that are not on the board.

### Modified Capabilities
<!-- None. -->

## Impact

- `components/places/PlaceCombobox.tsx`: compute the "can add" condition once and reuse it for the dropdown row and the new button; render the button with the existing `components/ui/tooltip.tsx`.
- `components/research/SavedItemForm.tsx`, `app/app/board/[boardId]/components/BoardSearch.tsx`: pass no `onCreate` when the board is full.
- `messages/en.json`, `messages/de.json`: `places.addButtonTooltip`.
- Tests: Cypress in `cypress/e2e/board-search.cy.ts`.
- No new dependencies, no stored data changes, no migrations.
