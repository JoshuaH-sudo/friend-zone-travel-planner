# Design

## Context

- The app uses the Next.js 16 App Router with `next-intl` (cookie or Accept-Language locale, `messages/en.json` and `messages/de.json`). Top-level pages (`app/settings`, `app/support`) export `generateMetadata` using the `metadata.*` translation keys, and are listed in `app/sitemap.ts`.
- Main navigation is in `components/layout/AppLayout.tsx` (links for Trips and Settings).
- Forms use `react-hook-form`, `zod` and `@hookform/resolvers` (see `app/trip/[tripId]/components/accommodation/AccommodationForm.tsx`). The UI comes from shadcn parts in `components/ui/` (`Input`, `Label`, `Field`, `Button`, `Card`, `Calendar`, `Popover`, `DateTimePicker`).
- All data is kept on the device and there is no back end. The new page fits this: it builds links in the browser only.
- The only tests are Cypress E2E tests (`cypress/e2e/*.cy.ts`). There is no unit test runner.

## Goals / Non-Goals

**Goals:**
- Keep the link-building logic pure and separate from React, so adding a provider or a new form (flights, cars) means adding one small builder and some UI, with no rework.
- Give the URL format for each provider a single place in the code, so it is easy to fix if a provider changes its format.

**Non-Goals:**
- Prefilling from a saved trip or stop. This can come later; the page is standalone for now.
- Affiliate IDs, tracking parameters or commission links.
- Checking availability, showing prices, or calling any provider API.
- Keeping form values between visits. The form starts fresh each time.
- Forms for anything other than accommodation.

## Decisions

### 1. Route `/search` with a sectioned layout
The page is at `app/search/page.tsx`, a server component that handles `generateMetadata` and renders a client `<AccommodationSearchForm />`. The page has an "Accommodation" heading and section, so later forms can sit beside it as tabs or sections without changing the URL.
*Alternatives:* `/search/accommodation` (one route per form). This adds routing for a single form, and the request asks for one page.

### 2. Pure link builders in `lib/booking-links.ts`
```ts
type AccommodationSearch = {
  destination: string; checkIn: string; checkOut: string; // YYYY-MM-DD
  adults: number; childAges: number[]; rooms: number;
};
type ProviderLink = { id: "booking" | "airbnb"; label: string; url: string };
export const accommodationProviders: Array<{ id; label; build(s): string }>;
export function buildAccommodationLinks(s: AccommodationSearch): ProviderLink[];
```
URLs are built with `URL` and `URLSearchParams`, never by joining strings, so encoding is correct. Repeated keys (Booking's `age`) use `params.append`.
*Alternatives:* building URLs inside the component. That is harder to test and to extend.

### 3. Provider URL formats
- **Booking.com**: `https://www.booking.com/searchresults.html?ss=<dest>&checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&group_adults=N&group_children=N&no_rooms=N` plus one `age=<n>` for each child.
- **Airbnb**: `https://www.airbnb.com/s/homes?query=<dest>&checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&adults=N&children=N`. The destination goes only in `query`, not in the path. Airbnb finds the place from a path segment, and an encoded comma there (`/s/Lisbon%2C%20Portugal/homes`) sent "Lisbon, Portugal" to Mafra. A query-only link found Lisbon, São Paulo, Kyoto and New York correctly, and a "/" or "&" in the destination can't break the path. Airbnb has no rooms parameter, so it is left out. Child ages are left out because Airbnb's public search URL does not use them.
  *Alternatives:* Airbnb's own path style (`/s/Lisbon--Portugal/homes`). It finds the same places but needs extra handling for "/" in destinations.
*Alternatives:* localized domains (`booking.de`, `airbnb.de`). The `.com` domains redirect by locale themselves, so a single format is simpler.

- **Expedia / Hotels.com** (same platform): `https://www.expedia.com/Hotel-Search` / `https://www.hotels.com/Hotel-Search` with `destination`, `startDate`, `endDate`, `adults`, `children` and `rooms`. `children` is a comma list of `<room>_<age>`, with every child put in room 1 (for example `1_7,1_4`). `adults` is the total. These sites block automated requests (HTTP 429), so the format could only be checked by hand in a browser.
- **Vrbo** (Expedia group): `https://www.vrbo.com/search` with the same parameters minus `rooms`, since Vrbo books whole properties. Also unchecked for the same reason.
- **Trip.com**: `https://www.trip.com/hotels/list` with `keyword`, `checkin`, `checkout`, `adult`, `children`, `ages` (comma list) and `crn` (rooms). The returned page was confirmed to read every one of these values, including several children and rooms.
- **Google Hotels**: `https://www.google.com/travel/search?q=hotels in <dest> from <Month D YYYY> to <Month D YYYY>`. Google ignores `checkin`/`checkout` parameters (it fell back to today), but reads dates written in English in `q`; the page showed "Wed, Mar 10" to "Sun, Mar 14". The guest count is not read from `q` (it stayed at 2), so guests are left out. Dates are always written in English, whatever the app's language, because that is what Google parses.
- **Checked and left out for now**: Trivago (`?sQuery=` reads only the destination, fails on commas and accents, and sent "Sao Paulo" to São Miguel, Portugal), Agoda and Hostelworld (no free-text search link; both need internal city IDs or continent/country/city paths).

### 3a. Price range
- Slider: base-ui `Slider` (already a dependency through `@base-ui/react`), wrapped as `components/ui/slider.tsx` with two thumbs. Each thumb renders a native `<input type="range">`, so it works with the keyboard and screen readers.
- Range 0–500 per night, step 10. 500 means "no maximum". The currency is the app's `defaultCurrency` setting, so links use the same currency the rest of the app shows.
- `toAccommodationSearch()` adds `priceMin` only when above 0 and `priceMax` only when below 500, plus the currency.
- **Airbnb**: `price_min`, `price_max`, `currency`. Checked live: `price_max=80` cut results to about €88 a night or less, and `price_min=300` raised them to €310 a night or more.
- **Booking.com**: `selected_currency=<CUR>` and `nflt=price=<CUR>-<min>-<max>-1`, with `max` as the literal word when there is no upper limit. This is Booking's usual filter format, but it can't be checked automatically (bot block).
- **Expedia and Vrbo**: `nightly_price` repeated as `[min, max]` (only `[min]` with no maximum), taken from links captured on expedia.com and vrbo.com. They have no currency parameter and use the site's own currency (USD on the .com sites). Both captured links sent `-3` for the lowest handle; links here send `0`.
- **Trip.com**: `listFilters=15~Range*15*<min>~<max>` (empty max for no limit) plus `curr`, taken from a link captured on trip.com. The page was confirmed to read it as a filter (`0|70`, `50|200`, `50|`). The earlier `minPrice`/`maxPrice` params were dropped: only `minPrice` was read.
- **Left out**: Google ignores prices in `q` ("Price, Not selected"); Hotels.com probably shares Expedia's `nightly_price`, but no captured link confirms it.

### 3b. One params type per provider
`lib/booking-links/` is split by provider: `providers/<provider>.ts` holds a `<Provider>SearchParams` type, with a comment on every query param giving its format and an example taken from a link captured on that site; a `to<Provider>Params(search)` mapping from the neutral `AccommodationSearch`; and the provider entry (`id`, `label`, `baseUrl`, `toParams`). `url.ts` serializes any params object in key order (arrays become repeated keys, undefined is left out). `search.ts` holds the neutral search and its validation. Expedia, Hotels.com and Vrbo share `ExpediaGroupSearchParams`, with flags for rooms and price.
*Alternatives:* one builder function per provider writing straight to `URLSearchParams` (the first version). It worked, but the param names and formats were spread through imperative code and hard to compare with links captured from each site.

### 3c. Saved stays (pasted links)
- **Layout**: on `lg` screens the page body is two columns: a "Saved stays" card on the left (paste input with the list below it) and the search card on the right. Below `lg` they stack, saved stays first.
- **No fetching**: links are stored exactly as pasted. An earlier version fetched each page on the server to read Open Graph and schema.org data, but Booking.com, Expedia, Vrbo and Airbnb answer server requests with bot challenges, so most cards came back empty. The user types the name, price and notes instead.
- **Grouping**: `lib/saved-stays/platform.ts` maps a link's host to a platform name ("Airbnb" for `airbnb.co.uk`, "Expedia" for `expe.onelink.me`, "Google Hotels" for `google.com/travel`); unknown sites use the bare host. Groups keep list order (newest first), so the platform added to most recently is on top, and a group disappears with its last link.
- **Pasted text**: share buttons add a message around the link, so `lib/saved-stays/extract-url.ts` takes the first http(s) link from the text, dropping trailing sentence punctuation and unmatched closing brackets.
- **Price**: stored as a number, the currency it was entered in (defaulting to Settings' `defaultCurrency`) and `priceBasis` (`night` | `total`, default `night`). `priceBreakdown()` derives the other figure from the nights between the stay's dates, so changing the dates updates it; with no dates only the entered figure is shown. It is shown in `defaultCurrency`, converted with `useExchangeRates` (Frankfurter, falling back to the static rates) and marked "≈" with the entered amount after it when the currencies differ.
- **Dates**: the form and the panel are siblings in a server page, so `SearchDatesContext` (a client provider wrapping both cards) carries the form's valid check-in/check-out. A new link copies them when it is added, rather than following the form live: the form isn't saved, so after a reload a live link would lose its dates.
- **Storage**: the list is kept in `localStorage` (`fzt-saved-stays`) as `{ id, url, platform, name?, price?, currency?, priceBasis?, checkIn?, checkOut?, notes? }`. The platform is worked out again on load, so changes to the mapping apply to old saves. From earlier versions, an `address` becomes `notes`, and a free-text price ("€95 / night") is read into amount, currency and basis ("total" in the text means total, otherwise per night) where a symbol or code is present; a price without a basis counts as per night, or else moved to `notes`. It isn't part of the app's data export.
*Alternatives:* a server fetch, or a link-preview API (Microlink, Iframely) — unreliable on the big booking sites and sends links to a third party; a new RxDB collection (needs a schema migration and adds them to export/import, which wasn't asked for).

### 3d. Customisable provider list
`useProviderList` (client) keeps `{ hidden, favourites }` (provider ids) in `localStorage` (`fzt-search-providers`), next to the other search-page preferences rather than in RxDB settings, so it needs no schema migration. Removing only hides a provider, so "add back" just clears `hidden`. Favourites are listed first without otherwise reordering. Each provider is one outlined pill (`<li>`) holding the link and the star/remove buttons side by side, since buttons can't be nested inside a link; the pill takes the link's hover and focus ring with `has-[a:…]`.
*Alternatives:* user-added providers with `{placeholder}` link templates (built, then dropped as not wanted); drag-to-reorder (`@dnd-kit` is already installed) — starring covers "put mine first".

### 4. Validation with zod and react-hook-form
Following `AccommodationForm`: a zod schema with `destination.trim().min(1)`, both dates required, `.refine(checkOut > checkIn)` with the error on `checkOut`, `adults` 1–30, `children` 0–10, `rooms` 1–30, and `childAges` (an array whose length matches `children`, each 0–17). `useFieldArray` (or resizing the array) keeps the age inputs in step with the child count. Error messages use translation keys.

### 5. Live links, always visible
There is no submit button. Links are worked out on every render from the watched form values, through a pure `toAccommodationSearch()` in `lib/booking-links.ts` that keeps only the valid fields: a trimmed non-empty destination, both dates only when check-out is after check-in, counts only when in range, and children plus ages only when every age is valid. The builders leave out any field that is missing, so a half-filled form still gives a working link, and the provider asks for the rest. Field errors come from zod with react-hook-form's `mode: "onChange"`, shown once a field is touched.
*Alternatives:* showing links only after a valid submit (the first version). The user asked for links to be visible straight away.

### 6. Date input
One `DateRangePicker` (`components/ui/date-range-picker.tsx`) sets both dates, like Airbnb: a single field opens a range `Calendar` in a `Popover` (two months on wide screens, one below `sm`), with a hint for which date is next. The first click sets check-in; while check-out is still to come, the days from check-in to the one under the pointer are shaded as a preview (custom `preview_*` modifiers fed by `onDayMouseEnter`), matching a chosen range. The second click sets check-out, and the calendar stays open until the user clicks away, presses Escape or Done. A day on or before check-in, or any day once both are set, starts a new range, so check-out can never be before check-in. "Clear dates" empties both. Past dates are disabled. It replaces the two single-date pickers in the search form and in the saved-stay edit form; elsewhere the app keeps `DatePicker`. Values are stored as `YYYY-MM-DD` strings, formatted in local time with `date-fns` `format(d, "yyyy-MM-dd")` to avoid shifting a day across UTC. `DateTimePicker` is not used directly because it includes a time, which providers ignore.

### 7. Link rendering
Each provider is shown as a `Card` or button-styled `<a href target="_blank" rel="noopener noreferrer">`, with the provider name, an "opens in new tab" hint for screen readers, and `data-cy="provider-link-<id>"` for tests.

### 8. Navigation, SEO, i18n
Add a "Search" link in `AppLayout`, a `/search` entry in `app/sitemap.ts`, `metadata.search.{title,description}`, and a `search.*` translation namespace (labels, errors, buttons and provider hints) in both `en.json` and `de.json`.

## Risks / Trade-offs

- [Providers change their search URL formats without notice] → Keep all formats in `lib/booking-links.ts`, and have the Cypress spec check the exact URLs built, so a deliberate format change shows up in one place. If a provider ignores an unknown parameter, the visitor still lands on a usable search page.
- [Airbnb drops rooms and child ages] → This is accepted. The Airbnb results are still filtered by total guests. The spec lists which fields each provider receives.
- [Destination is free text and not geocoded] → Both providers resolve free-text queries themselves. Autocomplete is out of scope.
- [Cypress cannot follow cross-origin links in a new tab] → The tests check the `href`, `target` and `rel` attributes and do not navigate to the provider.

## Migration Plan

This adds a page and makes no data changes. To roll back, remove the route, the nav link, the sitemap entry and the translation keys.
