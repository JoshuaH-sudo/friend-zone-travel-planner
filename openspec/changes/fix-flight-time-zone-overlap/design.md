# Design

## Context

`LegFields` in `components/research/FlightFields.tsx` renders each time as `flex flex-wrap` with the `DateTimePicker` (`flex-1 min-w-0`) and the `TimezonePicker` (`min-w-0`, no basis). The picker's trigger is `whitespace-nowrap truncate`, so its min-content is the whole label, and flex-wrap never kicks in before the date is squeezed. The date picker's text then overflows under the zone button.

## Decisions

### Container query on the time row

Mark each time row as a named container (`@container/time`) and switch on its width with Tailwind v4's container variants:

| Row width             | Layout                                                      | Zone label                |
| --------------------- | ----------------------------------------------------------- | ------------------------- |
| < 20rem (`@xs`)       | stacked: date, then zone, both full width                   | full                      |
| 20rem – 28rem (`@md`) | one row, date `flex-1`, zone `shrink-0`                     | offset only, e.g. `GMT+1` |
| ≥ 28rem               | one row, date `flex-1`, zone up to half the row, truncating | full                      |

20rem leaves the date about 14rem beside a short offset, enough for `01/11/2027, 12:00 PM` with its icon. 28rem is about where both full labels fit.

_Alternative:_ viewport breakpoints (`sm:`). Rejected: the same form sits in a narrow column on wide screens, which is where the screenshot comes from.

### Picker label props

Add `labelClassName` and `shortLabelClassName` to `TimezonePicker`. When `shortLabelClassName` is set, the trigger renders a second span with the offset (`entry.offset`, the same `GMT+1` the picker list shows). The caller's classes decide which span shows at which width. The trigger also gets a `title` with the full label, so the full name is still a hover away when only the offset shows. No change for callers that pass neither prop.

In the full label only the name truncates; the offset is never cut, so a stacked row on a very narrow phone reads `Europe/Amst… (GMT+1)`, not `Europe/Amsterdam (G…`. This applies to every caller, and looks the same as before whenever the label fits.

The offset reads `GMT+1` (as `Intl` writes it and as the picker list shows it), not `GMT +1` as written in the ticket, so the button and the list match.

## Risks / Trade-offs

- [Two spans in the trigger] → only one is visible at a time; the button's `aria-label` is unchanged, so screen readers are unaffected.
