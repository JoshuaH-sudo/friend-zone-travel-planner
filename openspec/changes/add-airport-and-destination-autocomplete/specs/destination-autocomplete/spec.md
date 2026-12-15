# Spec Delta

## Purpose

Suggests places as a visitor types a destination or a flight origin: first the places they already use (board places, trip stops, recent searches), then cities from a bundled list. Picking a city keeps its coordinates for the search. Free text keeps working, and no place search leaves the device.

## ADDED Requirements

### Requirement: Place suggestions on the search fields
The stays destination field, the flight From field and the flight To field on `/research`, and the destination field on a board, SHALL suggest places as the visitor types. Suggestions SHALL be optional: any text the visitor types SHALL be kept as the field value and used for the links, as before.

#### Scenario: Suggestions while typing
- **WHEN** the visitor types "Lis" in the destination field
- **THEN** a list of suggestions opens, including "Lisbon" with "Lisbon, Portugal" beneath it

#### Scenario: Free text with no match
- **WHEN** the visitor types "Grandma's cabin" and leaves the field
- **THEN** the field keeps "Grandma's cabin", no error is shown, and the Google Flights and accommodation links use that text

#### Scenario: Keyboard use
- **WHEN** the suggestions are open and the visitor presses Arrow Down twice and then Enter
- **THEN** the second suggestion is picked and the list closes

### Requirement: The visitor's own places first
Suggestions SHALL list the visitor's own matching places before any city: places on the current board (on a board), the stops of their trips, and up to 8 recent places, in that order. A city with the same name and country as one of the visitor's own places SHALL NOT be listed again.

#### Scenario: Board place before the city
- **WHEN** a board has the place "Lisbon" and the visitor types "Lis" in the board's destination field
- **THEN** the board place "Lisbon" is listed first, and the city Lisbon is not listed again

#### Scenario: Recent place offered on an empty field
- **WHEN** the visitor picked "Porto, Portugal" in an earlier search and focuses the empty From field
- **THEN** "Porto, Portugal" is listed under recent places

#### Scenario: Adding a new board place is still offered
- **WHEN** on a board with room for more places, the visitor types "Sintra", which is not a board place
- **THEN** the option to add "Sintra" to the board is still shown

### Requirement: City list matching
City suggestions SHALL come from a bundled list of cities with at least 15,000 inhabitants. Each city SHALL be matched on its name, its ASCII name and its English and German alternate names, ignoring case and accents. At most 8 cities SHALL be shown.

#### Scenario: German name
- **WHEN** the visitor types "Lissabon"
- **THEN** "Lisbon, Portugal" is suggested

#### Scenario: Accents ignored
- **WHEN** the visitor types "Sao Paulo"
- **THEN** "São Paulo, Brazil" is suggested

### Requirement: City result order
City suggestions SHALL be ordered by how closely they match (exact name, then the start of the name, then the start of a word in the name, then a one-letter typo), and then by population, highest first. A typo match SHALL only be suggested and never picked automatically.

#### Scenario: Bigger city first
- **WHEN** the visitor types "Par"
- **THEN** Paris, France is listed before Paraná, Argentina

#### Scenario: Typo
- **WHEN** the visitor types "Lisbn"
- **THEN** "Lisbon, Portugal" is suggested, and nothing is picked until the visitor chooses it

### Requirement: Country suffix
A trailing ", <country>" in English or German SHALL limit city suggestions to that country. Cities that share a name and country SHALL show their region.

#### Scenario: Country suffix
- **WHEN** the visitor types "Portland, United States"
- **THEN** only cities named Portland in the United States are suggested, each with its state shown

### Requirement: Picking a city keeps its coordinates
Picking a city SHALL set the field to its display name in the form "<city>, <country>", with the country in the app's language. Picking a city SHALL also keep the city's coordinates and country with the search. When the field text is changed afterwards, the kept coordinates SHALL be dropped. Picked places SHALL be remembered on the device as recent places, up to 8, newest first.

#### Scenario: Display name after picking
- **WHEN** the visitor, with the app in German, picks Lisbon from the suggestions
- **THEN** the field shows "Lissabon, Portugal"

#### Scenario: Editing drops the coordinates
- **WHEN** the visitor picks "Sintra, Portugal" and then changes the text to "Sintra town centre"
- **THEN** the search no longer has coordinates for that field, and airport choice falls back to matching the text

#### Scenario: Shared between tabs
- **WHEN** the visitor picks "Lisbon, Portugal" as the stays destination and opens the Flights tab
- **THEN** the flight To field shows "Lisbon, Portugal", with the same coordinates kept

### Requirement: City data loaded when needed
The city list SHALL NOT be part of the page's initial download. The cities with at least 100,000 inhabitants SHALL be loaded when a place field first gets focus, and the remaining cities SHALL be loaded after that, without blocking typing. If the data can't be loaded, the fields SHALL work as plain text fields, with the visitor's own places still suggested.

#### Scenario: No city data on page load
- **WHEN** the visitor opens `/research` and doesn't focus a place field
- **THEN** no city data file is requested

#### Scenario: Offline on first use
- **WHEN** the city data request fails and the visitor types "Lisbon"
- **THEN** no error is shown, the field keeps "Lisbon", and the links use that text

### Requirement: City data attribution
Whenever city suggestions are shown, the suggestion list SHALL credit GeoNames under CC BY 4.0 with a link to geonames.org. The support page SHALL list GeoNames and OurAirports as data sources.

#### Scenario: Credit in the list
- **WHEN** the suggestion list shows at least one city
- **THEN** a line reading "City data: GeoNames (CC BY 4.0)", translated, is shown at the bottom of the list
