# Proposal

## Why

`add-trip-research` lets people collect options inside a trip. But most of the research happens **before** there is a trip: "where should we go in May?", "which weekend for Copenhagen?", "ramen places for whenever we go to Japan". Today that research has nowhere to live until the user creates a trip and picks a destination, which is the very decision the research is for.

This change makes research the centre of the app. People save links and notes into **boards**: open questions that can hold several candidate places or date ranges. A board is compared and discussed, and when it has an answer it is turned into a trip. Trips stay, but they become the end of the journey rather than the start.

Design: the "V2 — Research-first" page of the "Friend Zone travel — research hub redesign" canvas (Library, Board, Board on a phone, Quick save).

## What Changes

- **Boards.** A board has a name, optional details (travellers, nights, budget per person, starting point) and optional **places**: named groups such as Lisbon, Porto and Seville. A board can be pinned as **leading** on one place. A board can be linked to a trip.
- **Saved items belong to boards.** An item has an optional board and an optional place within it. An item with no board is in the **Inbox**. Items keep the trip link `add-trip-research` gave them, so a trip's Research tab keeps working.
- **Library home.** `/` becomes the Library: a save box (link or note, with a board picker defaulting to Inbox), the user's boards as cards, and recently saved items across all boards with kind filters. The trips list moves to `/trips`. The main navigation becomes Library, Inbox, Boards, Trips, Search, Settings.
- **Board page** at `/board/[boardId]` with two views:
  - **Columns**: one column per place (plus "No place" when needed). Each column has a summary: estimate per person, cheapest flights, cheapest stay and item count. Items can be moved between places.
  - **Compare**: the same summaries as a table, one column per place, cheapest estimate marked.
  - A side panel shows the selected item, using the existing item form.
- **Place matching.** When an item is saved to a board with places, it is put in the place whose name appears in the link or name, if exactly one matches. The user can change it.
- **Inbox** at `/inbox`: items with no board, each with a board picker to sort it.
- **Plan as a trip.** From a board (or one of its places), the user creates a trip: named after the board or place, starting on the earliest date among its shortlisted items, with one stop for the place. The board is linked to the trip, and its shortlisted and booked items for that place are linked to the trip too, so they show up in the trip's Research tab ready for "Mark as booked".
- **Existing trips get a board.** On upgrade, each trip that has saved items gets a board with the trip's name, linked to the trip, and its items are put on it.
- Boards are included in export/import, and a board can be shared as a link like a trip.

## Capabilities

### New Capabilities
- `research-boards`: Boards with places, the Library, the Inbox, the board page's Columns and Compare views, place matching, planning a board as a trip, and boards in export, import and sharing.

### Modified Capabilities
<!-- `trip-research` is still in the unarchived change `add-trip-research`, not in openspec/specs/, so it cannot take a delta here. The rules this change adds on top of it (items with no trip, the trip's board) are written as requirements of `research-boards`. -->

## Out of scope (follow-ups)

- An item in more than one board ("Also in" in the design). One board per item for now.
- Votes and comments from friends, and shared editing of a board. These need accounts or sync.
- Weather, public holidays and events in place summaries. These need a data source and are the next change after this one.
- The Map and Notes board views, and saving from the phone share menu or a browser extension.
- Moving `/search` saved stays into the Inbox.

## Impact

- `lib/rxdb-schema.ts`, `lib/rxdb-database.ts`: new `boards` collection; `savedItems` schema version 1 (`tripId` optional, `boardId`, `placeId`).
- `lib/DatabaseProvider.tsx` (or a helper it calls): one-time board creation for trips with saved items.
- `lib/saved-items/`: `placeOf` matching and per-place summaries in `sort.ts`.
- New routes: `app/page.tsx` (Library, replacing the trips list), `app/trips/page.tsx` (the current trips list, moved), `app/inbox/page.tsx`, `app/board/[boardId]/page.tsx`. Components under `app/board/[boardId]/components/` and `components/library/`.
- `components/layout/AppLayout.tsx`: navigation.
- `lib/app-data-transfer.ts`, `lib/share.ts`: boards.
- `app/sitemap.ts`, `messages/en.json`, `messages/de.json`.
- Cypress: new `boards.cy.ts`, `library.cy.ts`; `home.cy.ts` updated for `/trips`.
