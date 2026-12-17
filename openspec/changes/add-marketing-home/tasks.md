# Tasks

Checks: `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:unit`, and Cypress (`npm run cy:run:e2e`).

## 1. Move the app under `/app`

- [x] 1.1 Add `lib/routes.ts`.
- [x] 1.2 `git mv` every app page and its components/layouts to `app/app/…` (Library `page.tsx`, `trips`, `inbox`, `board`, `trip`, `research`, `settings`, `support`, `components/Header.tsx`).
- [x] 1.3 Split `app/layout.tsx`: keep html, fonts, intl and theme; move `DatabaseProvider`, `SettingsProvider`, `ImportListener` and `AppLayout` to `app/app/layout.tsx`.
- [x] 1.4 Replace every internal path (links, `router.push/replace`, `AppLayout` nav and `isActive`, `BoardCard`, board/trip/trips pages, boards hooks, `ImportListener`) with `routes`.
- [x] 1.5 Share links: `lib/share.ts` writes `/app?import=…`.
- [x] 1.6 Redirects in `next.config.ts` for old paths and `/?import=`.
- [x] 1.7 Update `sitemap.ts` and `robots.ts`.

## 2. Artwork

- [x] 2.1 Add `CorgiSuitcase`, `CorgiBinoculars`, `CorgiMap`, `CorgiSleeping`, `CorgiWave` and decorations (`PawTrail`, `Clouds`, `RouteLine`) in the CRT-10 palette, theme-aware, with titles or `aria-hidden`.

## 3. Marketing page

- [x] 3.1 Add the `marketing` namespace and `/` metadata to `messages/en.json` and `messages/de.json`.
- [x] 3.2 Add `app/(marketing)/layout.tsx` with `MarketingHeader` (logo, section links, Open the app, mobile menu) and `MarketingFooter`.
- [x] 3.3 Add `Hero` (headline, pitch, CTA to `/app`, How it works link, corgi), `PromiseStrip`, `Features`, `HowItWorks`, `ProductPreview`, `Faq`, `FinalCta` and compose them in `app/(marketing)/page.tsx`.
- [x] 3.4 Check light/dark, 360px–1440px widths, reduced motion and keyboard focus.

## 4. Tests

- [ ] 4.1 Update every Cypress spec and `cypress/support/*` to `/app` paths.
- [ ] 4.2 Add `cypress/e2e/marketing.cy.ts` (sections, both CTAs, redirects, old share link, no horizontal scroll at 390px).

## 5. Integration

- [ ] 5.1 Run typecheck, lint, build, unit tests and Cypress; fix failures.
