# Tasks

Check types with `npx tsc --noEmit`; e2e with `npx cypress run --spec cypress/e2e/board-search.cy.ts`.

## 1. Button

- [x] 1.1 In `PlaceCombobox`, hoist the add condition out of the options memo and render the + button with a tooltip when it holds. Add `places.addButtonTooltip` (en, de).

## 2. Tests and checks

- [x] 2.1 Cypress (`board-search.cy.ts`): typing a new destination shows the button with its label; clicking it adds the place and keeps the text; typing a board place hides it.
- [x] 2.2 Run `npx tsc --noEmit` and the board search Cypress spec.
