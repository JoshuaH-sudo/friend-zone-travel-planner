/// <reference types="cypress" />
// E2E tests for the site footer and the /terms, /privacy and /contact pages.
import { freshApp } from "../support/boards";

const footer = () => cy.get("[data-cy=site-footer]");

describe("Site footer", () => {
  [
    { name: "wide screen", width: 1280 },
    { name: "phone", width: 390 },
  ].forEach(({ name, width }) => {
    it(`shows the brand, the link columns and the copyright on a ${name}`, () => {
      freshApp("/app/trips", width);
      footer().scrollIntoView().should("be.visible");
      footer().within(() => {
        cy.get("[data-cy=footer-brand]").should(
          "contain.text",
          "Your data lives only on this device",
        );
        cy.get("[data-cy=footer-column-product]").should(
          "contain.text",
          "Library",
        );
        cy.get("[data-cy=footer-column-support]").should(
          "contain.text",
          "Contact",
        );
        cy.get("[data-cy=footer-column-legal]").should(
          "contain.text",
          "Privacy policy",
        );
        cy.get("[data-cy=footer-copyright]").should(
          "have.text",
          `© ${new Date().getFullYear()} Corgi Trip. All rights reserved.`,
        );
      });
    });
  });

  it("is not covered by the bottom navigation on a phone", () => {
    freshApp("/app/trips", 390);
    cy.scrollTo("bottom");
    // The legal links are the last row of the footer.
    cy.get("[data-cy=footer-bottom-legal]").then(($legal) => {
      cy.get("[data-cy=bottom-nav]").then(($nav) => {
        const legal = $legal[0].getBoundingClientRect();
        const nav = $nav[0].getBoundingClientRect();
        expect(legal.bottom).to.be.at.most(nav.top);
      });
    });
  });

  [
    { cy: "footer-link-terms", path: "/terms", heading: "Terms of service" },
    { cy: "footer-link-privacy", path: "/privacy", heading: "Privacy policy" },
    { cy: "footer-link-contact", path: "/contact", heading: "Get in touch" },
    { cy: "footer-link-help", path: "/app/support", heading: "Corgi Trip Support" },
  ].forEach(({ cy: hook, path, heading }) => {
    it(`opens ${path} from the footer`, () => {
      freshApp("/app/trips");
      footer().find(`[data-cy=${hook}]`).scrollIntoView().click();
      cy.location("pathname").should("eq", path);
      cy.get("h1").should("contain.text", heading);
    });
  });
});

describe("Legal pages", () => {
  ["terms", "privacy"].forEach((doc) => {
    it(`/${doc} shows the last-updated date and the placeholder notice`, () => {
      freshApp(`/${doc}`);
      cy.get(`[data-cy=legal-${doc}]`).within(() => {
        cy.contains("Last updated:").should("be.visible");
        cy.get("[data-cy=legal-placeholder-notice]")
          .should("be.visible")
          .and("contain.text", "placeholder");
        cy.get("section h2").should("have.length.at.least", 5);
      });
      cy.title().should(
        "contain",
        doc === "terms" ? "Terms of service" : "Privacy policy",
      );
    });
  });

  it("the privacy policy says trips stay on the device", () => {
    freshApp("/privacy");
    cy.get("#on-device").should("contain.text", "stored in your browser");
  });
});

describe("Contact page", () => {
  it("offers email links for support, bugs and privacy, and links the FAQ", () => {
    freshApp("/contact");
    cy.get("[data-cy=contact-email]")
      .should("have.attr", "href")
      .and("match", /^mailto:/);
    cy.get("[data-cy=contact-bugs-email]")
      .should("have.attr", "href")
      .and("contain", "subject=Bug%20report");
    cy.get("[data-cy=contact-privacy-email]")
      .should("have.attr", "href")
      .and("contain", "subject=Privacy%20request");
    cy.get("[data-cy=contact-faq] a").should("have.attr", "href", "/app/support");
  });
});
