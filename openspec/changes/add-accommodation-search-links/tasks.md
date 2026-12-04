# Tasks

## 1. Link builders

- [x] 1.1 Create `lib/booking-links.ts` with the `AccommodationSearch`/`ProviderLink` types, the Booking.com and Airbnb builders (using `URL`/`URLSearchParams`, with one `age` param per child for Booking), and `buildAccommodationLinks()`. Verify with `npx tsc --noEmit` and by checking in a quick `node`/`tsx` run that the spec's Lisbon example produces the exact Booking.com and Airbnb URLs, and that "São Paulo / Centro & Sé" round-trips through `URL` with no extra params.

## 2. Accommodation form

- [x] 2.1 Add the `search.*` translation keys (field labels, placeholders, validation errors, submit button, results heading, provider names, "opens in new tab" hint) to `messages/en.json` and `messages/de.json`. Verify both files parse and have matching key sets (`node -e` key diff).
- [x] 2.2 Build `app/search/components/AccommodationSearchForm.tsx` (client): react-hook-form + zod schema per design §4. Use defaults 2 adults / 0 children / 1 room, date-only check-in/check-out pickers from `Calendar` + `Popover` with past dates disabled, `YYYY-MM-DD` local formatting, and child age inputs in step with the child count. Validate on change (`mode: "onChange"`), with no submit button. Add `data-cy` attributes on every input. Verify with `tsc` (ESLint currently crashes on every file) and by checking in `npm run dev` that each validation error from the spec appears.
- [ ] 2.3 Add `toAccommodationSearch()` to `lib/booking-links.ts` and make the builders skip missing fields. Render provider links from the first load, recomputed live from the watched form values (design §5). Each link is an `<a target="_blank" rel="noopener noreferrer" data-cy="provider-link-<id>">`. Verify in `npm run dev` that clicking each link opens a filled-in results page on Booking.com and on Airbnb.

## 3. Page, navigation and SEO

- [x] 3.1 Create `app/search/page.tsx` (server component) with `generateMetadata` reading `metadata.search.*` (title, description, OpenGraph and Twitter, as in `app/support/page.tsx`), a hero/heading and an Accommodation section holding the form. Add the `metadata.search` keys to both message files. Verify that `/search` renders with the right `<title>` in both locales.
- [x] 3.2 Add a "Search" nav link (`header.search` key, both locales) in `components/layout/AppLayout.tsx` next to Trips and Settings. Verify that it appears and goes to `/search`.
- [x] 3.3 Add the `/search` entry to `app/sitemap.ts`. Verify that `/sitemap.xml` lists it.

## 4. More providers

- [x] 4.1 Add Expedia, Hotels.com, Vrbo, Trip.com and Google Hotels builders to `lib/booking-links.ts` (design §3), each skipping missing fields like the others. Verify with a `tsx` run that the spec's Lisbon example produces each expected URL.
- [x] 4.2 Lay the 7 links out in a responsive grid. Verify that the key sets still match and that `/search` shows all 7 links.
- [x] 4.3 Extend `cypress/e2e/search.cy.ts` with the exact Lisbon `href` for each new provider, and check that all 7 links have `target="_blank"` and a safe `rel`. Verify that the search spec passes.

## 5. Price range

- [x] 5.1 Add `components/ui/slider.tsx` (base-ui `Slider`, two thumbs, styled like the other inputs). Verify with `tsc`.
- [x] 5.2 Add `priceMin`/`priceMax`/`currency` to `toAccommodationSearch()` and the Airbnb and Booking.com builders (design §3a). Verify with a `tsx` run that 50–200 EUR and 50–(no max) produce the expected URLs, and that the default range adds nothing.
- [ ] 5.3 Add the slider to the form with the range text in the default currency, plus en/de translations. Verify that the key sets match and the slider works with the mouse and keyboard in `npm run dev`.
- [x] 5.4 Extend `cypress/e2e/search.cy.ts`: no price on load; moving the handles with the keyboard updates the range text and adds the Airbnb and Booking.com price parameters; other links carry no price. Verify that the search spec passes.

## 6. Provider params types

- [x] 6.1 Split `lib/booking-links.ts` into `lib/booking-links/` (`search.ts`, `url.ts`, `index.ts`, and one file per provider in `providers/`), each provider with a documented `<Provider>SearchParams` type and a `to<Provider>Params()` mapping (design §3b). Verify with `tsc` and a before/after run over 7 sample searches showing identical URLs apart from the new price params.
- [x] 6.2 Map price onto Expedia and Vrbo (`nightly_price`) and Trip.com (`listFilters` + `curr`) from the captured links (design §3a). Verify with a param-by-param comparison against the captured Barcelona and Yokohama links and by extending the Cypress price test; the search spec passes.

## 7. Saved stays

- [x] 7.1 Add `lib/link-preview/parse.ts` (JSON-LD, Open Graph, `<title>` → name, price, address, site name). Verify with a `tsx` run over sample HTML (a Hotel with `PostalAddress` and offers, an `@graph` page, an Open Graph-only page, an empty page).
- [x] 7.2 Add `lib/link-preview/safe-fetch.ts` and `app/api/link-preview/route.ts` (design §3c). Verify with `curl` that a public page returns details, and that `http://localhost:3000`, `http://127.0.0.1`, `http://169.254.169.254` and `ftp://` links are refused.
- [x] 7.3 Build the saved stays panel (paste input, cards with name link, price, address and host, loading/error states, edit and remove) with `localStorage` persistence, and the two-column page layout. Add en/de translations. Verify with `tsc`, matching key sets, and by checking in `npm run dev`.
- [x] 7.4 Add Cypress tests with the route stubbed: paste adds a card with a safe new-tab name link, price and address; invalid and duplicate links show errors; a failed fetch shows the fallback card; editing a price survives a reload; removing a card survives a reload. Verify that the search spec passes.

- [x] 7.5 Show the Open Graph preview on each card: parse `og:image`/`twitter:image`/schema.org `image` (absolute http(s) only) and `og:description`, store them, and render the image across the card top (hidden if it fails to load) and the description under the name. Verify with a `tsx` run over sample HTML (relative, object, array and unsafe images), the live route on a Hostelworld listing, and Cypress tests for the image, description and broken-image fallback.

- [x] 7.6 Take the first link out of pasted text (`lib/link-preview/extract-url.ts`), and fill missing details from the final URL (`lib/link-preview/url-hints.ts`, with `FetchFailedError` carrying the last address). Verify with `tsx` cases for extraction (share messages, punctuation, brackets, quotes, no link) and hints (Expedia .com/.co.uk, Booking.com language suffixes, unknown sites), the live route on `https://expe.onelink.me/hnLd/odwgebmk`, and a Cypress test pasting a share message.

## 8. Tests and integration

- [x] 8.1 Add `cypress/e2e/search.cy.ts` covering: the page loads with no trips and shows defaults; links are visible on load with no destination or dates; blank destination, check-out ≤ check-in and missing child age each show an error and are left out of the links; the Lisbon example produces the exact expected `href` for both providers with `target="_blank"` and `rel` containing `noopener` and `noreferrer`; editing a field updates the links live; the nav link reaches `/search`. Verify that `npm run cy:run:e2e -- --spec cypress/e2e/search.cy.ts` passes.
- [x] 7.7 Simplify saved stays: drop the server fetch (`app/api/link-preview`, `lib/link-preview/parse.ts`, `safe-fetch.ts`, `url-hints.ts`), store links as pasted with user-entered name, price and notes, and group them by platform (`lib/saved-stays/platform.ts`, design §3c). Verify with `tsc` and the search Cypress spec (grouping incl. country domains, edits surviving a reload, no request to `/api`).

- [x] 7.8 Give saved links a price (amount + currency, shown converted to the Settings currency) and dates (copied from the search form when added, editable), with placeholders on every field (design §3c). Verify with `tsc` and the search Cypress spec (USD price, EUR price converted, form dates copied and edited, reload).

- [x] 7.9 Let users star providers (listed first) and remove them, with a button to add removed ones back, the actions inside each provider's pill (`useProviderList`, `ProviderLinks`; design §3d). Verify with `tsc` and the search Cypress spec (favourites first after reload, remove and add back).

- [x] 7.10 Add a per night / total toggle to the price, and show both per-night and total prices when the stay has dates (`priceBreakdown`). Verify with `tsc`, the search Cypress spec (total → per night, per night → total, reload, converted currency) and a screenshot of the edit form and entry.

- [x] 7.11 Replace the check-in/check-out pickers with one Airbnb-style `DateRangePicker` in the search form and the saved-stay edit form (design §6). Verify with `tsc`, the search Cypress spec (range picking, restart before check-in, clear, two months on desktop, saved-stay dates) and screenshots on desktop and mobile.

- [x] 7.12 Preview the range on hover while choosing check-out, keep the calendar open after check-out until the user clicks away, and restart from a new check-in on the next click. Verify with `tsc`, the search Cypress spec (preview classes, stays open, restart, click away) and a screenshot of the hover preview.

- [ ] 8.2 Run `npm run lint` and `npm run build`, and run the full Cypress suite. Verify that all pass and that existing home and trip-details specs are unaffected.

## Workflow follow-up

- Archive the change after review to create `openspec/specs/booking-search-links/spec.md`.
