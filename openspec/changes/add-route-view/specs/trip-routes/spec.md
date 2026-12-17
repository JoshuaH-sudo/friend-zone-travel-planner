# Spec Delta

## Purpose

Lets a user see the different ways the options saved on a board or trip fit together (which places in which order, on which dates, with which journeys and stays) and compare those routes on a map.

## ADDED Requirements

### Requirement: Where routes are shown
The board page SHALL have a Routes view in its view switch, opened with `?view=routes`. The trip page SHALL have a Routes tab in place of the Map tab; `?tab=map` SHALL open the Routes tab.

#### Scenario: Board view
- **WHEN** the user opens a board and selects Routes in the view switch
- **THEN** the map and the route list are shown and the URL has `?view=routes`

#### Scenario: Old trip link
- **WHEN** the user opens a trip with `?tab=map`
- **THEN** the Routes tab is shown

### Requirement: Route parts
Each flight leg and each train leg that has a departure date and whose start and end are both known places SHALL be a journey part. Each stay with a place, a check-in and a check-out SHALL be a stay part. Activities, links and notes SHALL NOT be parts. Flights and trains that give no journey part (no date, or an end that is not a known place) SHALL be listed as "Not on a route".

#### Scenario: Flight with a return
- **WHEN** a board with places Lisbon and Porto and origin Berlin has a flight Berlin → Lisbon with a return Porto → Berlin
- **THEN** the flight gives two journey parts, Berlin → Lisbon and Porto → Berlin

#### Scenario: Unknown end
- **WHEN** a flight goes from Berlin to Madrid and Madrid is not a place on the board
- **THEN** the flight is listed under "Not on a route"

### Requirement: Joining parts
A part SHALL follow another when it starts where the other ends, on the day the other ends or the day after. Two stays in different places SHALL also follow each other on those days when no saved journey fits between them. Two stays in the same place SHALL NOT follow each other; they are alternatives.

#### Scenario: Two stays in one place
- **WHEN** the board has stays in Lisbon 1–4 May and 4–7 May
- **THEN** they are in different routes

#### Scenario: Dates that do not join
- **WHEN** a flight arrives in Lisbon on 1 May and the only stay in Lisbon starts on 10 May
- **THEN** the flight and the stay are in different routes

### Requirement: Routes from chained parts
A route SHALL be a chain of joined parts that cannot be extended at either end. A route SHALL NOT visit a place twice, except that it MAY end where it started. The two legs of one return flight SHALL be used together. Each distinct chain SHALL be its own route.

#### Scenario: Two journeys between the same places
- **WHEN** a stay in Lisbon is from 1 to 4 May, a stay in Porto from 4 to 7 May, and the board has both a train and a flight from Lisbon to Porto on 4 May
- **THEN** two routes are shown, one using the train and one using the flight

#### Scenario: Stays on different dates
- **WHEN** the board has stays in Lisbon 1–4 May and in Porto 4–7 May, and also stays in Porto 1–4 May and in Lisbon 4–7 May
- **THEN** two routes are shown, Lisbon → Porto and Porto → Lisbon, and the gap between the stays is drawn dashed

### Requirement: Fixed routes
The route list SHALL always start with a Planned order route: the board's places in order, from and back to the start when a start is set, or the trip's stops in order. On a trip with any booked accommodation or transport, a Booked route SHALL be listed after it: the stops that have bookings, in the order of their first booking, with their booked accommodation and transport.

#### Scenario: Board with no dated items
- **WHEN** a board has places Lisbon, Porto and Seville and no dated items
- **THEN** only the Planned order route Lisbon → Porto → Seville is listed

### Requirement: Route details and cost
Each route SHALL show its colour, its places in order, its first and last date, its parts with their names and dates, and its estimated cost: the sum of its items' totals for the group in the user's currency, with a return flight counted once. A route with an unpriced item SHALL show its cost as a lower bound ("from"). When two or more routes have a cost, the cheapest SHALL be marked, ties included.

#### Scenario: Cost of a route
- **WHEN** a route is a €180 return flight for 2 travellers priced per person, a €300 stay and a €40 train in total
- **THEN** the route's cost is €700

### Requirement: Showing routes on the map
The map SHALL use MapLibre. Each shown route SHALL be drawn as a line through its places in order, in the route's own colour, with numbered markers in the same colour. Journeys SHALL be drawn as solid lines and gaps without a journey as dashed lines. When shown routes share a segment, each SHALL stay visible. The map SHALL fit all shown routes when the selection changes.

#### Scenario: Two routes shown
- **WHEN** the user shows two routes
- **THEN** both are drawn, each in its own colour with its own markers

### Requirement: Toggling routes
The route list SHALL be shown over the map. Each route SHALL have a toggle, and any number of routes SHALL be shown at once. The list SHALL offer Show all and Hide all. By default the Booked route is shown, else the first derived route in the list (most places, then cheapest), else the Planned order route. The shown routes SHALL be remembered on the device for that board or trip.

#### Scenario: Remembered selection
- **WHEN** the user shows a second route and reloads the page
- **THEN** both routes are still shown

#### Scenario: Phone
- **WHEN** the screen is 390px wide
- **THEN** the list is a sheet at the bottom of the map and the map stays usable above it

### Requirement: Coordinates without a geocoding service
Place coordinates SHALL come from the bundled place data, using a place's airport code when it has one and otherwise its name. Working out and drawing routes SHALL NOT send place names to any service. Places that cannot be found SHALL be listed as "Not on the map", and routes through them SHALL be drawn joining the places before and after.

#### Scenario: Unknown place
- **WHEN** a board place is named "Our cabin"
- **THEN** it is listed as "Not on the map" and the rest of its routes are drawn

### Requirement: Map tiles without a key
The map SHALL use a tile style that needs no API key, by default OpenFreeMap, and SHALL show the style's attribution. If the style cannot be loaded, the routes, markers and list SHALL still be shown.

#### Scenario: Offline
- **WHEN** the map style cannot be loaded
- **THEN** the route list works and the shown routes are drawn on a plain background
