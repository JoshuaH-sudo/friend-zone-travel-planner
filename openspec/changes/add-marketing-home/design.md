# Design

## Context

- Next.js 16 App Router. `app/layout.tsx` wraps every page in `NextIntlClientProvider`, `ThemeProvider`, `DatabaseProvider` (RxDB in IndexedDB), `SettingsProvider`, `ImportListener` and `AppLayout` (sidebar on wide screens, top and bottom bars on phones).
- i18n is next-intl without routing: the locale comes from the `NEXT_LOCALE` cookie or `Accept-Language` (`i18n/request.ts`). Messages live in `messages/en.json` and `messages/de.json`.
- CRT-10 set the brand: product name "Corgi Trip", Fredoka for headings (`font-heading`), Inter for body, palette tokens in `app/globals.css` (navy primary, fur-orange accent, `accent-strong`, lagoon, cream), and SVG artwork in `components/brand/Corgi.tsx` (`CorgiHead`, `CorgiPin`, `CorgiRunner`, `Wordmark`, `HeroBackdrop`).
- Share links are `${origin}/?import=<lz-string>`; `ImportListener` reads `?import` on any page and, after import, routes to `/${kind}/${id}`.
- `next.config.ts` already redirects `/search` → `/research`.

## Goals / Non-Goals

**Goals:**
- A fast, static, indexable marketing page at `/` that does not open the database.
- The whole app under `/app` with no broken bookmarks or share links.
- Internal paths defined once so later tickets cannot drift.

**Non-Goals:** testimonials, pricing, legal pages, auto-redirecting returning users (see proposal).

## Decisions

### 1. Route groups and an `app/app` segment

```
app/
  layout.tsx              <html>, fonts, intl, theme only
  (marketing)/
    layout.tsx            marketing top bar + SiteFooter
    page.tsx              /
    contact/ terms/ privacy/   public pages from CRT-12
  app/
    layout.tsx            DatabaseProvider, SettingsProvider, ImportListener, AppLayout, app metadata
    page.tsx              /app (Library)
    trips/ inbox/ board/[boardId]/ trip/[tripId]/ research/ settings/ support/
```

The `(marketing)` group keeps the marketing layout away from the app without changing its URL. The segment is literally named `app`, so the folder is `app/app/`. *Alternative:* keep pages in place and use `basePath`/rewrites. Rejected: `basePath` would move the marketing page too, and rewrites leave two URLs per page.

`app/layout.tsx` keeps `ThemeProvider` and `NextIntlClientProvider` so both sides share theme and locale. The `Toaster` stays in `AppLayout`.

### 2. `lib/routes.ts`

```ts
export const routes = {
  home: "/",
  contact: "/contact",
  terms: "/terms",
  privacy: "/privacy",
  app: "/app",
  trips: "/app/trips",
  inbox: "/app/inbox",
  research: "/app/research",
  settings: "/app/settings",
  support: "/app/support",
  board: (id: string) => `/app/board/${id}`,
  trip: (id: string) => `/app/trip/${id}`,
} as const;
```

All `href`s, `router.push/replace` calls and `AppLayout` nav entries use it. `AppLayout`'s `isActive` treats `/app` as exact match (like `/` today) and keeps highlighting Library on `/app/board/…`.

### 3. Redirects in `next.config.ts`

```ts
{ source: "/", has: [{ type: "query", key: "import" }], destination: "/app", permanent: false },
{ source: "/", has: [{ type: "query", key: "native", value: "true" }], destination: "/app", permanent: false },
{ source: "/search", destination: "/app/research", permanent: true },
{ source: "/research", destination: "/app/research", permanent: true },
{ source: "/trips", destination: "/app/trips", permanent: true },
{ source: "/inbox", destination: "/app/inbox", permanent: true },
{ source: "/settings", destination: "/app/settings", permanent: true },
{ source: "/support", destination: "/app/support", permanent: true },
{ source: "/board/:id", destination: "/app/board/:id", permanent: true },
{ source: "/trip/:id", destination: "/app/trip/:id", permanent: true },
```

Next.js keeps the query string on redirects, so `/?import=x` lands on `/app?import=x` and `/trip/1?tab=research` keeps its tab. The `/?import` redirect is temporary (307) because `/` without the query is a real page. `lib/share.ts` writes new links as `/app?import=…`; `ImportListener` routes to `routes.board(id)` / `routes.trip(id)`.

### 4. Marketing page structure

- Server components only, except the top bar's mobile menu toggle (a small client component) — or a `<details>` disclosure if that is enough. Copy from `getTranslations("marketing")`.
- Sections are components in `components/marketing/`: `MarketingHeader`, `Hero`, `PromiseStrip`, `Features`, `HowItWorks`, `ProductPreview`, `Faq`, `FinalCta`, `MarketingFooter`. Each section has an `id` for anchor links and a `data-cy`.
- Both calls to action are `<Link href={routes.app}>` styled with the existing `Button` variants (`buttonVariants`), with `data-cy="cta-hero"` and `data-cy="cta-final"`.
- Layout: max width container, generous spacing, cream/navy sections alternating via existing tokens; the hero reuses `HeroBackdrop`-style gradient. Mobile-first, no horizontal scroll at 360px.
- Motion is limited to a gentle float on the hero corgi and paw trail, disabled under `prefers-reduced-motion`.

### 5. Artwork

New components in `components/brand/Corgi.tsx` (or a sibling `components/brand/CorgiScenes.tsx` if the file grows past ~300 lines), reusing the `HeadShapes` face and the `FUR`/`EAR`/`NAVY`/`WHITE` constants: `CorgiSuitcase`, `CorgiBinoculars`, `CorgiMap`, `CorgiSleeping`, `CorgiWave`, and decorations `PawTrail`, `Clouds`, `RouteLine`. Each takes `className` and an optional `title` for accessibility; decorative ones are `aria-hidden`. A new `public/og.png` is not needed; the CRT-10 image stays.

### 6. Metadata and SEO

`app/(marketing)/page.tsx` exports `generateMetadata` with the marketing title and description (canonical `/`). `app/app/layout.tsx` sets the app's metadata with `robots: { index: false }` only on trip and board layouts, as today. `sitemap.ts` lists `/`, `/app`, `/app/trips`, `/app/research`, `/app/settings`, `/app/support`; `robots.ts` allows `/` and `/app`, disallows `/app/trip/` and `/app/board/`.

### 7. Tests

Cypress specs replace hard-coded paths (`cy.visit("/")` meaning the Library becomes `cy.visit("/app")`, `/trips` → `/app/trips`, `include("/trip/")` → `include("/app/trip/")`). `marketing.cy.ts`: sections render; hero and final CTAs land on `/app` showing the Library; `/trips` and `/trip/x?tab=research` redirect; an old `/?import=` link opens the import prompt under `/app`; 390px has no horizontal scroll.

## Risks / Trade-offs

- [Big file move conflicts with sibling tickets] → Moves are `git mv` in a single commit so git tracks renames; before the PR, `origin/main` is merged and any new pages from CRT-8/9/12 are moved too.
- [Installed PWA / home-screen shortcuts pointing at `/`] → They now land on the marketing page; "Open the app" is one click. A start URL, if a manifest is added later, should be `/app`.
- [`app/app` folder name is confusing] → Documented in `lib/routes.ts` and this design.
- [Marketing page without the database means no Tutorial dialog there] → Correct: the tutorial shows on `/app` as today.

## Migration Plan

Deploy is atomic: the new routes and redirects ship together. Data is untouched (IndexedDB is per origin, not per path). Rollback is a revert.
