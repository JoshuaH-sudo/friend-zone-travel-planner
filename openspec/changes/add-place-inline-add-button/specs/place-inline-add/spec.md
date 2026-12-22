# Spec Delta

## Purpose

Lets a user add a typed place to the board from a button inside the place field, without opening the suggestion list.

## ADDED Requirements

### Requirement: Inline add button
A place field that can add board places SHALL show an add button at the end of its input while the field has focus and its text is not empty and does not match a board place (ignoring case, accents, a ", Country" suffix and a trailing airport code such as "Tokyo (HND)"; an airport code alone is not a match). Fields that cannot add board places, including any on a board that already has the most places allowed, SHALL NOT show it. The button SHALL NOT be a Tab stop; the list's add option remains the keyboard path.

#### Scenario: New place typed
- **WHEN** on a board with places Lisbon and Porto, the user types "Madrid" in the destination
- **THEN** an add button shows at the end of the destination input

#### Scenario: Board place typed
- **WHEN** the user types "Lisbon" or "Lisbon, Portugal" in the destination
- **THEN** no add button shows

#### Scenario: Field not in use
- **WHEN** the From field holds the board's home city "Berlin" and is not focused
- **THEN** no add button shows

### Requirement: Adding from the button
Selecting the button SHALL add the typed text as a board place, keep the text in the field, and behave the same as choosing the list's "Add to places" option. A picked city SHALL keep its coordinates when its label is what was added.

#### Scenario: Add Madrid
- **WHEN** the user types "Madrid" and selects the add button
- **THEN** Madrid is added to the board's places, a confirmation shows, and the destination still reads "Madrid"

### Requirement: Tooltip
The button SHALL have a tooltip and accessible name that explain it adds the typed place to the board's places.

#### Scenario: Hover
- **WHEN** the user hovers the add button after typing "Madrid"
- **THEN** a tooltip reads "Add “Madrid” to this board's places"
