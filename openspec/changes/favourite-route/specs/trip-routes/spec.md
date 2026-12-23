# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed routes
The route list SHALL NOT include a Planned order route. On a trip with any booked accommodation or transport, a Booked route SHALL be listed: the stops that have bookings, in the order of their first booking, with their booked accommodation and transport.

#### Scenario: Board with no dated items
- **WHEN** a board has places Lisbon, Porto and Seville and no dated items
- **THEN** no route is listed and the hint to save stays and journeys with dates is shown

#### Scenario: Origin that is also a place
- **WHEN** a board has origin Berlin, places Berlin and Tokyo, and a dated flight Berlin → Tokyo
- **THEN** the only route listed is Berlin → Tokyo

### Requirement: Toggling routes
The route list SHALL be shown over the map. Each route SHALL have a toggle, and any number of routes SHALL be shown at once. The list SHALL offer Show all and Hide all. By default the favourite route is shown, else the Booked route, else the first derived route in the list (most places, then cheapest). The shown routes SHALL be remembered on the device for that board or trip.

#### Scenario: Remembered selection
- **WHEN** the user shows a second route and reloads the page
- **THEN** both routes are still shown

#### Scenario: Phone
- **WHEN** the screen is 390px wide
- **THEN** the list is a sheet at the bottom of the map and the map stays usable above it

## ADDED Requirements

### Requirement: Favourite route
Each route SHALL have a favourite button. At most one route per board or trip SHALL be the favourite: marking a route SHALL clear any other favourite, and pressing the button on the favourite SHALL clear it. The favourite SHALL be listed first and marked as the favourite. Marking a hidden route as the favourite SHALL also show it. The favourite SHALL be saved on the board or trip, and SHALL be ignored when no listed route matches it.

#### Scenario: Mark a favourite
- **WHEN** a board lists routes A then B and the user marks B as the favourite
- **THEN** B is listed first with a filled star and is shown on the map

#### Scenario: Kept after reload
- **WHEN** the user marks a route as the favourite and reloads the page
- **THEN** the same route is listed first and marked as the favourite

#### Scenario: Move the favourite
- **WHEN** route A is the favourite and the user marks route B
- **THEN** B is the favourite and A is not

#### Scenario: Clear the favourite
- **WHEN** the user presses the favourite button on the favourite route
- **THEN** no route is the favourite and the list is in its usual order

#### Scenario: Favourite route gone
- **WHEN** the favourite route's stay is deleted so the route no longer exists
- **THEN** no route is marked as the favourite and the list is in its usual order
