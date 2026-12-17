import { compressToEncodedURIComponent } from "lz-string";

/** The marketing page at / and the app's move to /app. */
describe("Marketing home page", () => {
  beforeEach(() => {
    cy.clearAppStorage();
  });

  it("shows every section without the app shell", () => {
    cy.visit("/");
    cy.get("h1").should("contain", "Every travel idea");
    [
      "marketing-hero",
      "marketing-promises",
      "marketing-features",
      "marketing-how",
      "marketing-preview",
      "marketing-faq",
      "marketing-final",
      "marketing-footer",
    ].forEach((cy_) => cy.get(`[data-cy=${cy_}]`).should("exist"));
    cy.get("[data-cy=nav-inbox]").should("not.exist");
    cy.get("[data-cy=import-title]").should("not.exist");
  });

  it("opens the app from the hero call to action", () => {
    cy.visit("/");
    cy.get("[data-cy=cta-hero]").should("have.attr", "href", "/app").click();
    cy.location("pathname").should("eq", "/app");
    cy.get("[data-cy=nav-inbox]").should("exist");
  });

  it("opens the app from the closing call to action", () => {
    cy.visit("/");
    cy.get("[data-cy=cta-final]").scrollIntoView().click();
    cy.location("pathname").should("eq", "/app");
  });

  it("opens the app from the top bar", () => {
    cy.visit("/");
    cy.get("[data-cy=cta-header]").click();
    cy.location("pathname").should("eq", "/app");
  });

  it("opens FAQ answers", () => {
    cy.visit("/");
    cy.get("[data-cy=faq-account] summary").click();
    cy.get("[data-cy=faq-account]").should("have.attr", "open");
    cy.get("[data-cy=faq-account]").contains("Open the app").should("be.visible");
  });

  it("does not scroll sideways on a phone", () => {
    cy.viewport(390, 844);
    cy.visit("/");
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth).to.be.at.most(390);
    });
  });

  it("redirects old app addresses to /app", () => {
    cy.visit("/trips");
    cy.location("pathname").should("eq", "/app/trips");
    cy.visit("/search");
    cy.location("pathname").should("eq", "/app/research");
    cy.request({ url: "/trip/abc?tab=research", followRedirect: false }).then((res) => {
      expect(res.status).to.eq(308);
      expect(res.redirectedToUrl).to.match(/\/app\/trip\/abc\?tab=research$/);
    });
  });

  it("sends the native app's WebView to /app", () => {
    cy.request({ url: "/?native=true&theme=dark", followRedirect: false }).then((res) => {
      expect(res.status).to.eq(307);
      expect(res.redirectedToUrl).to.match(/\/app\?native=true&theme=dark$/);
    });
  });

  it("imports an old share link under /app", () => {
    const now = Date.now();
    const bundle = {
      v: 1,
      trip: { id: "t", name: "Marketing Lisbon", createdAt: now, updatedAt: now },
      stops: [],
      accommodations: [],
      transports: [],
      expenses: [],
    };
    cy.visit(`/?import=${compressToEncodedURIComponent(JSON.stringify(bundle))}`, {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.location("pathname").should("eq", "/app");
    cy.get("[data-cy=import-confirm]").click();
    cy.location("pathname").should("match", /^\/app\/trip\//);
    cy.contains("Marketing Lisbon").should("exist");
  });
});
