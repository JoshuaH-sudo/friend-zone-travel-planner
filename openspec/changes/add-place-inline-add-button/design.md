# Design

## Where

`PlaceCombobox` is the one place field used by the search destination, flight From/To and the saved link form. Every caller that can add a board place already passes `onCreate`, so adding the button there covers all of them with no caller changes.

## Condition

`canCreate = onCreate && query !== "" && query is not a board place (normalised)`. The memoised options list already computes this for the add row; it moves out of the memo so the button and the row use the same value.

## Button

- Absolutely positioned at the right inside the input wrapper (`right-1.5`, vertically centred), a ghost `icon-xs`-sized button with the `Plus` icon in the primary colour. The input gets `pr-9` while it shows so the text does not run under it.
- `type="button"`, so it never submits the surrounding form (the saved link editor is a form).
- `onMouseDown` prevents default so the input keeps focus and its blur does not close/reset first; the click then runs the same `choose({ kind: "create", name: query })` path as the add row.
- Wrapped in the existing Base UI tooltip (`TooltipProvider` / `TooltipRoot` / `TooltipTrigger` / `TooltipContent`); the trigger is the button. `aria-label` carries the same text.

## Alternatives

- Replacing the dropdown row with the button: rejected, keyboard users pick the row with arrows/Enter today, and the tests rely on it.
