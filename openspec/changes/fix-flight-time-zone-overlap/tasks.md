# Tasks

Check types and lint with `npx tsc --noEmit` and `npm run lint`; e2e with `npm run cy:run:e2e`.

## 1. Time zone picker

- [x] 1.1 Add `labelClassName` and `shortLabelClassName` to `TimezonePicker`; render the offset-only label when the latter is set, and a `title` with the full label.

## 2. Flight form

- [x] 2.1 Make each Departs/Arrives row in `LegFields` a named container that stacks below 20rem, shows the offset only from 20rem to 28rem, and the full label from 28rem.
- [x] 2.2 Cypress: at a narrow and a wide viewport, the date and zone of a flight leg don't overlap, and the zone shows the offset or full label as expected.
