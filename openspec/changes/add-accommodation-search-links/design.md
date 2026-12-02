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

### 4. Validation with zod and react-hook-form
Following `AccommodationForm`: a zod schema with `destination.trim().min(1)`, both dates required, `.refine(checkOut > checkIn)` with the error on `checkOut`, `adults` 1–30, `children` 0–10, `rooms` 1–30, and `childAges` (an array whose length matches `children`, each 0–17). `useFieldArray` (or resizing the array) keeps the age inputs in step with the child count. Error messages use translation keys.

### 5. Live links, always visible
There is no submit button. Links are worked out on every render from the watched form values, through a pure `toAccommodationSearch()` in `lib/booking-links.ts` that keeps only the valid fields: a trimmed non-empty destination, both dates only when check-out is after check-in, counts only when in range, and children plus ages only when every age is valid. The builders leave out any field that is missing, so a half-filled form still gives a working link, and the provider asks for the rest. Field errors come from zod with react-hook-form's `mode: "onChange"`, shown once a field is touched.
*Alternatives:* showing links only after a valid submit (the first version). The user asked for links to be visible straight away.

### 6. Date input
Two date-only pickers are built from `Calendar` and `Popover` (or a check-in/check-out range calendar), with past dates disabled. Values are stored as `YYYY-MM-DD` strings, formatted in local time with `date-fns` `format(d, "yyyy-MM-dd")` to avoid shifting a day across UTC. `DateTimePicker` is not used directly because it includes a time, which providers ignore.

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
