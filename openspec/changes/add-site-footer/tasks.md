# Tasks

Checks: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:unit`, and Cypress (`npx cypress run --spec cypress/e2e/footer.cy.ts`) against `npm run dev` when the Cypress binary is available.

## 1. Shared pieces

- [ ] 1.1 Add `lib/site.ts` with `SUPPORT_EMAIL` and `footerColumns` (Product, Support, Legal). Add `lib/site.test.ts` checking every footer href is unique and every legal/contact href has an `app/<route>/page.tsx`. Verify with `npm run test:unit`.
- [ ] 1.2 Add the `footer`, `legal` and `contact` strings, and metadata for the three pages, to `messages/en.json` and `messages/de.json`.

## 2. Footer

- [ ] 2.1 Add `components/layout/SiteFooter.tsx` (brand block, link columns, bottom bar) with `data-cy` hooks, following design decision 3.
- [ ] 2.2 Replace the one-line footer in `AppLayout` with `SiteFooter` on both layouts. Verify in the browser at 1280px and 390px, light and dark.

## 3. Pages

- [ ] 3.1 Add `components/legal/LegalDocument.tsx` and the `/terms` and `/privacy` pages with metadata and the placeholder notice.
- [ ] 3.2 Add the `/contact` page with the support, bug report and privacy cards and the FAQ link.
- [ ] 3.3 Add `/terms`, `/privacy` and `/contact` to `app/sitemap.ts`.

## 4. Tests and checks

- [ ] 4.1 Add `cypress/e2e/footer.cy.ts`: footer shows the app name, columns and copyright year; each footer link navigates to its page; legal pages show their title and the placeholder notice; contact page has a mailto link.
- [ ] 4.2 Run lint, typecheck, build, unit tests and the Cypress spec, and fix failures.
