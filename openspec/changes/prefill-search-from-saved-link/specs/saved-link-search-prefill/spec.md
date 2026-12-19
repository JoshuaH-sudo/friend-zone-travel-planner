# Spec Delta

## Purpose

Lets a visitor fill the travel search form from the details kept on a saved link, so they can search again without retyping them.

## ADDED Requirements

### Requirement: Use in search button
Each saved link row SHALL offer a "Use in search" action when the link holds a destination, a check-in or check-out date, or flight places or airport codes. It SHALL NOT be offered for a link with none of these, nor while the row is being edited.

#### Scenario: Link with details
- **WHEN** a saved Airbnb link has destination "Lisbon" and dates 10–14 March
- **THEN** its row shows a "Use in search" button

#### Scenario: Link with nothing to fill
- **WHEN** a saved link has no destination, no dates and no flight details
- **THEN** its row shows no "Use in search" button

### Requirement: Filling places and tab
Using a link SHALL set the form's destination to the link's destination; on a board, when the link has none, to the place it is filed under. For a flight it SHALL set From and To from the outbound leg's places, set both airport codes it holds as the user's own choice, and set the trip type to return when the flight has a return leg and one way otherwise. The form SHALL switch to the Stays, Flights or Trains tab for a stay, flight or train link, and keep the current tab for other links. Fields the link does not hold SHALL keep their values.

#### Scenario: Stay link
- **WHEN** the form has destination "Porto" and 3 adults, and the visitor uses a stay link for "Lisbon"
- **THEN** the Stays tab is shown, the destination is "Lisbon" and adults is still 3

#### Scenario: One-way flight
- **WHEN** the visitor uses a saved flight from Potsdam (BER) to Lisbon (LIS) with no return leg
- **THEN** the Flights tab is shown with From "Potsdam", To "Lisbon", codes BER and LIS, and One way selected

#### Scenario: Codes are not auto-replaced
- **WHEN** a used flight sets the To code to LIS
- **THEN** the code stays LIS after the airport list loads

### Requirement: Filling dates
Using a link with dates SHALL put them into the date options without losing other options: if an option already has the same range it SHALL become active; else if the active option has no dates they SHALL fill it; else, with fewer than 4 options, a new option with those dates SHALL be added and made active; else the active option's dates SHALL be replaced. A link with only a check-in SHALL set only the check-in.

#### Scenario: Matching option exists
- **WHEN** options 10–14 Mar and 17–21 Mar exist, 17–21 Mar is active, and the visitor uses a link for 10–14 Mar
- **THEN** 10–14 Mar becomes active and no option is added

#### Scenario: Active option has other dates
- **WHEN** the only option is 17–21 Mar and the visitor uses a link for 10–14 Mar
- **THEN** a second option 10–14 Mar is added and made active, and 17–21 Mar is kept

#### Scenario: Empty active option
- **WHEN** the only option has no dates and the visitor uses a link for 10–14 Mar
- **THEN** that option becomes 10–14 Mar and no option is added

### Requirement: Feedback
After filling, the form SHALL scroll into view and a polite status message SHALL say the search was filled from the link.

#### Scenario: Narrow screen
- **WHEN** a visitor on a 390px-wide screen uses a link
- **THEN** the search form is scrolled into view and the status message is announced
