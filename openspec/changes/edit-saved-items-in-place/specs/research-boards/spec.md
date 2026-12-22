# Spec Delta

## MODIFIED Requirements

### Requirement: Item panel
Selecting an item on a board page SHALL open a side panel (a sheet on narrow screens) with the item's details, its open-link action and a delete action. The panel SHALL show each editable value (name, kind, price, dates, flight legs, status, board, place and notes; a note's text for notes) as text, with a pencil button beside it. The panel SHALL NOT open a separate edit form.

#### Scenario: Editing from the panel
- **WHEN** the user presses the pencil beside the price, enters 120 and saves
- **THEN** the price shows as text again and the item, its column summary and the Compare view show the new price

#### Scenario: Values read as text
- **WHEN** the user opens an item with status Idea on board "Australia Trip"
- **THEN** "Idea" and "Australia Trip" are shown as text, not as dropdowns, each with a pencil button

## ADDED Requirements

### Requirement: Editing in place
Pressing a value's pencil SHALL replace that value's text with its input: a text field, textarea, dropdown, date picker, price inputs or flight leg fields, as fits the value. Text and picker fields SHALL save with a Save button or Enter (single-line fields) and SHALL discard with a Cancel button or Escape. Dropdowns SHALL save when a value is picked. After saving or cancelling the value SHALL show as text again and focus SHALL return to its pencil. Saved values SHALL follow the same rules as before: price rounded to cents, no currency or basis without a price, an end date only when after the start, flight dates from the legs.

#### Scenario: Cancelling
- **WHEN** the user opens the name for editing, types "Beach flat" and presses Escape
- **THEN** the old name is shown and nothing is saved

#### Scenario: Dropdown saves on pick
- **WHEN** the user presses the pencil beside the status and picks Shortlisted
- **THEN** the status is saved and shown as the text "Shortlisted"

### Requirement: Item details outside boards
The Inbox and the trip Research tab SHALL open an item's details, with the same in-place editing, when the user presses an item's edit button.

#### Scenario: Editing an Inbox item
- **WHEN** the user presses the pencil on an Inbox item and changes its name in place
- **THEN** the Inbox row shows the new name
