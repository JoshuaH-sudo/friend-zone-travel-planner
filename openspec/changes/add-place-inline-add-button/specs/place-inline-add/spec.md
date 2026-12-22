# Spec Delta

## Purpose

Lets a user add a typed place to the board from a button inside the place field, without opening the suggestion list.

## ADDED Requirements

### Requirement: Inline add button
A place field that can add board places SHALL show an add button at the end of its input while its text is not empty and does not match a board place (ignoring case and accents). Fields that cannot add board places SHALL NOT show it.

#### Scenario: New place typed
- **WHEN** on a board with places Lisbon and Porto, the user types "Madrid" in the destination
- **THEN** an add button shows at the end of the destination input

#### Scenario: Board place typed
- **WHEN** the user types "Lisbon" in the destination
- **THEN** no add button shows

### Requirement: Adding from the button
Selecting the button SHALL add the typed text as a board place, keep the text in the field, and behave the same as choosing the list's "Add to places" option.

#### Scenario: Add Madrid
- **WHEN** the user types "Madrid" and selects the add button
- **THEN** Madrid is added to the board's places, a confirmation shows, and the destination still reads "Madrid"

### Requirement: Tooltip
The button SHALL have a tooltip and accessible name that explain it adds the typed place to the board's places.

#### Scenario: Hover
- **WHEN** the user hovers the add button after typing "Madrid"
- **THEN** a tooltip reads "Add “Madrid” to this board's places"
