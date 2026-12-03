# Spec Delta

## Purpose

Lets a visitor collect accommodations they are considering by pasting their links, and see each one as a preview card with its name, price and address, kept on the device between visits.

## ADDED Requirements

### Requirement: Paste accommodation links
The search page SHALL show a text input to the left of the accommodation search form (stacked above it on narrow screens). Pasting or submitting text SHALL add the first `http`/`https` link found in it to the saved list, so share messages with extra text around the link work. Trailing sentence punctuation SHALL not be part of the link. Text with no such link SHALL be rejected, and a link already in the list SHALL not be added twice.

#### Scenario: Pasting a link
- **WHEN** the visitor pastes `https://www.airbnb.com/rooms/12345` into the input
- **THEN** a preview card for that link appears below the input, and the input is cleared

#### Scenario: Pasting a share message
- **WHEN** the visitor pastes "Check out this place in Berlin I found on Expedia. https://expe.onelink.me/hnLd/odwgebmk"
- **THEN** a card is added for `https://expe.onelink.me/hnLd/odwgebmk`, and the input is cleared

#### Scenario: Invalid link
- **WHEN** the visitor submits text that contains no http or https link
- **THEN** no card is added, and an error appears under the input

#### Scenario: Duplicate link
- **WHEN** the visitor adds a link that is already in the list
- **THEN** no second card is added, and the input shows that it is already saved

### Requirement: Preview card content
Each card SHALL show the accommodation's name, price and address, plus the site's host name. The name SHALL be a link to the pasted URL that opens in a new tab with no opener and no referrer. When the name is unknown, the card SHALL use the host name as the link text.

#### Scenario: Details found
- **WHEN** the page publishes a name, price and address
- **THEN** the card shows all three, and the name links to the pasted URL in a new tab

#### Scenario: Details missing
- **WHEN** the page cannot be read or publishes none of the details
- **THEN** the card links the host name to the pasted URL and says the details could not be read

### Requirement: Open Graph preview on the card
When the page publishes a share image (`og:image`, or a schema.org `image`) or a description (`og:description`), the card SHALL show the image across its top and the description under the name, cut to two lines. Only http(s) images SHALL be shown, loaded without sending a referrer, and an image that fails to load SHALL be hidden.

#### Scenario: Page with an Open Graph image and description
- **WHEN** the page publishes `og:image` and `og:description`
- **THEN** the card shows that image above the name and the description below it

#### Scenario: Broken image
- **WHEN** the published image fails to load
- **THEN** the card is shown without an image

### Requirement: Read details from the page
The app's server SHALL fetch a pasted link once when it is added and read its published metadata (structured data such as schema.org Hotel, LodgingBusiness or Product, and Open Graph tags) for the name, address and price. While it loads, the card SHALL show a loading state.

#### Scenario: Page with structured data
- **WHEN** the page includes schema.org data with a name, a postal address and a price or price range
- **THEN** the card shows that name, the address as one line, and the price

### Requirement: Details from the link itself
When the page can't be read, or leaves fields out, the server SHALL fill them from the final URL after redirects, where the site puts them there: the hotel name, nightly price and destination on Expedia Group hotel pages, and the hotel name on Booking.com hotel pages. The card SHALL show the site's brand name (e.g. "Expedia") rather than a bare host name.

#### Scenario: Expedia share link
- **WHEN** the visitor pastes an Expedia share link that redirects to `/Berlin-Hotels-The-Dean-Berlin.h123992490.Hotel-Information?…&top_dp=123&top_cur=USD&destination=Berlin%2C+Germany`, and Expedia refuses to serve the page
- **THEN** the card shows "The Dean Berlin", "$123" and "Berlin, Germany", with site name "Expedia"

### Requirement: Server fetch is restricted
The server SHALL only fetch public `http`/`https` addresses. It SHALL refuse hosts that resolve to private, loopback or link-local addresses, follow at most 3 redirects (checking each), stop after 10 seconds, and read at most 2 MB of the response.

#### Scenario: Private address
- **WHEN** the pasted link points to `http://localhost:3000/` or a private network address
- **THEN** the server refuses to fetch it, and the card says the details could not be read

### Requirement: Edit details by hand
Each card SHALL let the visitor edit the name, price and address. Edited values SHALL replace the fetched ones and be saved.

#### Scenario: Filling in a missing price
- **WHEN** the visitor edits a card and enters "€120 / night" as the price
- **THEN** the card shows "€120 / night" as its price, including after the page is reloaded

### Requirement: Saved on the device
The saved list SHALL be kept on the device and restored on the next visit to the search page. Each card SHALL have a remove button. Restored cards SHALL not be fetched again.

#### Scenario: Reloading the page
- **WHEN** the visitor has saved two links and reloads `/search`
- **THEN** both cards are shown again with their details, and no new fetch is made

#### Scenario: Removing a card
- **WHEN** the visitor removes a card
- **THEN** it disappears from the list and does not come back after a reload
