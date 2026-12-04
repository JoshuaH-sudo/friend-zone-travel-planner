# Spec Delta

## Purpose

Lets a visitor keep several candidate date ranges on the search page, open each provider's results for each range, and compare the stays they saved across those ranges to decide which dates work best.

## ADDED Requirements

### Requirement: Date options
The accommodation search form SHALL hold a list of date options, each a check-in and check-out range, with exactly one option active at a time. The dates field SHALL show and edit the active option. The list SHALL start with one empty option.

#### Scenario: First load
- **WHEN** a visitor opens `/search` for the first time
- **THEN** the dates field is empty and no date option chips are shown

#### Scenario: Dates field edits the active option
- **WHEN** two options exist and the second is active, and the visitor picks 17 to 21 March
- **THEN** the second option becomes 17–21 Mar and the first option is unchanged

### Requirement: Adding date options
Once the active option has valid dates, the form SHALL offer an "Add dates" action. It SHALL add an empty option, make it active and clear the dates field. There SHALL be at most 4 options. When the limit is reached, the action SHALL be unavailable.

#### Scenario: Adding a second option
- **WHEN** the active option is 10–14 Mar and the visitor chooses "Add dates"
- **THEN** a second option is added and made active, the dates field is empty, and a chip for 10–14 Mar is still shown

#### Scenario: Add is unavailable until dates are chosen
- **WHEN** the active option has no check-out date yet
- **THEN** the "Add dates" action is not offered

#### Scenario: Limit of four
- **WHEN** four options exist
- **THEN** the "Add dates" action is not offered

### Requirement: Date option chips
When there are two or more options, the form SHALL show one chip per option with its range and number of nights, in the order the options were added. An option without valid dates SHALL show as "New dates". The active chip SHALL be marked. Selecting a chip SHALL make that option active. Each chip SHALL have a remove button. Removing the active option SHALL make the option before it active (or the first one).

#### Scenario: Switching options
- **WHEN** chips show 10–14 Mar and 17–21 Mar, and the visitor selects 10–14 Mar
- **THEN** that chip is marked active and the dates field shows 10–14 Mar

#### Scenario: Removing down to one option
- **WHEN** two options exist and the visitor removes one
- **THEN** the remaining option is active and the chips are no longer shown

### Requirement: Duplicate date options
An option whose dates are the same as an earlier option SHALL show an error on the dates field. It SHALL be left out of the link grid and the comparison until its dates change.

#### Scenario: Picking dates that already exist
- **WHEN** an option for 10–14 Mar exists and the visitor picks 10 to 14 March for a new option
- **THEN** the dates field shows an error saying these dates are already an option

### Requirement: Date options kept on the device
The date options and which one is active SHALL be kept on the device and restored on the next visit to the search page.

#### Scenario: Reloading with options
- **WHEN** the visitor has options 10–14 Mar and 17–21 Mar, with the second active, and reloads `/search`
- **THEN** both chips are shown again, the second is active, and the dates field shows 17–21 Mar

### Requirement: Provider links per date option
When two or more options have valid, distinct dates, the page SHALL show one link per provider for each such option. Each link SHALL carry that option's dates and every other valid form value. Provider order, favourites and removed providers SHALL be the same as for the single list. With fewer than two such options, the links SHALL be shown as one list for the active option, as before.

#### Scenario: Two options give two links per provider
- **WHEN** the options are 10–14 Mar and 17–21 Mar and the destination is Lisbon
- **THEN** each provider has a link with `checkin=2027-03-10`-style dates for 10–14 Mar and another for 17–21 Mar, and both carry Lisbon

#### Scenario: Removed provider stays removed
- **WHEN** the visitor has removed Airbnb and there are two options
- **THEN** no Airbnb link is shown for either option

### Requirement: Links layout by screen width
On wide screens, links per option SHALL be shown as a grid with providers as rows and options as columns. Each column heading SHALL show the range and nights. On narrow screens, they SHALL be shown as tabs, one per option, with the provider list for the selected tab. Selecting a tab SHALL also make that option active.

#### Scenario: Wide screen
- **WHEN** the window is at least 1024px wide and there are three options with valid dates
- **THEN** the links show as a grid with three date columns

#### Scenario: Narrow screen
- **WHEN** the window is 390px wide and there are two options with valid dates
- **THEN** two tabs are shown, and only the selected tab's links are visible

### Requirement: New saved links use the active option
A newly saved link SHALL start with the active option's dates, if they are valid.

#### Scenario: Saving while the second option is active
- **WHEN** options are 10–14 Mar and 17–21 Mar, the second is active, and the visitor pastes a link
- **THEN** the new entry's dates are 17–21 Mar

### Requirement: Group saved stays by dates
The saved stays panel SHALL offer a "Group by" choice of Platform (the default) or Dates. Grouping by dates SHALL show one group for each distinct date range among the saved stays, whether or not it is a date option, headed by the range and nights. Groups SHALL be ordered earliest check-in first, with stays without dates last in a "No dates" group. The choice SHALL be kept on the device.

#### Scenario: Grouping by dates
- **WHEN** stays are saved for 1–3 Apr, 17–21 Mar and 10–14 Mar (in that order), one has no dates, and the visitor chooses Group by Dates
- **THEN** the panel shows groups for 10–14 Mar, 17–21 Mar and 1–3 Apr, in that order, then a "No dates" group

#### Scenario: Editing a stay's dates moves it
- **WHEN** grouping by dates and the visitor edits a stay's dates from 10–14 Mar to 17–21 Mar
- **THEN** the stay moves to the 17–21 Mar group, and the 10–14 Mar group disappears if it is now empty

### Requirement: Date option comparison summary
When two or more options have valid, distinct dates, the saved stays panel SHALL show one summary card per such option. Each card SHALL show the range, number of nights, how many saved stays match it, the cheapest price per night and the cheapest total among them. Prices SHALL be in the Settings currency, converted and marked approximate as for entries. A card with no priced stays SHALL say so.

#### Scenario: Summary cards
- **WHEN** 10–14 Mar has stays at €100 and €90 per night, and 17–21 Mar has one stay at €300 total
- **THEN** the 10–14 Mar card shows 2 saved, from €90 / night and from €360 total, and the 17–21 Mar card shows 1 saved, from €75 / night and from €300 total

#### Scenario: Option with no prices
- **WHEN** an option has saved stays but none has a price
- **THEN** its card shows the count and says no prices have been added yet

### Requirement: Cheapest option marked
When at least two cards have prices, the card with the lowest per-night price SHALL be marked "Cheapest per night" and the card with the lowest total SHALL be marked "Cheapest total". These can be different cards. Tied cards SHALL all be marked.

#### Scenario: Different winners for night and total
- **WHEN** 10–14 Mar (4 nights) is from €90 / night and €360 total, and 17–22 Mar (5 nights) is from €80 / night and €400 total
- **THEN** 17–22 Mar is marked cheapest per night and 10–14 Mar is marked cheapest total

### Requirement: Selecting a summary card
Selecting a summary card SHALL make its option active.

#### Scenario: Card selects the option
- **WHEN** 10–14 Mar is active and the visitor selects the 17–21 Mar card
- **THEN** the 17–21 Mar chip is marked active and the dates field shows 17–21 Mar
