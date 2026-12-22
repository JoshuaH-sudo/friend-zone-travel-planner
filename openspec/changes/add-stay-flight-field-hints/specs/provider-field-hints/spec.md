# Spec Delta

## ADDED Requirements

### Requirement: Stay and flight field hints on hover
While the visitor hovers or focuses a stay or flight provider's link, the form SHALL highlight the fields that provider's link fills in and SHALL grey out the fields it ignores, which stay usable. When the visitor moves off, or removes that provider, the form SHALL return to normal.

#### Scenario: Hovering Google Hotels
- **WHEN** the visitor hovers the Google Hotels link
- **THEN** Destination and Dates are highlighted, and Adults, Children, Rooms and Price are greyed out

#### Scenario: Hovering Google Flights
- **WHEN** the visitor hovers the Google Flights link
- **THEN** From, To, Trip, Cabin, Dates and Direct only are highlighted, and Adults and Children are greyed out

#### Scenario: Leaving the link
- **WHEN** the visitor moves the pointer off the link
- **THEN** no field is highlighted or greyed out

### Requirement: Provider field lists match their links
Each stay and flight provider SHALL declare the form fields its link carries. A field the provider does not declare SHALL NOT change that provider's link.

#### Scenario: Hotels.com ignores price
- **WHEN** the price range changes
- **THEN** the Hotels.com link is unchanged, and Hotels.com does not list Price
