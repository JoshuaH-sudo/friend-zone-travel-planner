# Spec Delta

## Purpose

Keeps a flight leg's date and time zone readable at any width of the flight form.

## ADDED Requirements

### Requirement: Date takes priority over time zone

In the flight form, each leg's Departs and Arrives date and time zone SHALL never overlap. The date SHALL get the room first; the time zone SHALL shrink before the date does.

#### Scenario: Narrow form

- **WHEN** the flight form is about 300px wide and Departs is 01/11/2027 12:00 PM in Europe/Amsterdam
- **THEN** the date is fully readable and the time zone does not cover it

### Requirement: Short time zone label

When a time row is too narrow for the full time zone label beside the date, the time zone SHALL show only its UTC offset (for example `GMT+1`), with the full label available on hover.

#### Scenario: Medium width

- **WHEN** the time row is between 20rem and 28rem wide and the zone is Europe/Amsterdam
- **THEN** the zone button beside the date reads `GMT+1`

### Requirement: Stacking when too narrow

When a time row is too narrow for the date and the short label side by side, the time zone SHALL move onto its own line under the date and show its full label.

#### Scenario: Very narrow

- **WHEN** the time row is under 20rem wide
- **THEN** the zone button sits under the date, full width, reading `Europe/Amsterdam (GMT+1)`

### Requirement: Wide rows keep the full label

When the time row is wide enough, the time zone SHALL show its full label beside the date.

#### Scenario: Wide form

- **WHEN** the time row is 28rem wide or more
- **THEN** the zone button beside the date reads `Europe/Amsterdam (GMT+1)`
