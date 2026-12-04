# Spec Delta

## Purpose

Lets a visitor collect accommodations they are considering by pasting their links, grouped by the booking platform each comes from, with a name, price and notes they type themselves, kept on the device between visits.

## ADDED Requirements

### Requirement: Paste accommodation links
The search page SHALL show a text input to the left of the accommodation search form (stacked above it on narrow screens). Pasting or submitting text SHALL add the first `http`/`https` link found in it to the saved list, exactly as written, so share messages with extra text around the link work. Trailing sentence punctuation SHALL not be part of the link. Text with no such link SHALL be rejected, and a link already in the list SHALL not be added twice. The app SHALL not fetch the link.

#### Scenario: Pasting a link
- **WHEN** the visitor pastes `https://www.airbnb.com/rooms/12345` into the input
- **THEN** the link appears in the list under "Airbnb", and the input is cleared

#### Scenario: Pasting a share message
- **WHEN** the visitor pastes "Check out this place in Berlin I found on Expedia. https://expe.onelink.me/hnLd/odwgebmk"
- **THEN** `https://expe.onelink.me/hnLd/odwgebmk` is added under "Expedia", and the input is cleared

#### Scenario: Invalid link
- **WHEN** the visitor submits text that contains no http or https link
- **THEN** nothing is added, and an error appears under the input

#### Scenario: Duplicate link
- **WHEN** the visitor adds a link that is already in the list
- **THEN** it is not added twice, and the input shows that it is already saved

### Requirement: Grouped by platform
Saved links SHALL be shown in groups, one per platform, headed by the platform's name and the number of links in it. Known platforms SHALL be recognised on any country domain and on their share-link hosts (e.g. `airbnb.co.uk` and `abnb.me` are "Airbnb"); other sites SHALL be grouped by host name without `www.`. The group added to most recently SHALL come first, and a group SHALL disappear when its last link is removed.

#### Scenario: Links from several sites
- **WHEN** the visitor saves an `airbnb.com` link, a `booking.com` link and an `airbnb.co.uk` link
- **THEN** the list shows an "Airbnb" group with 2 links above a "Booking.com" group with 1

### Requirement: Link entries
Each entry SHALL show its name as a link to the saved URL that opens in a new tab with no opener and no referrer. Without a name, the link text SHALL be the URL's host and path. The entry SHALL also show its price and notes when set.

#### Scenario: Entry without a name
- **WHEN** the visitor saves `https://www.airbnb.com/rooms/12345?check_in=2027-05-01`
- **THEN** the entry reads "airbnb.com/rooms/12345" and links to the full URL in a new tab

### Requirement: Name, price, dates and notes by hand
Each entry SHALL let the visitor set or change a name, a price (an amount, a currency defaulting to the one in Settings, and a toggle for whether it is per night or for the whole stay, defaulting to per night), check-in and check-out dates, and notes, and save them. Every field SHALL show a placeholder example. A check-out that isn't after check-in SHALL be dropped.

#### Scenario: Filling in details
- **WHEN** the visitor edits an entry and enters "Hotel Somewhere", 95 and "Near the beach", with USD set in Settings
- **THEN** the entry shows "Hotel Somewhere", "$95 / night" and the note, and its name links to the saved URL

### Requirement: Price per night and in total
When an entry has both dates, it SHALL show both the price per night and the total for the stay, working out the one not entered from the number of nights. Without both dates it SHALL show only the price as entered, labelled per night or total.

#### Scenario: Total entered
- **WHEN** an entry for 4 nights has a total of $400
- **THEN** it shows "$100 / night" and "$400 total"

#### Scenario: Per night entered
- **WHEN** an entry for 4 nights has $120 per night
- **THEN** it shows "$120 / night" and "$480 total"

### Requirement: Price in the user's currency
An entry's prices SHALL be shown in the currency set in Settings. A price entered in another currency SHALL be converted with the app's exchange rates and shown as approximate, with the price as entered on the line below.

#### Scenario: Price in euros, Settings in dollars
- **WHEN** the visitor enters 100 EUR per night and the rate is 0.93 EUR per USD
- **THEN** the entry shows "≈ $108 / night" and "Entered as €100 / night"

### Requirement: Dates from the search form
A new link SHALL start with the check-in and check-out dates chosen in the accommodation search form at the moment it is added (only those that are valid). Changing the form afterwards SHALL not change dates already saved. When an entry without dates is edited, its date fields SHALL start with the form's current dates. The entry SHALL show its dates as a range with the number of nights.

#### Scenario: Adding a link while searching for dates
- **WHEN** the form has 10 March to 14 March and the visitor pastes a link
- **THEN** the entry shows "10–14 Mar" with "4 nights", and still does after the form's dates change

### Requirement: Saved on the device
The saved list SHALL be kept on the device and restored on the next visit to the search page. Each entry SHALL have a remove button.

#### Scenario: Reloading the page
- **WHEN** the visitor has saved two links with names and prices and reloads `/search`
- **THEN** both are shown again in their groups with their details

#### Scenario: Removing an entry
- **WHEN** the visitor removes an entry
- **THEN** it disappears from the list and does not come back after a reload
