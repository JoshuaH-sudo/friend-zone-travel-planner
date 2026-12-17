# Proposal

## Why

Opening the site today drops visitors straight into the Library, the app's own home. People who arrive from search, a shared link preview or word of mouth see empty boards and a save box. Nothing says what Corgi Trip is, who it is for, or that it is free, private and needs no account. There is also nowhere to point marketing, SEO or app-store links to.

Linear: CRT-13 "Create marketing / home page".

## What Changes

- **Marketing page at `/`.** A static, server-rendered page with the usual SaaS home page sections:
  - a top bar with the logo, links to page sections (Features, How it works, FAQ) and an "Open the app" button;
  - a hero with a headline, a one-line pitch, a primary call to action ("Start planning, it's free") to `/app`, a secondary link to "How it works", and a corgi illustration;
  - a strip of three promises: free, no account, your data stays on your device;
  - a features grid (boards, compare places side by side, the Inbox, flight and stay search, plan as a trip, share with friends), each with a small corgi or icon illustration;
  - "How it works" in three steps (save, compare, go);
  - a product preview: an illustrated, non-interactive mock of a board in brand colours (drawn in SVG/HTML, not a screenshot, so it stays sharp and theme-aware);
  - a FAQ (accordion built on `<details>`, so it works without JavaScript);
  - a closing call to action band with a corgi and a second "Start planning" button to `/app`;
  - the shared site footer from CRT-12 (`SiteFooter`), with its app links pointed at `/app`.
- **Corgi art.** New SVG components in `components/brand/` in the CRT-10 palette (fur orange, ear pink, navy, lagoon, cream): a corgi with a suitcase (hero), a corgi with binoculars (compare), a corgi with a map (plan), a sleeping corgi (privacy), a waving corgi (closing CTA), plus decorations (paw-print trail, clouds, dotted route, map pins). They use `currentColor` for page-coloured parts so they work in light and dark themes, as the CRT-10 artwork does.
- **The app moves under `/app`.** Every current app page moves one level down:

  | Today | After |
  | --- | --- |
  | `/` (Library) | `/app` |
  | `/trips` | `/app/trips` |
  | `/inbox` | `/app/inbox` |
  | `/board/[boardId]` | `/app/board/[boardId]` |
  | `/trip/[tripId]` | `/app/trip/[tripId]` |
  | `/research` | `/app/research` |
  | `/settings` | `/app/settings` |
  | `/support` | `/app/support` |

  The database, settings, import listener and the app's sidebar/bottom bar wrap only `/app`; the marketing page loads none of them, so it is light and indexable.
- **Old links keep working.** Permanent redirects from each old path (including `/search`) to its `/app` path. Share links made before this change (`/?import=…`) redirect to `/app?import=…`, and new share links use `/app?import=…`.
- **One place for paths.** A small `lib/routes.ts` builds every internal app path (`routes.trip(id)`, `routes.board(id)`, …) and every internal link, `router.push` and redirect uses it.
- **i18n.** A new `marketing` message namespace in `messages/en.json` and `messages/de.json`, and page metadata for `/`. The locale stays cookie/Accept-Language based; there are no locale-prefixed routes to move.
- **SEO.** `sitemap.ts` and `robots.ts` list `/` and the `/app` paths; `/app/trip/` and `/app/board/` stay out of the index.
- **Tests.** Every Cypress spec and support helper visits and asserts the `/app` paths; a new `marketing.cy.ts` covers the page, both calls to action, the redirects and an old share link.

## Capabilities

### New Capabilities
- `marketing-home`: The public marketing page at `/`, its sections, calls to action and artwork.
- `app-routing`: The app living under `/app`, redirects from old paths and old share links, and the separation of the app shell from the marketing page.

### Modified Capabilities
<!-- `research-boards` (Library at `/`, trips at `/trips`) is still an unarchived change, not in openspec/specs/, so it cannot take a delta here. The address changes are written as requirements of `app-routing`. -->

## Out of scope

- Testimonials, customer logos and user counts. There are none yet and invented ones would mislead.
- A pricing table. The app is free; the page says so in the promise strip and FAQ.
- New legal pages. CRT-12 (merged first) added `/terms`, `/privacy` and `/contact`; this change keeps them at the root, moves them into the `(marketing)` group so they get the marketing top bar and the site footer, and points the footer's app links at `/app`.
- Sending returning users from `/` straight to `/app` automatically. The top bar's "Open the app" is one click.
- Real screenshots or video of the app.

## Impact

- New: `app/(marketing)/page.tsx` and `app/(marketing)/layout.tsx`, `components/marketing/*`, new SVGs in `components/brand/`, `lib/routes.ts`, `cypress/e2e/marketing.cy.ts`.
- Moved: every page under `app/` except `layout.tsx`, `globals.css`, `global-error.tsx`, `robots.ts`, `sitemap.ts` and the favicon moves to `app/app/…`; a new `app/app/layout.tsx` holds the providers and `AppLayout` that `app/layout.tsx` holds today.
- Changed: `app/layout.tsx`, `next.config.ts` (redirects), `lib/share.ts`, `components/ImportListener.tsx`, `components/layout/AppLayout.tsx`, `components/library/BoardCard.tsx`, `components/boards/*`, board/trip/trips/settings/support pages, `messages/en.json`, `messages/de.json`, `app/sitemap.ts`, `app/robots.ts`, all Cypress specs and `cypress/support/*`.
- Sibling tickets in flight (CRT-12 footer + legal routes, CRT-9 train form in research, CRT-8 route tab map) touch files that move here. Whichever merges second rebases its paths onto `/app/…`; this change merges `origin/main` before its PR and moves any new pages they added.
