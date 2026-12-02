# Spec Delta

## Purpose

Lets a visitor enter basic travel search details once and get links that open outside booking sites on results pages already filled in with those details. It needs no trip, no account and no saved data.

## ADDED Requirements

### Requirement: Standalone search page
The system SHALL provide a page at `/search`. Anyone can open it without creating or selecting a trip. The page SHALL show an accommodation search form.

#### Scenario: Visitor opens the search page with no trips
- **WHEN** a visitor with no saved trips goes to `/search`
- **THEN** the page loads and shows the accommodation search form

#### Scenario: Search page is reachable from navigation
- **WHEN** a visitor opens the header navigation on any page
- **THEN** a link to the search page is shown, and following it goes to `/search`

### Requirement: Accommodation form fields
The accommodation form SHALL have these fields: destination (free text), check-in date, check-out date, number of adults, number of children, and number of rooms. When there is at least one child, it SHALL also ask for each child's age. Defaults: 2 adults, 0 children, 1 room, and empty dates.

#### Scenario: Default values on first load
- **WHEN** the accommodation form first appears
- **THEN** adults is 2, children is 0, rooms is 1, the destination is empty, and no dates are selected

#### Scenario: Child age inputs follow the child count
- **WHEN** the visitor sets the number of children to 2
- **THEN** two child age inputs are shown, each accepting a whole number from 0 to 17

### Requirement: Accommodation form validation
The form SHALL not produce links until the input is valid. The destination must not be blank. Both dates are required, and check-out must be later than check-in. Adults must be from 1 to 30, children from 0 to 10, and rooms from 1 to 30. Each child must have an age. Each invalid field SHALL show an error message next to it.

#### Scenario: Missing destination
- **WHEN** the visitor submits the form with an empty or whitespace-only destination
- **THEN** no provider links are shown, and an error appears on the destination field

#### Scenario: Check-out not after check-in
- **WHEN** the visitor submits the form with a check-out date on or before the check-in date
- **THEN** no provider links are shown, and an error appears on the check-out field

#### Scenario: Missing child age
- **WHEN** the visitor submits the form with 1 child and no age entered
- **THEN** no provider links are shown, and an error appears on the child age field

### Requirement: Prefilled provider links
After a valid submission, the system SHALL show one link each for Booking.com and Airbnb. Each link's URL SHALL contain the submitted destination, check-in and check-out dates (`YYYY-MM-DD`), adults, children, and (where the provider supports them) child ages and rooms. Following a link SHALL open that provider's search results for those details.

#### Scenario: Booking.com link carries the search
- **WHEN** the visitor submits destination "Lisbon, Portugal", check-in 2027-03-10, check-out 2027-03-14, 2 adults, 1 child aged 7, and 1 room
- **THEN** the Booking.com link points to `https://www.booking.com/searchresults.html`, with query parameters `ss=Lisbon, Portugal` (URL-encoded), `checkin=2027-03-10`, `checkout=2027-03-14`, `group_adults=2`, `group_children=1`, `age=7` and `no_rooms=1`

#### Scenario: Airbnb link carries the search
- **WHEN** the visitor submits destination "Lisbon, Portugal", check-in 2027-03-10, check-out 2027-03-14, 2 adults, and 1 child aged 7
- **THEN** the Airbnb link points to `https://www.airbnb.com/s/<URL-encoded destination>/homes`, with query parameters `query=Lisbon, Portugal` (URL-encoded), `checkin=2027-03-10`, `checkout=2027-03-14`, `adults=2` and `children=1`

#### Scenario: Special characters in the destination
- **WHEN** the visitor submits a destination with spaces, accents, slashes or `&` (for example "São Paulo / Centro & Sé")
- **THEN** each link encodes the destination so the provider receives the exact text typed, and no stray query parameters are created

### Requirement: Links open safely in a new tab
Each provider link SHALL open in a new browser tab. It SHALL not give the provider page access to the app's window (no opener) and SHALL not send referrer details.

#### Scenario: Visitor follows a provider link
- **WHEN** the visitor clicks the Booking.com or Airbnb link
- **THEN** the provider's results page opens in a new tab, and the search page stays open in the original tab

### Requirement: Links stay in step with the form
Provider links SHALL always match the most recent valid submission. If a field is changed after links have been shown, the links SHALL not keep pointing to the earlier values without the visitor seeing it.

#### Scenario: Visitor edits the destination after generating links
- **WHEN** links have been shown for "Lisbon" and the visitor changes the destination to "Porto"
- **THEN** the links are updated to "Porto" or hidden until the form is valid and submitted again; they never stay pointing to "Lisbon" while the form shows "Porto"

### Requirement: No personal data leaves the device except through provider links
The search page SHALL not send the form values to any server run by the app, and SHALL not need an account. The values SHALL only leave the device when the visitor follows a provider link.

#### Scenario: Submitting the form
- **WHEN** the visitor submits a valid accommodation search
- **THEN** no network request containing the form values is made until the visitor clicks a provider link

### Requirement: Localized and discoverable page
The search page's labels, errors and link text SHALL be available in every supported language (English and German). The page SHALL have its own title and description metadata, and SHALL be listed in the sitemap.

#### Scenario: German locale
- **WHEN** a visitor with the German locale opens `/search`
- **THEN** all form labels, validation messages and link text appear in German

#### Scenario: Sitemap entry
- **WHEN** a crawler requests `/sitemap.xml`
- **THEN** the response includes the `/search` URL
