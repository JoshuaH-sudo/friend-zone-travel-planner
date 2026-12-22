# Proposal

## Why

CRT-22: on the trains form, hovering a provider's link shows which fields that link fills in. Users like it, but stays and flights don't have it. The current highlight is also an outline drawn around the field, and the issue asks for a soft overlay over the whole input.

## What Changes

- **Stays and flights get field hints.** Hovering or focusing a stay or flight provider's link highlights the fields that link fills in and greys out the ones it ignores, the same way trains already work.
- **Each stay and flight provider lists its fields**, like train providers do (`fields`), taken from what its URL builder actually sends:

  | Stays provider | Destination | Dates | Adults | Children | Rooms | Price |
  |---|---|---|---|---|---|---|
  | Booking.com, Expedia, Trip.com | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Airbnb, Vrbo | ✓ | ✓ | ✓ | ✓ | – | ✓ |
  | Hotels.com | ✓ | ✓ | ✓ | ✓ | ✓ | – |
  | Google Hotels | ✓ | ✓ | – | – | – | – |

  | Flights provider | From / To | Trip | Cabin | Dates | Adults | Children | Direct only |
  |---|---|---|---|---|---|---|---|
  | Google Flights | ✓ | ✓ | ✓ | ✓ | – | – | ✓ |
  | Skyscanner, Kayak, Momondo | ✓ (codes) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Expedia | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |

  A flight place field is highlighted together with its airport code box.
- **New look for used fields, on all three forms:** a soft primary-tinted overlay over the field's label and input, in place of the outline. The overlay ignores the pointer, so the field stays usable. Unused fields stay greyed out.
- A note above the stays and flights links says the same thing as the trains note: "Not every site takes every detail. Hover a site to see which fields its link fills in."

## Capabilities

### New Capabilities

- `provider-field-hints`: field highlighting for stay and flight provider links.

### Modified Capabilities

- `train-search-links`: used fields get an overlay instead of an outline.

## Out of scope

- Touch devices: there is no hover there, so there is no highlighting, as with trains today.
- Changing which details any provider's URL carries.

## Impact

- `lib/booking-links/{url,index}.ts` and `providers/*`, `lib/flight-links/index.ts` and `providers/*`, `lib/train-links/index.ts` (shared field-map helper, if one fits)
- `app/app/research/components/{fieldHint.ts,TravelSearchForm.tsx}`
- `messages/{en,de}.json`
- `cypress/e2e/{search,flight-search,train-search}.cy.ts`
- No data migrations and no irreversible effects.
