# Design

## Context

- `components/layout/AppLayout.tsx` is a client component that renders either a sidebar layout (≥1024px) or a phone layout (top bar + fixed bottom nav, with `pb-20` on the page). Both render the same `footer` element: one centred line of `layout.dataPrivacy`.
- `/support` already exists as a server component with hard-coded English text and a `gradient-hero` banner. There are no `/terms`, `/privacy` or `/contact` routes.
- Brand (CRT-10): navy `--primary`, orange `--accent`/`--accent-strong`, lagoon teal, cream background; headings in Fredoka (`font-heading`), body in Inter. `CorgiPin` and `Wordmark` live in `components/brand/Corgi.tsx`.
- Locales are `en` and `de`, picked from a cookie or `Accept-Language` in `i18n/request.ts`. No locale in the URL.
- CRT-13 (in progress in a sibling session) adds a marketing page at `/` and moves the app under `/app`.

## Goals / Non-Goals

**Goals:**

- One footer component that both the app layout and the marketing page can render, with no dependency on app-only providers (database, settings).
- Legal and contact routes that do not move when the app moves under `/app`.
- Placeholder legal text that is clearly marked as placeholder and true to how the app works.

**Non-Goals:**

- Final legal wording, a contact form, a newsletter sign-up, social links.

## Decisions

### 1. `SiteFooter` is a server-compatible component without `"use client"`

It uses `useTranslations` (works in both server and client components with next-intl) and `next/link`, and nothing else. It does not read the database or settings, so the marketing page can render it outside `DatabaseProvider`. `AppLayout` imports it and renders it where the current `footer` element is.

_Alternative:_ put the footer in the root layout. Rejected: the phone layout needs the footer inside its padded container above the fixed bottom nav, and CRT-13 may give the marketing page its own layout.

### 2. Link list lives in `lib/site.ts`

`footerColumns` is a typed array of `{ id, links: { href, labelKey, cy }[] }`, plus `SUPPORT_EMAIL`. Keeping hrefs in one file makes the CRT-13 merge a one-file change (Library `/` → `/app`, etc.) and lets a `bun test` check that every legal route in the footer has a page file.

### 3. Layout and style

- Wide (≥ `md`): a grid of brand block (2 fr) and three link columns (1 fr each). Narrow: brand block full width, then the link columns in a 2-column grid.
- Background `bg-sidebar` with a top border, matching the sidebar so the footer reads as part of the chrome. Column headings: small uppercase `text-muted-foreground` like the sidebar's "Boards" label. Links: `text-foreground/80 hover:text-accent-strong`. Wordmark and pin from `components/brand/Corgi.tsx`.
- Bottom bar separated by a border: copyright on the left, Terms · Privacy on the right; stacked and centred on phones.
- A subtle hover underline and `focus-visible` ring; no animation beyond colour transitions (respects the existing reduced-motion rule).

### 4. Legal pages share `LegalDocument`

`components/legal/LegalDocument.tsx` takes a message namespace (`legal.terms` or `legal.privacy`) and renders: `h1` title, last-updated date, a placeholder notice (`role="note"`, orange-tinted card), then the sections from `t.raw("sections")` as `h2` + paragraphs, with an on-page table of contents on wide screens. Pages are server components with `generateMetadata`, like `/support`.

_Alternative:_ MDX files. Rejected: adds a dependency and a second content system for two placeholder pages.

### 5. Contact page

`/contact` shows cards for: general questions and support (mailto `SUPPORT_EMAIL`), bug reports (mailto with a pre-filled subject and a list of what to include: app version, device, steps), and privacy requests (mailto with a privacy subject), plus a link to the FAQ on `/support`. `SUPPORT_EMAIL` is a placeholder (`support@corgitrip.app`) until the owner gives a real address.

### 6. Text and translations

All new UI strings go in a `footer`, `legal` and `contact` namespace in both `en.json` and `de.json`. The copyright line reuses `layout.footer` with the year computed at render time; the app name comes from `metadata.title`.

## Risks / Trade-offs

- [Placeholder legal text could be mistaken for real terms] → A visible notice on each page and "Placeholder" in the page text; the tasks call this out for the owner.
- [CRT-13 merges first and moves the app routes] → Footer hrefs are in one file; on merging main, update the Product links to the new paths and re-run the footer tests.
- [A taller footer on phones pushes content up above the bottom nav] → It is only at the end of the page; the existing `pb-20` keeps it clear of the bottom nav.
- [The placeholder email may not exist] → Called out in the PR and the Linear ticket for the owner to replace.

## Migration Plan

No data migration. Rollback is reverting the commit.
