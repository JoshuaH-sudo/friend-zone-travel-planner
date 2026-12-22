# Design

## Context

`ItemPanel.tsx` renders `ItemDetails`: a read-only summary (name, price, dates, flight summary), live dropdowns for status, board and place, a read-only notes box, and an Edit button that opens `SavedItemForm`, a dialog holding a full draft of the item and saving it all at once. Board-page actions (`edit`, `setStatus`, `moveTo`, `remove`) are passed in as `ItemPanelActions`. The Inbox and trip Research tab also open `SavedItemForm`; they stay as they are.

## Goals / Non-Goals

**Goals:** every editable value on the board panel reads as text and is edited where it is shown; no second modal from the panel; the same validation and derived values as today.

**Non-Goals:** editing the URL, platform or image; new fields; changing the Inbox or the trip Research tab; changing how items are stored.

## Decisions

### One `InlineField` wrapper, one open field
```tsx
<InlineField
  id="price"
  openId={openId} onOpenChange={setOpenId}
  label={t("price")}
  display={price ?? t("noPrice")}
  initial={() => priceDraft(item)}
  onSave={(draft) => actions.edit(priceChanges(...))}
  editor={({ draft, setDraft, save, cancel }) => <PriceEditor ... />}
/>
```
`ItemDetails` holds `openId`, so only one field is open. `InlineField` owns the draft while open, the pencil (`aria-label` "Edit price"), Enter/Escape, and click-away: a `pointerdown` listener on the document saves and closes when the target is outside the field. Pressing another field's pencil is such a click, so the open field saves before the next opens. Unchanged drafts are not saved. After closing, focus returns to the field's pencil when it was inside the field.

Portalled popups (Base UI popover, select, combobox) render outside the field, so targets inside `[data-slot=popover-content]`, `[data-slot=select-content]` or `[data-slot=combobox-content]` are ignored. `popover.tsx` gains the `data-slot` the other two already have.

Considered: extending `app/app/trip/[tripId]/components/shared/EditableText.tsx`. It is text-only, opens by clicking the text and saves on blur, which breaks for pickers whose popups take focus. Changing it would also change the trip header editors, so it is left alone.

### Dropdowns save on pick
Status, kind, board and place use `NativeSelect`; a change saves and closes. Status, board and place already save on change today.

### Field rules as pure helpers
The draft-to-changes logic in `SavedItemForm.submit` moves to `lib/saved-items/changes.ts`, used by both the form and the panel:
- `priceChanges(text, currency, basis, defaultCurrency)`: rounds to cents; no price clears currency and basis.
- `dateChanges(kind, start, end)`: drops an end not after the start; activities have no end.
- `flightChanges(flight, item, places)`: flight dates from the legs; with no pinned place, the place the flight goes to.
- `kindChanges(item, kind, timezone, places)`: converts dates with `datesFor`, keeps a valid basis, starts a flight from the old dates or drops the flight.
- `SavedItemChanges`, `basesFor`, `datesFor` move here; `SavedItemForm` re-exports the type for its callers.

### Board and place
Board uses the existing `moveTo` action (moving off the board closes the panel, as today). Place on the same board pins the place, as today. Place shows only when the board has places.

## Risks / Trade-offs

- Saving on click-away means a stray click commits a half-typed value. Escape is the way out; values are easy to edit again.
- A flight's legs are one field and save together.
- The Inbox and Research tab keep the modal, so `SavedItemForm` stays until they change too.
