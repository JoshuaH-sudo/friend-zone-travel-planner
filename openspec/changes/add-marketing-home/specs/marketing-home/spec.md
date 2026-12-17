# Spec Delta

## Purpose

A public marketing page at the site root that explains Corgi Trip to new visitors and sends them into the app.

## ADDED Requirements

### Requirement: Marketing page at the root
The page at `/` SHALL be a marketing page for Corgi Trip. It SHALL render on the server without opening the local database and SHALL NOT show the app's navigation. It SHALL have its own title and description for search engines and link previews.

#### Scenario: First visit
- **WHEN** a visitor opens `/`
- **THEN** they see the marketing page with the Corgi Trip logo, a headline and a call to action, and no app sidebar or bottom bar

### Requirement: Calls to action
The marketing page SHALL have a call to action to start using the app in the hero at the top and in a closing section at the bottom. Both SHALL open `/app`. The top bar SHALL also have an "Open the app" link to `/app`.

#### Scenario: Hero call to action
- **WHEN** the visitor selects the hero's "Start planning" button
- **THEN** the Library opens at `/app`

#### Scenario: Closing call to action
- **WHEN** the visitor scrolls to the end of the page and selects "Start planning"
- **THEN** the Library opens at `/app`

### Requirement: Page sections
The marketing page SHALL include, in order: a top bar with links to the Features, How it works and FAQ sections; a hero; a strip stating that the app is free, needs no account and keeps data on the device; a features section; a three-step "How it works" section; an illustrated product preview; a FAQ; a closing call to action; and the site footer with links into the app, Support, Contact and the legal pages, and the copyright line. It SHALL NOT show testimonials, customer logos or usage numbers.

#### Scenario: Section links
- **WHEN** the visitor selects "FAQ" in the top bar
- **THEN** the page scrolls to the FAQ section

#### Scenario: FAQ without JavaScript
- **WHEN** the visitor opens a FAQ question
- **THEN** its answer is shown, and this works with JavaScript disabled

### Requirement: Corgi artwork
The marketing page SHALL be decorated with corgi illustrations and decorations drawn in the brand palette. Illustrations SHALL stay legible in light and dark themes. Decorative artwork SHALL be hidden from assistive technology; meaningful artwork SHALL have a text alternative. Animation SHALL stop when the visitor prefers reduced motion.

#### Scenario: Dark theme
- **WHEN** the visitor's system uses a dark theme
- **THEN** the page and its artwork use the dark brand colours and the artwork's outlines remain visible

### Requirement: Responsive and translated
The marketing page SHALL work from 360px to wide desktop widths without horizontal scrolling, and its copy SHALL be available in English and German, following the visitor's locale as the app does.

#### Scenario: Phone width
- **WHEN** the page is shown 390px wide
- **THEN** the sections stack in one column and the page does not scroll sideways

#### Scenario: German
- **WHEN** a visitor whose browser prefers German opens `/`
- **THEN** the marketing copy is in German
