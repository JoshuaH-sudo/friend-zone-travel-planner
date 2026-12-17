# Spec Delta

## Purpose

Lets a visitor enter a train journey once (from, to, dates, travellers and class) on the research search and get links that open rail search sites with those details already filled in. It needs no account, no station lookup and no saved data.

## ADDED Requirements

### Requirement: Trains tab
The research search SHALL have a Trains tab beside Stays and Flights, on `/research` and on the board page. The last tab the visitor picked SHALL be shown again on their next visit.

#### Scenario: Switching to trains
- **WHEN** the visitor opens `/research` and selects the Trains tab
- **THEN** the train search form is shown, and the stays and flights forms are hidden

#### Scenario: Trains remembered
- **WHEN** the visitor selects the Trains tab and reloads the page
- **THEN** the Trains tab is selected

### Requirement: Train form fields
The train form SHALL have these fields: From and To (the shared place picker, with no airport code boxes), trip type (Return or One way), the dates (a date range for return trips, or one departure date for one-way trips), adults, children with each child's age, and class (2nd or 1st). Class SHALL default to 2nd.

#### Scenario: Default values
- **WHEN** the visitor first opens the Trains tab
- **THEN** the trip is Return, adults is 2, children is 0, class is 2nd, and no airport code boxes are shown

#### Scenario: One-way trip
- **WHEN** the visitor sets the trip to One way
- **THEN** the dates field becomes a single departure date

### Requirement: Details shared with the other tabs
From, To, trip type, dates and date options, adults, children and child ages SHALL be the same values on the Trains tab as on the Flights tab, and To SHALL be the same as the stays destination. Changing one on any tab SHALL change it on the others.

#### Scenario: Carried over from flights
- **WHEN** the visitor enters From "Berlin", To "München", 10 to 14 March and 3 adults on the Flights tab, then selects Trains
- **THEN** the Trains tab shows From "Berlin", To "München", 10 to 14 March and 3 adults

#### Scenario: Carried back to stays
- **WHEN** the visitor changes To to "Paris" on the Trains tab and selects Stays
- **THEN** the stays destination is "Paris"

### Requirement: Links need both places
The Trains tab SHALL show provider links only when From and To are both filled in. Until then it SHALL show a hint asking for both places.

#### Scenario: Missing destination
- **WHEN** From is "Berlin" and To is empty
- **THEN** no train provider links are shown, and the hint is shown

### Requirement: Prefilled train provider links
With both places filled in, the Trains tab SHALL show one link each to Deutsche Bahn, Trainline, Omio, Rome2Rio and Google Maps. Each link SHALL open in a new tab with `rel` containing `noopener` and `noreferrer`, and SHALL carry the trip details that provider's link format accepts. Values that are invalid SHALL be left out of the links. A trailing bracketed airport code ("Lisbon (LIS)") SHALL be removed from the places.

#### Scenario: Deutsche Bahn carries the trip
- **WHEN** From is "Berlin", To is "München", the trip is One way on 10 March 2027, adults is 2, and class is 1st
- **THEN** the Deutsche Bahn link opens `https://www.bahn.de/buchung/fahrplan/suche` with `so=Berlin`, `zo=München`, `hd=2027-03-10T08:00:00`, `kl=1` and two adults in its hash

#### Scenario: Route pages
- **WHEN** From is "Frankfurt am Main" and To is "Zürich"
- **THEN** the Trainline link is `https://www.thetrainline.com/en/train-times/frankfurt-am-main-to-zurich`, and the Omio link is `https://www.omio.com/trains/frankfurt-am-main/zurich`

#### Scenario: Free-text providers
- **WHEN** From is "London" and To is "Paris"
- **THEN** the Rome2Rio link is `https://www.rome2rio.com/map/London/Paris`, and the Google Maps link is `https://www.google.com/maps/dir/?api=1&origin=London&destination=Paris&travelmode=transit`

#### Scenario: Airport code removed
- **WHEN** From is "Lisbon (LIS)" and To is "Porto"
- **THEN** every link uses "Lisbon" as the origin

### Requirement: Train provider list
The visitor SHALL be able to star train providers (listed first), remove them and add them back, as on the other tabs. These choices SHALL be kept on the device separately from the stays and flights provider lists.

#### Scenario: Removing a train provider
- **WHEN** the visitor removes Omio on the Trains tab and reloads the page
- **THEN** Omio is not listed on the Trains tab, an option to add it back is shown, and the flights and stays provider lists are unchanged

### Requirement: Date options for trains
With two or more valid date options, the Trains tab SHALL show one link per provider per option, as the Flights tab does. One-way trips SHALL compare departure days only.

#### Scenario: Comparing two date options
- **WHEN** the visitor has date options 10–14 March and 17–21 March on a return trip
- **THEN** each train provider has a link for each option, and the Deutsche Bahn links carry departures on 10 March and 17 March
