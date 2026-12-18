# Spec Delta

## MODIFIED Requirements

### Requirement: Provider links carry the details each site takes
Each train provider link SHALL include every search detail that provider accepts: Deutsche Bahn the places, outward and return dates, adults, class and direct trains only; Omio and Rome2Rio the places and outward and return dates; Google Maps the places and outward date; Trainline the places.

#### Scenario: CRT-14 example
- **WHEN** the visitor searches Berlin Hbf to Wroclaw Glowny, return, 18 to 21 Dec 2026, 1 adult, 2nd class, direct trains only
- **THEN** the Deutsche Bahn link is `https://int.bahn.de/en/buchung/fahrplan/suche#sts=true&so=Berlin%20Hbf&zo=Wroclaw%20Glowny&kl=2&r=13%3A16%3AKLASSENLOS%3A1&hd=2026-12-18T08%3A00%3A00&hza=D&rd=2026-12-21T08%3A00%3A00&rza=D&d=true`

## ADDED Requirements

### Requirement: Direct trains option
The train form SHALL have a "Direct trains only" checkbox. It SHALL be separate from the flights "Direct flights only" option.

#### Scenario: Direct trains on Deutsche Bahn
- **WHEN** the visitor ticks Direct trains only
- **THEN** the Deutsche Bahn link has `d=true`

### Requirement: Field highlighting on hover
While the visitor hovers a train provider's link, or focuses it, the form SHALL outline the fields that provider's link fills in and SHALL grey out the fields it ignores, which stay usable. Removing the hovered provider SHALL end the highlighting. When the visitor moves off, the form SHALL return to normal.

#### Scenario: Hovering Trainline
- **WHEN** the visitor hovers the Trainline link
- **THEN** From and To are outlined, and Class, Dates, Adults, Children and Direct trains only are greyed out

#### Scenario: Leaving the link
- **WHEN** the visitor moves the pointer off the link
- **THEN** no field is outlined or greyed out
