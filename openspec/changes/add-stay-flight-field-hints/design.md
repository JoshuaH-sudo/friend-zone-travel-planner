# Design

## 1. Provider fields

- `lib/booking-links/search.ts` adds `STAY_FIELDS = ["destination", "dates", "adults", "children", "rooms", "price"]` and `StayField`. `AccommodationProvider` gets `fields: readonly StayField[]`. `expedia-group.ts` derives its fields from the same `rooms`/`price` options it already uses, so the list and the URL can't drift apart.
- `lib/flight-links/search.ts` adds `FLIGHT_FIELDS = ["origin", "destination", "tripType", "cabin", "dates", "adults", "children", "directOnly"]` and `FlightField`. `FlightProvider` gets `fields`.
- Each library exports a map of provider id → fields, as `trainProviderFields` does. The field lists are the tables in the proposal.
- Unit tests pin each provider's list, and check that a field missing from the list really is missing from the URL. For example, Google Hotels has no `adults`, and Hotels.com has no price.

## 2. Hint state in the form

- `fieldHint.ts` becomes generic over the field name: `fieldHintProps<F extends string>(used: ReadonlySet<F> | null, fields: readonly F[])`.
- `TravelSearchForm` keeps the single `hintProvider` state it already has and already clears when the tab changes. It reads the fields from the active tab's map. There is one `hint` helper per tab (`stayHint`, `flightHint`, `trainHint`), so each is typed against its own field union.
- The stays and flights `ProviderLinks` get `onProviderHover={setHintProvider}` and the note. `ProviderLinks` already wires hover and focus on pills and grid rows, and clears the hover when a provider is removed.
- Shared children: `childAgeFields` sits inside the `children` hint on every tab.
- Flights: `placeWithCode` takes an optional wrapper class, so the place and its code box are one highlighted block.

## 3. Overlay style

For a used field, the wrapper gets:

```
relative after:pointer-events-none after:absolute after:-inset-1.5
after:rounded-sm after:bg-primary/5 after:ring-1 after:ring-primary/10
```

This is a tinted layer above the label and input, set out by 0.375rem so it doesn't crop the input's border, while still leaving a gap between neighbouring fields. It is kept light (5% tint, 10% ring) with a small radius. There is no layout shift, and `pointer-events-none` keeps clicks and typing working. Unused fields keep `opacity-40`. `data-field-state` stays as it is, so tests don't depend on the styling.

## 4. Tests

- Cypress `search.cy.ts`: hovering Google Hotels marks Destination and Dates as used, and Adults, Rooms and Price as unused. Moving off clears them.
- Cypress `flight-search.cy.ts`: hovering Google Flights marks From and Cabin as used and Adults as unused. Hovering Expedia marks Direct only as unused.
- `train-search.cy.ts` keeps passing unchanged, because it checks `data-field-state`.
