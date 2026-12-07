# Spec Delta

## Purpose

Makes research the centre of the app. Users collect links and notes into boards that hold an open travel question, compare candidate places side by side, sort loose saves from an inbox, and turn a board into a trip once it has an answer.

## ADDED Requirements

### Requirement: Boards
A user SHALL be able to create a board with a name. A board MAY also have a description, number of travellers, number of nights, budget per person with currency, a starting point, and a colour. Boards SHALL be editable and deletable. Deleting a board SHALL ask for confirmation, SHALL move its items to the Inbox, and SHALL NOT delete any trip.

#### Scenario: Creating a board
- **WHEN** the user creates a board named "Where to in May?" with 4 travellers and 4 nights
- **THEN** the board is listed in the Library and the navigation, and opens on its own page

#### Scenario: Deleting a board keeps its items
- **WHEN** the user deletes a board that has 3 items
- **THEN** the board is gone and the 3 items are in the Inbox

### Requirement: Places on a board
A board SHALL have zero or more places, each with a name, in the order they were added. Places SHALL be renamable, reorderable and removable. Removing a place SHALL move its items to "No place" on the same board. The user SHALL be able to mark one place as leading, or none.

#### Scenario: Leading place
- **WHEN** the user marks Lisbon as leading on a board with Lisbon, Porto and Seville
- **THEN** Lisbon is labelled Leading in both board views and on the board's Library card

### Requirement: Items on boards
A saved item SHALL have at most one board and, on that board, at most one place. An item with no board SHALL be in the Inbox. Items linked to a trip by `add-trip-research` SHALL keep that link. The user SHALL be able to move an item to another board, to another place, or to the Inbox.

#### Scenario: Moving between places
- **WHEN** the user moves an item from Porto to Lisbon
- **THEN** it shows in the Lisbon column and the Lisbon and Porto summaries update

### Requirement: Place matching
When an item is saved to a board that has places and no place is chosen, the item SHALL be put in the place whose name appears, ignoring case and accents, in the item's URL or name, when exactly one place matches. Otherwise it SHALL have no place.

#### Scenario: One match
- **WHEN** a link containing `/porto/` is saved to a board with places Lisbon, Porto and Seville
- **THEN** the item is in Porto

#### Scenario: No single match
- **WHEN** a link mentions both Lisbon and Porto
- **THEN** the item has no place

### Requirement: Library
The home page SHALL be the Library. It SHALL show a save box, the user's boards, and items saved across all boards and the Inbox, newest first, with filter chips for each kind present. The save box SHALL accept a link, text with a link, or plain text as on the trip Research tab, and SHALL save to the board chosen in its picker, which SHALL default to the Inbox. Each board card SHALL show its name, its places (up to 3, then a count), its item counts by kind, and its leading place with that place's estimate when it has one.

#### Scenario: Saving to the Inbox
- **WHEN** the user pastes a link in the Library save box without choosing a board
- **THEN** the item is saved with no board and shows in Recently saved marked as Inbox

#### Scenario: First visit
- **WHEN** a user with no boards and no items opens the app
- **THEN** the Library shows the save box and an invitation to create a first board

### Requirement: Trips list moves
The list of trips SHALL be at `/trips`, unchanged apart from its address. The navigation SHALL list Library, Inbox, Boards, Trips, Search and Settings.

#### Scenario: Old bookmark
- **WHEN** a user opens `/`
- **THEN** the Library is shown, and Trips in the navigation opens the trips list

### Requirement: Inbox
The Inbox page SHALL list items with no board, newest first. Each item SHALL have a board picker. Choosing a board SHALL move the item to that board, applying place matching. The Inbox count SHALL be shown in the navigation when it is not zero.

#### Scenario: Sorting an item
- **WHEN** the user picks "Where to in May?" for an Inbox item whose URL contains "seville"
- **THEN** the item leaves the Inbox and shows in that board's Seville column

### Requirement: Columns view
A board page SHALL have a Columns view with one column per place in place order, and a "No place" column when any item has no place. Each column SHALL list its items grouped by kind in the order of the trip Research tab, with the same sorting and Cheapest marks. Each place column SHALL start with a summary: estimate per person, cheapest flight total per person, cheapest stay per night, and number of items. A board with no places SHALL show its items as on the trip Research tab.

#### Scenario: Summary
- **WHEN** Porto has flights at €58 and €64 per person in each direction and stays at €116 and €140 per night, on a board with 4 travellers and 4 nights
- **THEN** the Porto summary shows cheapest flights €122, cheapest stay €116 per night, and an estimate of €238 per person

### Requirement: Estimate per place
A place's estimate per person SHALL be the cheapest flight or train there plus the cheapest back, plus the cheapest stay for the board's nights divided by its travellers, plus every shortlisted activity's per-person price, all converted to the user's currency. Each part SHALL use shortlisted or booked items when the place has any of that kind and all items otherwise. When the board has no nights or travellers set, the stay part SHALL be left out and the summary SHALL say so. The estimate SHALL be labelled as an estimate.

#### Scenario: Missing board details
- **WHEN** a board has no nights set
- **THEN** each place estimate leaves out stays and shows "set nights to include stays"

### Requirement: Compare view
A board page SHALL have a Compare view showing one column per place with the same summary figures as rows, the leading place labelled, and the lowest estimate marked Cheapest (ties all marked). On narrow screens the table SHALL scroll sideways inside its box.

#### Scenario: Switching views
- **WHEN** the user selects Compare on a board with three places
- **THEN** a table with three place columns is shown, and selecting Columns brings the columns back

### Requirement: Item panel
Selecting an item on a board page SHALL open a side panel (a sheet on narrow screens) with the item's details, its status, notes, open-link action, board and place pickers, and edit and delete actions.

#### Scenario: Editing from the panel
- **WHEN** the user changes an item's price in the panel
- **THEN** the item, its column summary and the Compare view show the new price

### Requirement: Plan as a trip
A board SHALL offer "Plan as a trip", and each place SHALL offer "Plan <place> as a trip". It SHALL create a trip named after the board (or "<board> — <place>"), starting on the earliest start date among the place's shortlisted and booked items (or none), with the board's starting point, and one stop named after the place when a place was chosen. The board SHALL be linked to the new trip. The place's shortlisted and booked items (or the board's, with no place) SHALL be linked to the trip. The user SHALL then be taken to the trip's Research tab. A board linked to a trip SHALL show a link to it instead of the action.

#### Scenario: Planning Lisbon
- **WHEN** the user chooses "Plan Lisbon as a trip" on "Where to in May?", where Lisbon has 3 shortlisted items starting 12 May and 2 ideas
- **THEN** a trip "Where to in May? — Lisbon" starting 12 May with a stop Lisbon is created, the 3 shortlisted items show in its Research tab, and the 2 ideas stay only on the board

### Requirement: Search in a board
A board page SHALL have a Search view with the accommodation search, one place at a time: the leading place (or the first) by default, the place's name as the destination and the board's travellers as adults. A board's search dates SHALL be kept apart from those of /search and of other boards. A link saved from the Search view SHALL go into the chosen place and, when the search has valid dates, take them as its start and end dates.

#### Scenario: Saving a found stay
- **WHEN** the user searches Lisbon on "Where to in March?" with 10–14 March and pastes an Airbnb link into the search's save bar
- **THEN** the link is saved to the Lisbon column as a stay from 10 to 14 March

### Requirement: New board from a search
The /search page SHALL offer "New board from this search", opening the new board form with the destination as name and place, the guests (adults and children) as travellers and the active dates' nights. When there are saved stays, the form SHALL offer to copy them, ticked by default, into the board's place as stay ideas with their prices, dates and notes. The saved stays on /search SHALL be left as they are.

#### Scenario: Starting a board from a search
- **WHEN** the user searching Lisbon for 3 adults and 1 child, 4 nights, with 2 saved stays, creates a board from the search
- **THEN** a board "Lisbon" for 4 travellers and 4 nights opens with both stays in its Lisbon column

### Requirement: Boards for existing trips
On first start after this change, every trip that has saved items and no linked board SHALL get a board with the trip's name, linked to the trip, holding those items. This SHALL happen once and SHALL NOT change the items' trip links.

#### Scenario: Upgrading
- **WHEN** a user upgrades with a trip "Lisbon with the crew" that has 11 saved items
- **THEN** a board "Lisbon with the crew" with those 11 items is in the Library, and the trip's Research tab still shows them

### Requirement: Boards in export, import and sharing
Boards SHALL be included in the full export and restored by import. A board SHALL have a share link holding the board and its items. Opening it SHALL add a copy of the board with new ids, without its trip link. Files and links made before this change SHALL still import.

#### Scenario: Opening a shared board
- **WHEN** a friend opens a shared board link
- **THEN** the board and its places and items are added to their Library, and no trip is created
