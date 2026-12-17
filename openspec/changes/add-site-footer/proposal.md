# Proposal

## Why

The app's footer is one line of text ("Your data lives only on this device…"). There is no way to find the support page, no terms of service, no privacy policy and no contact page. Visitors expect these on any website, app stores and affiliate programmes ask for them, and CRT-13 adds a public marketing page that needs the same footer as the app.

Ticket: CRT-12. Style reference: the 21st.dev "footer-section" component (brand block on the left, link columns on the right, a bottom bar with copyright and legal links), restyled with the Corgiroam palette and typography from CRT-10.

## What Changes

- A new shared **site footer** component in `components/layout/SiteFooter.tsx`, usable by the app layout and by the marketing page that CRT-13 adds. It has:
  - a **brand block**: the corgi pin, the wordmark, a one-line tagline and the existing "Your data lives only on this device" note;
  - **link columns**: _Product_ (Library, Inbox, Trips, Research), _Support_ (Help & FAQ → `/support`, Contact → `/contact`, Settings) and _Legal_ (Terms of service → `/terms`, Privacy policy → `/privacy`);
  - a **bottom bar**: "© {year} {app name}. All rights reserved." and the Terms and Privacy links again.
- The footer replaces the current one-line footer on wide screens and phones. On phones it sits above the bottom navigation, as the current footer does.
- Three new public, top-level routes, so they stay put when CRT-13 moves the app under `/app`:
  - `/terms`: placeholder terms of service;
  - `/privacy`: placeholder privacy policy that reflects how the app actually works today (data on the device, optional analytics, affiliate links);
  - `/contact`: how to reach us (support email, bug reports), with a link to `/support`.
- The legal pages share one `LegalDocument` layout: title, "last updated" date, a visible **"placeholder: not legal advice"** notice, and a list of sections. Their text lives in `messages/en.json` and `messages/de.json`.
- `/terms`, `/privacy` and `/contact` are added to `sitemap.ts` and get page metadata like `/support`.

## Capabilities

### New Capabilities

- `site-footer`: The shared footer, its links and its layout on wide and narrow screens.
- `legal-and-contact-pages`: The `/terms`, `/privacy` and `/contact` routes and their placeholder content.

### Modified Capabilities

<!-- None: no existing spec in openspec/specs/ covers the layout or the support page. -->

## Out of scope

- Real legal text. The pages ship with placeholder text and a visible notice until someone writes the real documents.
- A contact form or any server call. Contact is by email link only.
- Renaming the app. The footer shows the app name from `metadata.title` in the messages (today "Corgi Trip"), so a later rename to "Corgiroam" is a change to the messages, not to the footer.
- Language switcher and social media links: the app has no language switcher UI and no social accounts yet.

## Impact

- New: `components/layout/SiteFooter.tsx`, `components/legal/LegalDocument.tsx`, `app/terms/page.tsx`, `app/privacy/page.tsx`, `app/contact/page.tsx`, `lib/site.ts` (support email and footer link list).
- Changed: `components/layout/AppLayout.tsx` (uses `SiteFooter`), `app/sitemap.ts`, `messages/en.json`, `messages/de.json`.
- Tests: new `cypress/e2e/footer.cy.ts`, and a `bun test` unit test for the footer link list.
- No new dependencies and no data changes.
