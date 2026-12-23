# Spec Delta

## MODIFIED Requirements

### Requirement: Item panel
Selecting an item on a board page SHALL open a side panel (a sheet on narrow screens) with the item's details, its open-link action and a delete action. The panel SHALL show each editable value (name, kind, price, dates, flight legs, status, board, place and notes; a note's text for notes) as text, with a pencil button beside it. The panel SHALL NOT open a separate edit form.

#### Scenario: Editing from the panel
- **WHEN** the user presses the pencil beside the price, enters 120 and clicks elsewhere in the panel
- **THEN** the price shows as text again and the item, its column summary and the Compare view show the new price

#### Scenario: Values read as text
- **WHEN** the user opens an item with status Idea on board "Australia Trip"
- **THEN** "Idea" and "Australia Trip" are shown as text, not as dropdowns, each with a pencil button

## ADDED Requirements

### Requirement: Editing in place
Pressing a value's pencil SHALL replace that value's text with its input, as fits the value. At most one value SHALL be in edit mode at a time.

#### Scenario: Saving by clicking away
- **WHEN** the user opens the name for editing, types "Beach flat" and clicks outside the name field
- **THEN** "Beach flat" is saved and shown as text

#### Scenario: Opening another field
- **WHEN** the user is editing the price and presses the pencil beside the notes
- **THEN** the price is saved and shown as text, and the notes open for editing

#### Scenario: Cancelling
- **WHEN** the user opens the name for editing, types "Beach flat" and presses Escape
- **THEN** the old name is shown and nothing is saved

#### Scenario: Dropdown saves on pick
- **WHEN** the user presses the pencil beside the status and picks Shortlisted
- **THEN** the status is saved and shown as the text "Shortlisted"

#### Scenario: Picker popups
- **WHEN** the user is editing a stay's dates and picks a day in the calendar popup
- **THEN** the dates field stays open until the user clicks outside it

### Requirement: Same rules when editing in place
Values saved in place SHALL follow the edit form's rules: price rounded to cents, no currency or basis without a price, an end date only when after the start, flight dates from the legs, and a flight with no pinned place filed under the place it flies to.

#### Scenario: Price cleared
- **WHEN** the user clears the price and clicks away
- **THEN** the item has no price, currency or basis
