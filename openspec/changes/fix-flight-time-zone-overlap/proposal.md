# Proposal

## Why

When saving a flight link on a narrow screen (a phone, or the narrow saved-links column), each leg's Departs and Arrives rows put the date picker and the time zone picker side by side. The time zone shows its full name and offset (`Europe/Amsterdam (GMT+1)`), takes most of the row, and the date text runs under it, so the two overlap and the date can't be read (CRT-19).

## What Changes

- In the flight form's Departs and Arrives rows, the date picker gets the room first.
- The time zone picker shows its full label (`Europe/Amsterdam (GMT+1)`) only when the row is wide enough for both. On a narrower row it shows just the offset (`GMT+1`).
- When the row is too narrow for even that, the time zone moves onto its own line under the date, full width, with its full label again.
- The layout follows the width of the row itself (a container query), not the screen, so it also works in the narrow saved-links column on a wide screen.
- `TimezonePicker` gains optional class props for its full and short labels, so a form can choose when each shows. Forms that don't pass them (settings, transport, accommodation) look as they do today.

Out of scope: the transport and accommodation forms, where the time zone already has its own full-width row.

## Capabilities

### New Capabilities

- `flight-time-fields`: How the flight form lays out each leg's date and time zone on narrow widths.
