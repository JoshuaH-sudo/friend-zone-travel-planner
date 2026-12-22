# Proposal

## Why

To change anything about a saved item (its name, price, dates, kind or flight legs), the user opens the item, then presses **Edit** to open a second modal (`SavedItemForm`) on top of it, changes the field, and saves. The item panel already shows those values, so the extra modal is a needless step. Status, board and place are already dropdowns in the panel, which makes the panel look like a form rather than a summary (CRT-23, see the screenshots on the issue).

## What Changes

- The item panel shows **every** editable value as plain text: name, kind, price (amount, currency, basis), dates, flight legs, status, board, place and notes.
- Each value has a small pencil button beside it. Selecting it swaps that value's text for its input in place:
  - text input for the name, textarea for notes (and for a note's text),
  - dropdown for kind, status, board and place,
  - amount + currency + basis inputs for the price,
  - the kind's date picker (range for a stay, date for an activity, departure/arrival for a train),
  - the existing `FlightFields` for a flight's legs.
- A field in edit mode has **Save** (check) and **Cancel** (x) buttons. Enter saves single-line fields; Escape cancels. Dropdowns save as soon as a value is picked and go back to text.
- Each field saves on its own (no form-wide save). The same rules the edit modal applied still apply: price rounded to cents and currency/basis cleared with no price, check-out must be after check-in, flight dates come from the legs, a flight with no chosen place goes under the place it flies to, changing kind converts the dates.
- The **Edit** button and the edit modal (`SavedItemForm`) are removed.
- The Inbox and the trip **Research** tab, which opened the same modal from a pencil on each row, open the item's details (the same panel content, in a dialog/sheet) instead, where the user edits in place.
- English and German strings for the new labels (pencil `aria-label` per field, Save/Cancel).

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `research-boards`: the **Item panel** requirement changes from "pickers plus an edit action" to "values shown as text, each editable in place"; the Inbox gets an item details view in place of the edit form.

## Impact

- `components/research/InlineField.tsx` (new): text display + pencil; on edit, renders the given editor with Save/Cancel, Enter/Escape handling and focus return to the pencil.
- `lib/saved-items/changes.ts` (new, with unit tests): pure helpers moved out of `SavedItemForm` (`basesFor`, `datesFor`, price parsing, date checks, kind change, flight place inference) that turn one edited field into a `SavedItemChanges` patch.
- `app/app/board/[boardId]/components/ItemPanel.tsx`: the details become an `ItemDetails` component used everywhere; fields use `InlineField`; the Edit button and modal go.
- `app/app/inbox/page.tsx`, `app/app/trip/[tripId]/components/research/ResearchTab.tsx`: the row pencil opens the details dialog instead of `SavedItemForm`.
- `components/research/SavedItemForm.tsx`: deleted.
- `messages/en.json`, `messages/de.json`.
- Cypress: `boards.cy.ts`, `board-search.cy.ts`, `trip-research.cy.ts` currently drive the edit modal and move to in-place editing.
- No new dependencies, no stored data or schema changes, no migrations. Rollback is a plain revert.
