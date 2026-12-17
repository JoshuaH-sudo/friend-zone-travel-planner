# Spec Delta

## Purpose

A footer shared by every page of the app and the marketing site, with the app's name, the main navigation links, support and contact links, and the legal documents.

## ADDED Requirements

### Requirement: Footer on every page

Every page that uses the app layout SHALL end with the site footer, on wide screens and on phones. The footer SHALL be a shared component that does not depend on the app's database or settings, so pages outside the app layout can use it.

#### Scenario: Footer on a wide screen

- **WHEN** a visitor opens `/trips` in a 1280px wide window
- **THEN** the site footer is shown at the end of the page, beside the sidebar

#### Scenario: Footer on a phone

- **WHEN** a visitor opens `/trips` in a 390px wide window and scrolls to the end
- **THEN** the site footer is shown above the bottom navigation and is not covered by it

### Requirement: Brand block

The footer SHALL show the corgi logo, the app's name, a one-line tagline and the note that data lives only on this device. The logo SHALL link to the home page.

#### Scenario: App name shown

- **WHEN** the footer is shown
- **THEN** it shows the app's name and the note "Your data lives only on this device. No account, no cloud."

### Requirement: Link columns

The footer SHALL show three columns of links: Product (Library, Inbox, Trips, Research), Support (Help & FAQ, Contact, Settings) and Legal (Terms of service, Privacy policy). Each column SHALL have a heading. On narrow screens the columns SHALL wrap into two per row.

#### Scenario: Following a footer link

- **WHEN** the visitor selects "Privacy policy" in the footer
- **THEN** the privacy policy page at `/privacy` opens

#### Scenario: Support links

- **WHEN** the visitor selects "Help & FAQ" and then "Contact" in the footer
- **THEN** `/support` and then `/contact` open

### Requirement: Bottom bar

The footer SHALL end with a bar showing "© {current year} {app name}. All rights reserved." and links to the terms of service and privacy policy.

#### Scenario: Copyright year

- **WHEN** the footer is shown in 2026
- **THEN** the bottom bar reads "© 2026 Corgi Trip. All rights reserved."

### Requirement: Footer is translated and themed

All footer text SHALL come from the message files in English and German. The footer SHALL use the brand colours and fonts in light and dark mode.

#### Scenario: German visitor

- **WHEN** the visitor's language is German
- **THEN** the column headings and links are shown in German
