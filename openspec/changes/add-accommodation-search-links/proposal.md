# Proposal

## Why

To find somewhere to stay, people retype the same destination, dates and guest count into each booking site. A standalone page in the app can take those details once and give links that open Booking.com, Airbnb, Expedia, Hotels.com, Vrbo, Trip.com and Google Hotels on results pages that are already filled in. This saves time and gives the app a starting point for more booking shortcuts later (flights, trains, car hire).

## What Changes

- Add a new standalone page at `/search`. It does not depend on a trip, and visitors can use it with no saved data.
- The first (and for now only) form on the page is **Accommodation**. It has fields for destination, check-in date, check-out date, number of adults, number of children (with each child's age), number of rooms, and a price-per-night range slider.
- The page shows one link per provider straight away (**Booking.com**, **Airbnb**, **Expedia**, **Hotels.com**, **Vrbo**, **Trip.com** and **Google Hotels**), with no submit button. The links update as the user types, carrying every valid value so far. Each link opens the provider's search results page in a new tab, with the form values already in the link's query.
- Fields are checked as the user types: check-out must be after check-in, and guest and room counts must be within sensible limits. An invalid field shows an error and is left out of the links until it's fixed.
- The page is added to the header navigation and the sitemap, gets its own SEO metadata like other pages do, and has English and German translations.
- To the left of the form, a **saved stays** panel has a text input where the user pastes accommodation links. Each link becomes a preview card below the input, showing the name (a link to the accommodation), price and address. A server route reads these from the page's published metadata where the site allows it; any field it can't read can be typed in by hand. The list is saved on the device.
- No account or provider API is used. Search links are built in the browser only; pasted accommodation links are fetched once through the app's server to read their details.

## Capabilities

### New Capabilities
- `booking-search-links`: A standalone page that turns basic travel search details into prefilled search links for outside booking providers. It starts with an accommodation form for Booking.com, Airbnb, Expedia, Hotels.com, Vrbo, Trip.com and Google Hotels, and is built so more forms and providers can be added later.

- `accommodation-link-previews`: Saving accommodation links the user pastes in, shown as preview cards with name, price and address, read from the page where possible and editable by hand, kept on the device.

### Modified Capabilities
<!-- None: openspec/specs/ has no existing capabilities. -->

## Impact

- **New route**: `app/search/page.tsx`, plus a client form component and a pure URL builder module (for example `lib/booking-links.ts`).
- **Navigation / SEO**: `components/layout/AppLayout.tsx` (new nav link next to Trips and Settings), `app/sitemap.ts` (new entry), `messages/en.json` and `messages/de.json` (new `metadata.search`, `header.search` and `search.*` keys).
- **Saved stays**: `app/api/link-preview/route.ts` (server route that fetches a pasted link and returns its details), `lib/link-preview/` (metadata parser and URL safety checks), a client panel component, and `localStorage` for the saved list.
- **Tests**: a new Cypress spec `cypress/e2e/search.cy.ts`.
- **Dependencies**: none new. It reuses the existing shadcn UI parts (`Card`, `Input`, `Field`, `Button`, the date picker), `react-hook-form`/`zod` if they are already used for forms, and `date-fns`.
- **External systems**: it relies on the public search URL formats of each provider. These are not versioned APIs and could change without warning (see design.md).
