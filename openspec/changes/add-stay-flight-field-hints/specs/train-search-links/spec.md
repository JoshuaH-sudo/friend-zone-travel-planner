# Spec Delta

## MODIFIED Requirements

### Requirement: Field highlighting on hover
While the visitor hovers a train provider's link, or focuses it, the form SHALL show a soft tinted overlay over each field that provider's link fills in, covering the field's label and input without blocking it. The form SHALL grey out the fields the link ignores, which stay usable. Removing the hovered provider SHALL end the highlighting. When the visitor moves off, the form SHALL return to normal.

#### Scenario: Hovering Trainline
- **WHEN** the visitor hovers the Trainline link
- **THEN** From and To are overlaid, and Class, Dates, Adults, Children and Direct trains only are greyed out

#### Scenario: Leaving the link
- **WHEN** the visitor moves the pointer off the link
- **THEN** no field is overlaid or greyed out
