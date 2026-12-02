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
The form SHALL check each field as the visitor edits it. A non-empty destination is needed for a destination to be sent. Check-out must be later than check-in. Adults must be 1–30, children 0–10 and rooms 1–30, and each child needs an age from 0 to 17. An invalid field SHALL show an error next to it once the visitor has changed it, and SHALL be left out of the links (see Prefilled provider links).

#### Scenario: Blank destination
- **WHEN** the visitor types a destination and then clears it, or leaves only spaces
- **THEN** an error appears on the destination field, and the links carry no destination

#### Scenario: Check-out not after check-in
- **WHEN** the visitor picks a check-out date on or before the check-in date
- **THEN** an error appears on the check-out field, and the links carry neither date

#### Scenario: Missing child age
- **WHEN** the visitor sets 1 child and leaves the age empty
- **THEN** an error appears on the child age field, and the links carry no children or child ages

### Requirement: Prefilled provider links
The page SHALL show one link each for Booking.com and Airbnb as soon as it loads, with no submit step. Each link's URL SHALL carry every currently valid value: destination, check-in and check-out dates (`YYYY-MM-DD`), adults, children, and (where the provider supports them) child ages and rooms. Invalid or empty values SHALL be left out. Following a link SHALL open that provider's search for those details.

#### Scenario: Links visible on first load
- **WHEN** the visitor opens `/search` and has not typed anything
- **THEN** both provider links are already shown, carrying the default guests and rooms and no destination or dates

#### Scenario: Booking.com link carries the search
- **WHEN** the visitor enters destination "Lisbon, Portugal", check-in 2027-03-10, check-out 2027-03-14, 2 adults, 1 child aged 7, and 1 room
- **THEN** the Booking.com link points to `https://www.booking.com/searchresults.html`, with query parameters `ss=Lisbon, Portugal` (URL-encoded), `checkin=2027-03-10`, `checkout=2027-03-14`, `group_adults=2`, `group_children=1`, `age=7` and `no_rooms=1`

#### Scenario: Airbnb link carries the search
- **WHEN** the visitor enters destination "Lisbon, Portugal", check-in 2027-03-10, check-out 2027-03-14, 2 adults, and 1 child aged 7
- **THEN** the Airbnb link points to `https://www.airbnb.com/s/homes`, with the destination given only in the query, using query parameters `query=Lisbon, Portugal` (URL-encoded), `checkin=2027-03-10`, `checkout=2027-03-14`, `adults=2` and `children=1`

#### Scenario: Special characters in the destination
- **WHEN** the visitor enters a destination with spaces, accents, slashes or `&` (for example "São Paulo / Centro & Sé")
- **THEN** each link encodes the destination so the provider receives the exact text typed, and no stray query parameters are created

### Requirement: Links open safely in a new tab
Each provider link SHALL open in a new browser tab. It SHALL not give the provider page access to the app's window (no opener) and SHALL not send referrer details.

#### Scenario: Visitor follows a provider link
- **WHEN** the visitor clicks the Booking.com or Airbnb link
- **THEN** the provider's results page opens in a new tab, and the search page stays open in the original tab

### Requirement: Links stay in step with the form
Provider links SHALL update as the visitor edits the form, so they always match what the form currently shows.

#### Scenario: Visitor edits the destination
- **WHEN** the links carry "Lisbon" and the visitor changes the destination to "Porto"
- **THEN** both links carry "Porto" without any further action, and never keep pointing to "Lisbon"

### Requirement: No personal data leaves the device except through provider links
The search page SHALL not send the form values to any server run by the app, and SHALL not need an account. The values SHALL only leave the device when the visitor follows a provider link.

#### Scenario: Filling in the form
- **WHEN** the visitor fills in an accommodation search
- **THEN** no network request containing the form values is made until the visitor clicks a provider link

### Requirement: Localized and discoverable page
The search page's labels, errors and link text SHALL be available in every supported language (English and German). The page SHALL have its own title and description metadata, and SHALL be listed in the sitemap.

#### Scenario: German locale
- **WHEN** a visitor with the German locale opens `/search`
- **THEN** all form labels, validation messages and link text appear in German

#### Scenario: Sitemap entry
- **WHEN** a crawler requests `/sitemap.xml`
- **THEN** the response includes the `/search` URL
