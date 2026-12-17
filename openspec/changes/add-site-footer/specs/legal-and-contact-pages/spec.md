# Spec Delta

## Purpose

Public pages for the terms of service, the privacy policy and contacting the team, reachable from the footer at stable top-level addresses.

## ADDED Requirements

### Requirement: Terms of service page

The app SHALL serve a terms of service page at `/terms` with a title, a last-updated date and sections covering: using the app, your content and data, third-party links and providers, affiliate links, no warranty, limitation of liability, changes to these terms, and contact.

#### Scenario: Opening the terms

- **WHEN** a visitor opens `/terms`
- **THEN** the page shows the heading "Terms of service", a last-updated date and its sections

### Requirement: Privacy policy page

The app SHALL serve a privacy policy page at `/privacy` with a title, a last-updated date and sections covering: what data the app stores and where (on the device), analytics and cookies and how to turn them off in Settings, links to third-party sites, exporting and deleting your data, children, changes to this policy, and contact.

#### Scenario: Opening the privacy policy

- **WHEN** a visitor opens `/privacy`
- **THEN** the page shows the heading "Privacy policy", a last-updated date and a section saying trip data is stored on the device

### Requirement: Placeholder notice

Until real legal text is written, the terms and privacy pages SHALL show a visible notice that the text is a placeholder and not legal advice.

#### Scenario: Notice shown

- **WHEN** a visitor opens `/terms` or `/privacy`
- **THEN** a notice near the top says the document is a placeholder

### Requirement: Contact page

The app SHALL serve a contact page at `/contact` with ways to reach the team: general support, bug reports (with what to include) and privacy requests, each as an email link, and a link to the FAQ on `/support`.

#### Scenario: Emailing support

- **WHEN** a visitor opens `/contact`
- **THEN** the page shows a "mailto:" link to the support address and a link to `/support`

### Requirement: Stable public routes

The terms, privacy and contact pages SHALL be top-level routes that do not need an account or any app data, SHALL have page titles and descriptions for search engines, and SHALL be listed in the sitemap.

#### Scenario: Sitemap

- **WHEN** a crawler reads `/sitemap.xml`
- **THEN** it lists `/terms`, `/privacy` and `/contact`
