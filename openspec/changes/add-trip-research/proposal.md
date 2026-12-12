# Proposal

## Why

While planning a trip, people collect many options before they decide: a few flats, two or three return flights, a day trip, a restaurant someone mentioned. Today the app only holds what has been decided (stops, accommodation, transport, expenses). Options live elsewhere: browser tabs, chat messages, or the saved stays panel on `/search`, which belongs to no trip and holds stays only. So people can't see everything for one trip in one place, compare it, or turn the option they pick into a booking without retyping it.

## What Changes

- A new **Research** tab on the trip page, between Overview and Itinerary. It holds the trip's **saved items**: links and notes the user is still deciding on.
- A **paste bar** at the top of the tab takes a link, a share message with a link in it, or plain text. A link is saved as an item with its platform read from the host (the existing `platformOf`) and a **kind** guessed from the host: stay, flight, train, activity or other link. Text with no link is saved as a note. The user can change the kind afterwards.
- Each item has a name, optional price (with currency and a per-night, per-person or total basis), optional dates, notes, and a **status**: Idea, Shortlisted or Booked. New items start as Idea.
- Items are listed in sections by kind (Stays, Flights, Trains, Activities, Links, Notes), with filter chips for each kind that has items. Within a section, items are sorted cheapest first, unpriced last. In each section with two or more priced items, the cheapest is marked.
- Each item has an action to open its link in a new tab, an edit form, a status control and a delete action.
- **Mark as booked** on a stay or flight/train item opens the existing accommodation or transport form for a chosen stop, filled in from the item (name, price, currency, dates). Saving it sets the item to Booked and links the item to the record it created. Other kinds just change status.
- The tab header shows a total: the cheapest shortlisted option per kind, plus everything booked, per person and for the group, in the user's currency. It is labelled as an estimate.
- Saved items are included in the full data export/import and in the trip share link.

## Capabilities

### New Capabilities
- `trip-research`: Saving links and notes to a trip as saved items, sorting them by kind, tracking their status, and turning a chosen item into an accommodation or transport booking.

### Modified Capabilities
<!-- None in openspec/specs/. The trip page, data export and share link are not specced yet; the rules this change adds to them are written as requirements of `trip-research`. -->

## Out of scope (planned as follow-up changes)

- A side-by-side **compare** view for selected items.
- A **link inbox** for items saved without a trip, and moving `/search` saved stays into it.
- Saving from the phone's share sheet or a browser extension.
- Votes and comments from friends. The app has no accounts or back end, so these need a sync design first.
- Fetching names, prices or images from the linked sites. Nothing is fetched; the user types what they want to keep.

## Impact

- `lib/rxdb-schema.ts`, `lib/rxdb-database.ts`: a new `savedItems` collection.
- `lib/saved-items/` (new): kind detection from a URL, sorting, cheapest marks and the estimate total, as pure functions.
- `app/trip/[tripId]/page.tsx`: the Research tab. New components under `app/trip/[tripId]/components/research/`.
- `app/trip/[tripId]/components/accommodation/AccommodationForm.tsx` and `transport/TransportForm.tsx`: accept initial values, so "Mark as booked" can prefill them.
- `lib/app-data-transfer.ts`, `lib/share.ts`: include saved items.
- `messages/en.json`, `messages/de.json`: new strings.
- `cypress/e2e/trip-research.cy.ts` (new).
- `/search` and its saved stays panel are unchanged.
