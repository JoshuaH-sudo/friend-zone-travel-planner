# Spec Delta

## Purpose

Puts the app under `/app` so the root can be a marketing page, while keeping bookmarks and share links working.

## ADDED Requirements

### Requirement: App under /app
Every page of the app SHALL live under `/app`: the Library at `/app`, trips at `/app/trips`, the Inbox at `/app/inbox`, a board at `/app/board/<id>`, a trip at `/app/trip/<id>`, research at `/app/research`, settings at `/app/settings` and support at `/app/support`. The app's navigation, internal links and navigation after actions (creating a board or trip, planning a trip, deleting, importing) SHALL use these paths.

#### Scenario: Navigation
- **WHEN** the user selects Trips in the app navigation
- **THEN** the trips list opens at `/app/trips`

#### Scenario: Creating a board
- **WHEN** the user creates a board
- **THEN** it opens at `/app/board/<id>`

#### Scenario: Logo
- **WHEN** the user selects the logo inside the app
- **THEN** the Library opens at `/app`

### Requirement: Old addresses redirect
Requests to an app path from before this change SHALL redirect permanently to the same page under `/app`, keeping the query string: `/trips`, `/inbox`, `/research`, `/search`, `/settings`, `/support`, `/board/<id>` and `/trip/<id>`.

#### Scenario: Old trip bookmark
- **WHEN** the user opens `/trip/abc?tab=research`
- **THEN** they are redirected to `/app/trip/abc?tab=research`

#### Scenario: Old search link
- **WHEN** the user opens `/search`
- **THEN** they are redirected to `/app/research`

### Requirement: Share links
New share links SHALL point to `/app?import=<payload>`. Share links made before this change (`/?import=<payload>`) SHALL redirect to `/app?import=<payload>` and import as before. After an import the user SHALL land on the imported board or trip under `/app`.

#### Scenario: Old share link
- **WHEN** the user opens a trip share link of the form `/?import=…`
- **THEN** the import prompt shows under `/app`, and after confirming the trip opens at `/app/trip/<id>`

### Requirement: Native app opens the app
Requests to `/` with the query `native=true`, which the native app's WebView uses, SHALL redirect to `/app`, keeping the query string.

#### Scenario: Native launch
- **WHEN** the native app opens `/?native=true&theme=dark`
- **THEN** it is redirected to `/app?native=true&theme=dark` and shows the Library

### Requirement: App shell only inside the app
The local database, settings, import listener and app navigation SHALL load only on `/app` pages. Theme and locale SHALL be shared by the marketing page and the app.

#### Scenario: Theme carries over
- **WHEN** the user has chosen the dark theme in the app and opens `/`
- **THEN** the marketing page is dark

### Requirement: Search engines
The sitemap SHALL list `/` and the public `/app` pages. Robots rules SHALL allow `/` and `/app` and disallow `/app/trip/` and `/app/board/`.

#### Scenario: Sitemap
- **WHEN** a crawler reads `/sitemap.xml`
- **THEN** it lists `/` and `/app`, and no trip or board pages
