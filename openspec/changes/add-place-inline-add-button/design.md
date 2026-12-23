# Design

## Where

`PlaceCombobox` is the one place field used by the search destination, flight From/To and the saved link form. Every caller that can add a board place already passes `onCreate`, so adding the button there covers all of them with no caller changes.

## Condition

`canCreate = onCreate && query !== "" && no board place matches query (samePlace)`. `samePlace` is what the `onCreate` handlers use, so the button never shows for a place they would refuse ("Lisbon, Portugal" when Lisbon is on the board). The row and the button share the value. Callers pass no `onCreate` when the board is full, so a click always adds.

The button shows only while the input has focus. Otherwise a prefilled From (the board's home city) would always offer to add the home city as a trip place.

## Button

- Absolutely positioned at the right inside the input wrapper (`right-1.5`, vertically centred), a round `size-7` button with the `Plus` icon in the primary colour and a muted hover. The input gets `pr-10` while it shows so the text does not run under it.
- `type="button"`, so it never submits the surrounding form (the saved link editor is a form).
- `tabIndex={-1}`: if it were a Tab stop it would unmount on add while focused and drop focus to the body. Keyboard users have the list's add row, and focus leaving the input hides the button anyway.
- When the added text is the picked city's label, its coordinates are kept.
- `onMouseDown` prevents default so the input keeps focus and its blur does not close/reset first; the click then runs the same `choose({ kind: "create", name: query })` path as the add row.
- Wrapped in the existing Base UI tooltip (`TooltipRoot` / `TooltipTrigger` / `TooltipContent`, no provider needed); the trigger is the button. `aria-label` carries the same text. The tooltip keeps its `max-w-xs` and wraps long names (`break-words`).

## Alternatives

- Replacing the dropdown row with the button: rejected, keyboard users pick the row with arrows/Enter today, and the tests rely on it.
