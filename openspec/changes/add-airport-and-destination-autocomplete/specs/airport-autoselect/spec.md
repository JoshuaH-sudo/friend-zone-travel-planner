# Spec Delta

## Purpose

Fills in the airport or city code for the flight origin and destination from bundled airport data, so that providers that only take codes (Skyscanner, Kayak, Momondo) get links without the visitor knowing the codes. A code is filled in only when the match is confident, and a code the visitor set is never replaced.

## ADDED Requirements

### Requirement: Bundled airport data
The app SHALL bundle the OurAirports airports of type large or medium that have an IATA code and scheduled service. Each airport SHALL have its IATA code, name, municipality, country, size and coordinates.

#### Scenario: Small airfields are left out
- **WHEN** the visitor opens the code picker for a place whose only airfield has no scheduled service
- **THEN** that airfield is not offered

### Requirement: Multi-airport city codes
The app SHALL have a hand-kept list of multi-airport city codes, at least LON, NYC, PAR, TYO, MIL, ROM, WAS, CHI, STO, OSA, SEL, BJS, SAO, BUE and MOW. Each code SHALL list its member airports and its country.

#### Scenario: City code known
- **WHEN** the visitor types "Paris" in the To field
- **THEN** the To code becomes "PAR"

### Requirement: Airport data loaded with the Flights tab
The airport data SHALL NOT be part of the page's initial download. It SHALL be loaded once, when the Flights tab is first shown.

#### Scenario: Loaded with the Flights tab
- **WHEN** the visitor opens `/research` on the Stays tab and then switches to Flights
- **THEN** the airport data is requested once, when the Flights tab is shown

### Requirement: City code preferred
When the From or To code is automatic or empty, the app SHALL fill in a city code if the place names that city, or if two or more matching airports belong to it.

#### Scenario: Multi-airport city
- **WHEN** the visitor types "London" in the From field
- **THEN** the From code becomes "LON" and is marked as automatic

#### Scenario: New York
- **WHEN** the visitor types "New York" in the To field
- **THEN** the To code becomes "NYC"

### Requirement: Single airport match
When the From or To code is automatic or empty and the place matches exactly one airport, the app SHALL fill in that airport's code. A trailing ", <country>" SHALL limit the airports considered to that country.

#### Scenario: Single airport
- **WHEN** the visitor types "Porto" in the To field
- **THEN** the To code becomes "OPO"

#### Scenario: Country suffix
- **WHEN** the visitor types "Lisbon, Portugal" in the To field
- **THEN** the To code becomes "LIS"

#### Scenario: All five providers get links
- **WHEN** the visitor types "London" in From and "Porto" in To and picks dates
- **THEN** Google Flights, Skyscanner, Kayak, Momondo and Expedia all have links, and the Skyscanner link uses `lon` and `opo`

### Requirement: Nearest airport to a picked city
When the visitor has picked a city with coordinates, the app SHALL look at large airports within 100 km and medium airports within 60 km. It SHALL use the city code when two or more of them share one. Otherwise it SHALL use the nearest one when that is clearly the closest.

#### Scenario: Nearest airport to a picked city
- **WHEN** the visitor picks "Sintra, Portugal" from the suggestions in the To field
- **THEN** the To code becomes "LIS", shown with the airport's name

### Requirement: Uncertain places fill nothing
A typo match, or text that matches no airport or city, SHALL NOT fill a code.

#### Scenario: Typo fills nothing
- **WHEN** the visitor types "Lisbn" in the To field
- **THEN** the To code stays empty

#### Scenario: Free text with no airport
- **WHEN** the visitor types "Grandma's cabin" in the To field
- **THEN** the To code stays empty, and Skyscanner, Kayak and Momondo still show that they need codes

### Requirement: Several matches are suggested, not filled
When a place matches several airports that don't share a city code, the app SHALL leave the code empty, or as it was when the visitor set it, and SHALL offer the matching airports in the code picker.

#### Scenario: Two cities of the same name
- **WHEN** the visitor types "Portland" in the To field
- **THEN** the To code stays empty, and the code picker offers "Portland (PDX)" and "Portland (PWM)"

### Requirement: A clearly meant place is filled
When typed text names a hand-kept place, or the clearly biggest city of that name, the app SHALL fill the code from it.

#### Scenario: German name of a city
- **WHEN** the visitor types "Wien" in the To field
- **THEN** the To code becomes "VIE"

#### Scenario: A big city over a small town of the same name
- **WHEN** the visitor types "Naples" in the To field
- **THEN** the To code becomes "NAP", not the code for Naples, Florida

### Requirement: Home airport
The visitor SHALL be able to choose a home airport in Settings. When the From field and its code are both empty, a flight search SHALL start with From set to the home airport.

#### Scenario: From starts at home
- **WHEN** the visitor has chosen London Gatwick as home airport and opens the Flights tab
- **THEN** From shows the home airport's place, and the From code is "LGW"

### Requirement: Board places remember an airport
On a board, a code the visitor chooses for a place SHALL be saved with that place and filled in again whenever that place is searched.

#### Scenario: Chosen airport comes back
- **WHEN** the visitor chooses "LGW" for the board place "London", switches to another place, and back to "London"
- **THEN** the code is "LGW" again

### Requirement: Code picker
The code field beside From and To SHALL be a picker. It SHALL list the matching city code first, as "<city> – all airports (<code>)", followed by its airports, as "<airport name> (<code>)" with a trailing "Airport" or "International Airport" left out. The visitor SHALL still be able to type any 3-letter code, which is checked as before.

#### Scenario: Options for London
- **WHEN** the From field is "London" and the visitor opens the From code picker
- **THEN** the first option is "London – all airports (LON)", followed by options including "London Heathrow (LHR)" and "London Gatwick (LGW)"

#### Scenario: Typing a code
- **WHEN** the visitor types "lcy" in the From code field
- **THEN** the From code is "LCY", and the flight links use it

### Requirement: Never overwrite a code the visitor set
A code the visitor typed or chose in the picker SHALL be kept as manual. A manual code SHALL NOT be changed when the place text changes. Clearing the code field SHALL make it automatic again. A code filled automatically SHALL be marked as automatic and show the name of the airport or city it stands for.

#### Scenario: Manual code survives a place change
- **WHEN** the visitor chooses "London Gatwick (LGW)" for From and then changes the From field from "London" to "London, United Kingdom"
- **THEN** the From code is still "LGW" and is not marked as automatic

#### Scenario: Clearing returns to automatic
- **WHEN** the From code was set by hand to "LGW", and the visitor clears it and then types "Porto" in the From field
- **THEN** the From code becomes "OPO" and is marked as automatic

#### Scenario: Automatic code changes with the place
- **WHEN** the To code was filled automatically as "OPO" for "Porto", and the visitor changes To to "Lisbon"
- **THEN** the To code becomes "LIS"

### Requirement: Airport data attribution
The app SHALL credit OurAirports as the source of the airport data on the support page, and SHALL ship a notice file with the data recording both data sources, their licences and the date the data was taken.

#### Scenario: Support page credit
- **WHEN** the visitor opens the support page
- **THEN** a data sources section names OurAirports and GeoNames
