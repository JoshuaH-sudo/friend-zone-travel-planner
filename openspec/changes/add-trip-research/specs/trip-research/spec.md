# Spec Delta

## Purpose

Lets a user collect the options they are considering for a trip (stays, flights, trains, activities, other links and notes) in one place on the trip, see which are cheapest, track which they have shortlisted or booked, and turn a chosen stay or journey into an itinerary booking without retyping it.

## ADDED Requirements

### Requirement: Research tab
The trip page SHALL have a Research tab between Overview and Itinerary. Its label SHALL show the number of saved items in the trip when there are any. With no saved items, the tab SHALL show the paste bar and a short explanation of what can be saved.

#### Scenario: Empty trip
- **WHEN** a user opens the Research tab of a trip with no saved items
- **THEN** the paste bar and an empty-state message are shown, and the tab label has no count

#### Scenario: Count in the tab label
- **WHEN** a trip has 5 saved items
- **THEN** the Research tab label shows 5

### Requirement: Saving from the paste bar
The paste bar SHALL accept a link, any text containing a link, or plain text. When the input contains an http(s) link, the first link SHALL be saved as a new item with its platform read from the host. When it contains no link, the text SHALL be saved as a note. New items SHALL start with status Idea and SHALL be added to the trip being viewed. The paste bar SHALL be cleared after saving. Empty input SHALL save nothing.

#### Scenario: Pasting a share message
- **WHEN** the user pastes "Look at this place https://www.airbnb.com/rooms/123 !" and saves
- **THEN** an item is saved with the URL `https://www.airbnb.com/rooms/123`, platform Airbnb, kind Stay and status Idea

#### Scenario: Plain text becomes a note
- **WHEN** the user types "Need 2 bathrooms" and saves
- **THEN** a note item with that text is saved and shown under Notes

### Requirement: Kind detection
A new link item SHALL get a kind from its host: Stay for accommodation platforms (the platforms the saved stays feature already recognises), Flight for flight search and airline sites, Train for rail sites, Activity for tour and activity sites, and Link for anything else. The user SHALL be able to change an item's kind in the edit form.

#### Scenario: Flight site
- **WHEN** the user saves a link to `https://www.skyscanner.de/transport/flights/ber/lis/`
- **THEN** the item's kind is Flight

#### Scenario: Unknown site
- **WHEN** the user saves a link to `https://example-blog.com/lisbon-guide`
- **THEN** the item's kind is Link and its platform is `example-blog.com`

#### Scenario: Changing the kind
- **WHEN** the user edits a Link item and sets its kind to Activity
- **THEN** the item moves to the Activities section

### Requirement: Item details
Each item SHALL have an editable name, notes, and, except for notes, an optional price with currency and a basis of per night, per person or total, and optional dates (check-in and check-out for stays; departure and optional arrival date and time for flights and trains; a single date for activities). An item without a name SHALL show its platform and the link's path instead.

#### Scenario: Editing a stay
- **WHEN** the user sets a stay's name to "Casa do Largo", price 142 EUR per night, and dates 12–16 May
- **THEN** the item shows "Casa do Largo", €142 per night and €568 in total

### Requirement: Sections, filters and sorting
Items SHALL be shown in sections in this order: Stays, Flights, Trains, Activities, Links, Notes. Empty sections SHALL be hidden. Filter chips SHALL be shown for All and for each non-empty kind, with counts. Within a section, items SHALL be sorted by price converted to the user's currency, cheapest first (for stays, by total for the stay), with unpriced items last in the order they were added.

#### Scenario: Filtering
- **WHEN** a trip has 3 stays and 2 flights and the user selects the Flights chip
- **THEN** only the Flights section is shown

#### Scenario: Mixed currencies
- **WHEN** one stay costs €400 in total and another costs 300 GBP in total, and the user's currency is EUR
- **THEN** the stays are ordered by their totals converted to EUR

### Requirement: Cheapest mark
In each section with two or more priced items that are not Booked, the cheapest of those items SHALL be marked "Cheapest". When two items tie, both SHALL be marked.

#### Scenario: One priced item
- **WHEN** a section has one priced and two unpriced items
- **THEN** no item is marked Cheapest

### Requirement: Status
Each item SHALL have a status of Idea, Shortlisted or Booked, shown on the item and changeable from it. Notes SHALL have no status.

#### Scenario: Shortlisting
- **WHEN** the user sets an Idea item to Shortlisted
- **THEN** the item shows Shortlisted and keeps its place in the sort order

### Requirement: Mark as booked
For a stay, flight or train item, setting the status to Booked SHALL open the existing accommodation or transport form, for a stop the user chooses, filled in with the item's name, price, currency and dates. Saving the form SHALL create the record, set the item to Booked and keep a reference to the record. Cancelling SHALL leave the item's status unchanged. A Booked item whose record is later deleted SHALL return to Shortlisted. For other kinds, Booked SHALL only change the status.

#### Scenario: Booking a stay
- **WHEN** the user marks the stay "Casa do Largo" (€142 per night, 12–16 May) as booked and picks the stop Lisbon
- **THEN** the accommodation form opens with that name, €568 total, and check-in 12 May and check-out 16 May, and saving it adds the accommodation to Lisbon and shows the item as Booked

#### Scenario: Cancelling
- **WHEN** the user marks an item as booked and then cancels the form
- **THEN** no accommodation is created and the item keeps its previous status

#### Scenario: Trip with no stops
- **WHEN** the trip has no stops and the user marks a stay as booked
- **THEN** the dialog asks for a new stop name and creates the stop with the booking

### Requirement: Estimate total
The Research tab SHALL show an estimate: for each kind, the cheapest Shortlisted item, plus every Booked item, converted to the user's currency, shown for the whole group and per person. It SHALL be labelled as an estimate and SHALL say how many items it includes.

#### Scenario: Shortlist and booking
- **WHEN** a booked flight costs €356 and the shortlisted stays cost €568 and €660 in total
- **THEN** the estimate is €924, made of 2 items

### Requirement: Opening and deleting
Each link item SHALL have an action that opens its URL in a new tab with `rel="noopener noreferrer"`. Deleting an item SHALL ask for confirmation and SHALL NOT delete any booking record linked to it.

#### Scenario: Deleting a booked item
- **WHEN** the user deletes a Booked item linked to an accommodation
- **THEN** the item is removed and the accommodation stays in the itinerary

### Requirement: Export, import and sharing
Saved items SHALL be included in the full data export and restored by import. The trip share link SHALL include the trip's saved items. Data exported or shared before this change SHALL still import, with no saved items.

#### Scenario: Old share link
- **WHEN** a user opens a share link made before this change
- **THEN** the trip imports and its Research tab is empty

### Requirement: Nothing is fetched
Saving or showing an item SHALL NOT request the linked page or any other service. Everything shown comes from the link itself and what the user typed.

#### Scenario: Offline save
- **WHEN** the device is offline and the user pastes a link
- **THEN** the item is saved and shown with its platform and kind
