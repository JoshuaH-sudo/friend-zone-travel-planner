# Proposal

## Why

To change anything about a saved item on a board (its name, price, dates, kind or flight legs), the user opens the item, then presses **Edit** to open a second modal (`SavedItemForm`) on top of it, changes the field, and saves. The item panel already shows those values, so the extra modal is a needless step. Status, board and place are already dropdowns in the panel, which makes the panel look like a form rather than a summary (CRT-23, see the screenshots on the issue).

## What Changes

- The board item panel shows **every** editable value as plain text: name, kind, price (amount, currency, basis), dates, flight legs, status, board, place and notes (a note's text for notes).
- Each value has a small pencil button beside it. Selecting it swaps that value's text for its input in place:
  - text input for the name, textarea for notes,
  - dropdown for kind, status, board and place,
  - amount + currency + basis inputs for the price,
  - the kind's date picker (range for a stay, date for an activity, departure/arrival for a train),
  - the existing `FlightFields` for a flight's legs.
- **One field is open at a time.** A field saves when the user clicks away from it (anywhere outside the field, including another field's pencil, which then opens). Enter also saves single-line fields; Escape discards. Dropdowns save as soon as a value is picked. Clicks inside a field's own popups (calendar, currency list, airport list) don't count as clicking away.
- Each field saves on its own. The same rules the edit modal applied still apply: price rounded to cents and currency/basis cleared with no price, check-out must be after check-in, flight dates come from the legs, a flight with no pinned place goes under the place it flies to, changing kind converts the dates.
- The panel's **Edit** button is removed. The Inbox and the trip Research tab are **unchanged** and keep using the `SavedItemForm` modal for now.
- English and German strings for the pencil labels ("Edit price", etc.) and the kind label.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `research-boards`: the **Item panel** requirement changes from "pickers plus an edit action" to "values shown as text, each editable in place".

## Impact

- `components/research/InlineField.tsx` (new): text display + pencil; while open, holds a draft, saves on click-away or Enter, discards on Escape.
- `lib/saved-items/changes.ts` (new, unit-tested): the field rules moved out of `SavedItemForm` (`SavedItemChanges`, `basesFor`, `datesFor`, `priceChanges`, `dateChanges`, `kindChanges`, `flightChanges`). `SavedItemForm` uses them too, so both paths save the same way.
- `app/app/board/[boardId]/components/ItemPanel.tsx`: fields use `InlineField`; the Edit button and modal go.
- `components/ui/popover.tsx`: adds `data-slot="popover-content"` to the popup (as the select and combobox popups already have) so clicks in it aren't treated as clicking away.
- `messages/en.json`, `messages/de.json`.
- Cypress: `boards.cy.ts` and `board-search.cy.ts` edit through the panel's modal today and move to in-place editing.
- No new dependencies, no stored data or schema changes, no migrations. Rollback is a plain revert.
