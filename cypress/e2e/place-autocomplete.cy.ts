// E2E tests for place suggestions on the origin and destination fields:
// the user's own places first, then cities from the bundled data.
import { freshApp, seedBoard, visit } from "../support/boards";

const cityOptions = () => cy.get("[data-cy=place-option-city]");
const destination = () => cy.get("[data-cy=search-destination-input]");

describe("Place autocomplete", () => {
  const visitSearch = (locale?: "de", recent?: object[]) => {
    cy.clearAppStorage();
    if (locale) cy.setCookie("NEXT_LOCALE", locale);
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    cy.visit("/app/research", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
        if (recent) {
          win.localStorage.setItem("fzt-recent-places", JSON.stringify(recent));
        }
      },
    });
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  };

  it("doesn't load city data until a place field is focused", () => {
    let requested = false;
    cy.intercept("GET", "/data/places/cities-*", (req) => {
      requested = true;
      req.continue();
    });
    visitSearch();
    cy.wait(500).then(() => expect(requested).to.equal(false));
    destination().focus();
    cy.wrap(null).should(() => expect(requested).to.equal(true));
  });

  it("suggests cities as the user types, largest first", () => {
    visitSearch();
    destination().type("Par");
    cityOptions().first().should("have.attr", "data-label", "Paris, France");
    cy.get("[data-cy=place-attribution]")
      .should("contain", "GeoNames")
      .find("a")
      .should("have.attr", "href", "https://www.geonames.org/");
  });

  it("matches other-language names and keeps a picked city", () => {
    visitSearch();
    destination().type("Lissabon");
    cityOptions().first().should("have.attr", "data-label", "Lisbon, Portugal").click();
    destination()
      .should("have.value", "Lisbon, Portugal")
      .and("have.attr", "data-place")
      .and("match", /^38\.\d+,-9\.\d+$/);
    cy.get("[data-cy=destination-options]").should("not.exist");
  });

  it("drops the coordinates once the text is edited", () => {
    visitSearch();
    destination().type("Lisbon");
    cityOptions().first().click();
    destination().should("have.attr", "data-place");
    destination().type(" centre");
    destination().should("not.have.attr", "data-place");
  });

  it("picks with the keyboard", () => {
    visitSearch();
    destination().type("Porto");
    // The first option is highlighted; arrow down moves to the second.
    cityOptions()
      .eq(1)
      .invoke("attr", "data-label")
      .then((second) => {
        destination().type("{downArrow}{enter}");
        destination().should("have.value", second);
      });
  });

  it("keeps free text when nothing matches", () => {
    visitSearch();
    destination().type("Zzyzxqq");
    cy.get("[data-cy=destination-options]").should("contain", "No matching places");
    destination().blur().should("have.value", "Zzyzxqq");
  });

  it("shows German display names in German", () => {
    visitSearch("de");
    destination().type("Munich");
    cityOptions().first().should("have.attr", "data-label", "München, Deutschland");
  });

  it("lists recent places on an empty field", () => {
    visitSearch(undefined, [
      { label: "Lisbon, Portugal", name: "Lisbon", cc: "PT", lat: 38.72, lng: -9.14 },
    ]);
    destination().focus();
    cy.get("[data-cy=destination-option][data-group=recent]")
      .should("have.length", 1)
      .and("contain", "Lisbon, Portugal")
      .click();
    destination().should("have.value", "Lisbon, Portugal").and("have.attr", "data-place");
  });

  it("remembers picked cities as recent", () => {
    visitSearch();
    destination().type("Lisbon");
    cityOptions().first().click();
    cy.window().then((win) => {
      const recent = JSON.parse(win.localStorage.getItem("fzt-recent-places") ?? "[]");
      expect(recent[0]).to.include({ label: "Lisbon, Portugal", cc: "PT" });
    });
  });

  it("still works as a text field when city data fails to load", () => {
    cy.intercept("GET", "/data/places/cities-*", { statusCode: 500 });
    visitSearch();
    destination().type("Lisbon");
    cy.get("[data-cy=destination-options]").should("contain", "No matching places");
    cityOptions().should("not.exist");
    destination().should("have.value", "Lisbon");
  });

  it("puts a board's places first without repeating them as cities", () => {
    freshApp("/app");
    seedBoard({ name: "Spring", places: ["Lisbon", "Porto"], leading: "Porto" });
    cy.location("pathname").then((path) => visit(path));
    destination().clear().type("Lis");
    cy.get("[data-cy=destination-option][data-group=board]")
      .should("have.length", 1)
      .and("contain", "Lisbon");
    cityOptions().should("exist");
    cy.get("[data-cy=place-option-city][data-label='Lisbon, Portugal']").should("not.exist");
  });

  it("credits the data sources on the support page", () => {
    cy.visit("/app/support");
    cy.get("[data-cy=support-data-sources]").within(() => {
      cy.contains("a", "GeoNames").should("have.attr", "href", "https://www.geonames.org/");
      cy.contains("a", "CC BY 4.0").should("have.attr", "href", "https://creativecommons.org/licenses/by/4.0/");
      cy.contains("a", "OurAirports").should("have.attr", "href", "https://ourairports.com/");
    });
  });
});
