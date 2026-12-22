# Design

## Context

`ItemPanel.tsx` renders `ItemDetails`: a read-only summary (name, price, dates, flight summary), live dropdowns for status, board and place, a read-only notes box, and an Edit button that opens `SavedItemForm`, a dialog holding a full draft of the item and saving it all at once. `SavedItemForm` is also opened from the Inbox rows and the trip Research tab rows. Board-page actions (`edit`, `setStatus`, `moveTo`, `remove`) are passed in as `ItemPanelActions`.

## Goals / Non-Goals

**Goals:** every editable value reads as text and is edited where it is shown; no second modal; the same validation and derived values as today.

**Non-Goals:** editing the URL, platform or image; new fields; changing how items are stored; changing the compact rows on the board columns, Inbox or Research tab beyond what their pencil opens.

## Decisions

### One `InlineField` wrapper
```tsx
<InlineField
  label={t("price")}
  display={price ?? t("noPrice")}
  editor={(done) => <PriceEditor item={item} onSave={...} onDone={done} />}
/>
```
It owns the text/edit toggle, the pencil (`aria-label` "Edit price"), Save/Cancel, Enter/Escape and returning focus to the pencil. Editors own their draft state and call `actions.edit(patch)`. Several fields can be open at once; each saves on its own, so an open field never loses another field's edit.

Considered: extending `app/app/trip/[tripId]/components/shared/EditableText.tsx`. It is text-only, enters edit mode by clicking the text (no pencil) and saves on blur; changing it would change the trip header editors. Its behaviour does not fit selects, pickers or flight legs, so a new wrapper is used and `EditableText` is left alone.

### Dropdowns save on pick
Status, kind, board and place use `NativeSelect`; a change saves and closes. That matches today's panel, where these already save on change.

### Field rules as pure helpers
The draft-to-changes logic in `SavedItemForm.submit` moves to `lib/saved-items/changes.ts` so each editor builds a partial patch with the same rules and they get unit tests:
- `priceChanges(amount, currency, basis, defaultCurrency)`: rounds to cents; no price clears currency and basis.
- `dateChanges(kind, start, end)`: drops an end not after the start; activities have no end.
- `kindChanges(item, nextKind, timezone)`: converts dates with `datesFor`, keeps a valid basis, starts a flight from the old dates.
- `flightChanges(draft, board)`: `flightFromDraft` + `flightDates`, and the destination's place when the item has no pinned place.
- `basesFor`, `datesFor` move here (they are imported from `SavedItemForm` today).

### Board and place
Board uses the existing `moveTo` action (moving off the board closes the panel, as today). Place on the same board pins the place, as today. Place is shown only when the board has places.

### Inbox and trip Research
`ItemDetails` gets exported (from `components/research/ItemDetails.tsx`, moved out of the board route) and is rendered in a `Dialog` by the Inbox and the Research tab when the row's pencil is pressed. Each page supplies `ItemPanelActions` from its existing `edit`/delete code. The board panel keeps its aside (wide) / sheet (narrow) wrapper.

## Risks / Trade-offs

- Per-field saves mean a flight's legs are saved as a block (the legs editor is one field), not leg by leg. Fine for now; it keeps leg validation in one place.
- Removing the modal removes the single "review everything, then save" step. Escape/Cancel per field is the undo path.
