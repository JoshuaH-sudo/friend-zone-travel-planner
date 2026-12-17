// E2E tests for the trip page's Research tab: saving links and notes to a
// trip, sorting and marking them, and turning a chosen one into a booking.
import { compressToEncodedURIComponent } from "lz-string";

/** Bring the month holding `iso` into view on the open range calendar. */
const showDay = (iso: string, tries = 40): void => {
  cy.get("[data-day]").then(($days) => {
    if ($days.filter(`[data-day="${iso}"]:not([data-outside])`).length) return;
    const first = $days.first().attr("data-day") as string;
    cy.get(
      iso < first
        ? "button[aria-label*='Previous']"
        : "button[aria-label*='Next']",
    ).click();
    if (tries > 0) showDay(iso, tries - 1);
  });
};

/** Open a date range field and click check-in, then check-out. */
const pickDates = (trigger: string, from: string, to: string) => {
  cy.get(trigger).click();
  showDay(from);
  cy.get(`[data-day="${from}"]:not([data-outside]) button`).click();
  showDay(to);
  cy.get(`[data-day="${to}"]:not([data-outside]) button`).click();
  cy.get("body").type("{esc}");
  cy.get("[data-day]").should("not.exist");
  cy.get(trigger)
    .should("have.attr", "data-from", from)
    .and("have.attr", "data-to", to);
};

describe("Trip research", () => {
  // Dates in the future so the tests do not age out.
  const year = new Date().getFullYear() + 1;
  const may = (day: number) => `${year}-05-${String(day).padStart(2, "0")}`;

  const airbnb = "https://www.airbnb.com/rooms/123";
  const booking = "https://www.booking.com/hotel/pt/casa.html";
  const vrbo = "https://www.vrbo.com/456";
  const skyscanner = "https://www.skyscanner.de/transport/flights/ber/lis/";
  const ryanair = "https://www.ryanair.com/de/de/trip/flights/select";
  const blog = "https://example-blog.com/lisbon-guide";

  /** Fresh app with a trip whose first stop is Lisbon, on its Research tab. */
  const openResearch = (firstStop = "Lisbon") => {
    cy.clearAppStorage();
    // Keep the run offline: fonts and analytics are not needed here.
    cy.intercept({ hostname: /^(?!localhost$).+/ }, { statusCode: 204 });
    // Nothing is fetched for a saved link: fail the test if anything tries.
    cy.intercept("/api/**", { forceNetworkError: true }).as("api");
    cy.intercept(
      { hostname: /airbnb|booking|vrbo|skyscanner|ryanair|example-blog/ },
      cy.spy().as("linkedSite"),
    );
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    // Mobile renders native currency inputs Cypress can choose from.
    cy.viewport(390, 900);
    cy.visit("/app/trips", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=plan-trip-button]").click();
    cy.get("[data-cy=trip-name-input]").clear().type("Lisbon in May");
    cy.get("[data-cy=first-stop-input]").clear().type(firstStop);
    cy.get("[data-cy=create-trip-submit]").click();
    cy.url().should("include", "/app/trip/");
    cy.get("[data-cy=research-tab-trigger]").click();
    cy.get("[data-cy=research-tab]").should("be.visible");
  };

  const paste = (text: string) =>
    cy.get("[data-cy=research-paste-input]").trigger("paste", {
      clipboardData: { getData: () => text },
    });

  const type = (text: string) => {
    cy.get("[data-cy=research-paste-input]").type(text);
    cy.get("[data-cy=research-paste-save]").click();
  };

  const item = (text: string) =>
    cy.contains("[data-cy=saved-item]", text);

  const section = (kind: string) =>
    cy.get(`[data-cy=research-section][data-kind=${kind}]`);

  /** Fill in an item's edit form. */
  const edit = (
    match: string,
    details: {
      name?: string;
      kind?: string;
      price?: number;
      currency?: string;
      basis?: string;
      dates?: [string, string];
    },
  ) => {
    item(match).find("[data-cy=saved-item-edit]").click();
    cy.get("[data-cy=saved-item-form]").should("be.visible");
    if (details.name) {
      cy.get("[data-cy=saved-item-form-name]").clear().type(details.name);
    }
    if (details.kind) {
      cy.get("[data-cy=saved-item-form-kind]").select(details.kind);
    }
    if (details.price !== undefined) {
      cy.get("[data-cy=saved-item-form-price]")
        .clear()
        .type(String(details.price));
    }
    if (details.currency) {
      cy.get("[data-cy=saved-item-form-currency] select").select(
        details.currency,
        { force: true },
      );
    }
    if (details.basis) {
      cy.get("[data-cy=saved-item-form-basis]").select(details.basis);
    }
    if (details.dates) {
      pickDates("[data-cy=saved-item-form-dates]", ...details.dates);
    }
    cy.get("[data-cy=saved-item-form-save]").click();
    cy.get("[data-cy=saved-item-form]").should("not.exist");
  };

  const setStatus = (match: string, status: string) =>
    item(match).find("[data-cy=saved-item-status]").select(status);

  /** Paste the stays and price them as the spec's booking example. */
  const casaDoLargo = () => {
    paste(airbnb);
    edit("Airbnb", {
      name: "Casa do Largo",
      price: 142,
      basis: "Per night",
      dates: [may(12), may(16)],
    });
  };

  afterEach(() => {
    cy.get("@linkedSite").should("not.have.been.called");
  });

  describe("the tab", () => {
    beforeEach(() => openResearch());

    it("sits between Overview and Itinerary, empty and without a count", () => {
      cy.get("[role=tab]").then(($tabs) => {
        const names = [...$tabs].map((tab) => tab.textContent?.trim());
        expect(names.slice(0, 3)).to.deep.equal([
          "Overview",
          "Research",
          "Itinerary",
        ]);
      });
      cy.get("[data-cy=research-empty]").should("be.visible");
      cy.get("[data-cy=research-paste-input]").should("be.visible");
      cy.get("[data-cy=research-tab-count]").should("not.exist");
    });

    it("counts saved items in its label", () => {
      [airbnb, booking, vrbo, skyscanner, blog].forEach(paste);
      cy.get("[data-cy=saved-item]").should("have.length", 5);
      cy.get("[data-cy=research-tab-count]").should("have.text", "5");
    });
  });

  describe("saving", () => {
    beforeEach(() => openResearch());

    it("saves the link from a share message as a stay idea", () => {
      paste(`Look at this place ${airbnb} !`);
      cy.get("[data-cy=research-paste-input]").should("have.value", "");
      section("stay")
        .find("[data-cy=saved-item]")
        .should("have.length", 1)
        .and("have.attr", "data-status", "idea");
      section("stay")
        .find("[data-cy=saved-item-platform]")
        .should("have.text", "Airbnb");
      section("stay")
        .find("[data-cy=saved-item-open]")
        .should("have.attr", "href", airbnb)
        .and("have.attr", "target", "_blank")
        .and("have.attr", "rel", "noopener noreferrer");
      section("stay")
        .find("[data-cy=saved-item-status]")
        .should("have.value", "idea");
      cy.reload();
      cy.get("[data-cy=research-tab-trigger]").click();
      section("stay").find("[data-cy=saved-item]").should("have.length", 1);
    });

    it("saves plain text as a note, and empty input as nothing", () => {
      cy.get("[data-cy=research-paste-save]").click();
      cy.get("[data-cy=research-empty]").should("be.visible");

      type("Need 2 bathrooms");
      cy.get("[data-cy=research-paste-input]").should("have.value", "");
      section("note")
        .find("[data-cy=saved-item-name]")
        .should("have.text", "Need 2 bathrooms");
      section("note").find("[data-cy=saved-item-status]").should("not.exist");
      section("note").find("[data-cy=saved-item-open]").should("not.exist");
    });

    it("guesses the kind from the host, and lets the user change it", () => {
      paste(skyscanner);
      paste(blog);
      section("flight")
        .find("[data-cy=saved-item-platform]")
        .should("contain.text", "skyscanner");
      section("link")
        .find("[data-cy=saved-item-platform]")
        .should("have.text", "example-blog.com");
      section("link")
        .find("[data-cy=saved-item-name]")
        .should("have.text", "example-blog.com/lisbon-guide");

      edit("example-blog.com", { kind: "Activity" });
      section("link").should("not.exist");
      section("activity").should("contain.text", "example-blog.com");
    });

  });

  describe("details, sorting and the estimate", () => {
    beforeEach(() => openResearch());

    it("shows a stay's price per night and in total", () => {
      casaDoLargo();
      item("Casa do Largo").within(() => {
        cy.get("[data-cy=saved-item-price-night]").should(
          "have.text",
          "$142 per night",
        );
        cy.get("[data-cy=saved-item-price-total]").should(
          "have.text",
          "$568 total",
        );
        cy.get("[data-cy=saved-item-dates]").should("contain.text", "4 nights");
      });
    });

    it("filters by kind", () => {
      [airbnb, booking, vrbo, skyscanner, ryanair].forEach(paste);
      cy.get("[data-cy=research-filter-all]").should("contain.text", "5");
      cy.get("[data-cy=research-filter-stay]").should("contain.text", "3");
      cy.get("[data-cy=research-filter-flight]")
        .should("contain.text", "2")
        .click()
        .should("have.attr", "aria-pressed", "true");
      cy.get("[data-cy=research-section]")
        .should("have.length", 1)
        .and("have.attr", "data-kind", "flight");
      cy.get("[data-cy=research-filter-all]").click();
      cy.get("[data-cy=research-section]").then(($sections) => {
        expect([...$sections].map((s) => s.dataset.kind)).to.deep.equal([
          "stay",
          "flight",
        ]);
      });
    });

    it("sorts by converted total, cheapest marked, unpriced last", () => {
      [airbnb, booking, vrbo].forEach(paste);
      edit("Airbnb", { price: 400, currency: "EUR", basis: "Total" });
      // Only one priced item: nothing to compare yet.
      cy.get("[data-cy=saved-item-cheapest]").should("not.exist");

      edit("Booking.com", { price: 300, currency: "GBP", basis: "Total" });
      // 300 GBP ≈ $380 is cheaper than 400 EUR ≈ $430.
      section("stay")
        .find("[data-cy=saved-item-platform]")
        .then(($badges) => {
          expect([...$badges].map((b) => b.textContent)).to.deep.equal([
            "Booking.com",
            "Airbnb",
            "Vrbo",
          ]);
        });
      item("Booking.com")
        .find("[data-cy=saved-item-cheapest]")
        .should("be.visible");
      cy.get("[data-cy=saved-item-cheapest]").should("have.length", 1);

      // Shortlisting keeps the order.
      setStatus("Airbnb", "shortlisted");
      item("Airbnb").should("have.attr", "data-status", "shortlisted");
      section("stay")
        .find("[data-cy=saved-item]")
        .eq(1)
        .should("contain.text", "Airbnb");
    });

    it("marks both of two tied items", () => {
      [airbnb, booking].forEach(paste);
      edit("Airbnb", { price: 200, basis: "Total" });
      edit("Booking.com", { price: 200, basis: "Total" });
      cy.get("[data-cy=saved-item-cheapest]").should("have.length", 2);
    });

    it("estimates the cheapest shortlisted stay plus what is booked", () => {
      paste(skyscanner);
      edit("skyscanner", { name: "TAP to Lisbon", price: 356 });
      setStatus("TAP to Lisbon", "booked");
      cy.get("[data-cy=book-item-dialog]").within(() => {
        cy.get("input#transport-name").should("have.value", "TAP to Lisbon");
        cy.get("input#transport-price").should("have.value", "356");
        cy.contains("button", "Add journey and mark booked").click();
      });
      cy.get("[data-cy=book-item-dialog]").should("not.exist");
      item("TAP to Lisbon").should("have.attr", "data-status", "booked");

      paste(airbnb);
      paste(booking);
      edit("Airbnb", { price: 568, basis: "Total" });
      edit("Booking.com", { price: 660, basis: "Total" });
      setStatus("Airbnb", "shortlisted");
      setStatus("Booking.com", "shortlisted");

      cy.get("[data-cy=research-estimate-total]").should("contain.text", "$924");
      cy.get("[data-cy=research-estimate-per-person]").should(
        "contain.text",
        "$924 per person",
      );
      cy.get("[data-cy=research-estimate-count]").should(
        "have.text",
        "Made of 2 items",
      );
    });

    it("asks before deleting", () => {
      paste(airbnb);
      item("Airbnb").find("[data-cy=saved-item-delete]").click();
      cy.contains("button", "Cancel").click();
      cy.get("[data-cy=saved-item]").should("have.length", 1);
      item("Airbnb").find("[data-cy=saved-item-delete]").click();
      cy.get("[role=alertdialog]").contains("button", "Delete").click();
      cy.get("[data-cy=research-empty]").should("be.visible");
    });
  });

  describe("booking", () => {
    it("adds a booked stay to the chosen stop, and undoes it when deleted", () => {
      openResearch();
      casaDoLargo();
      setStatus("Casa do Largo", "booked");
      cy.get("[data-cy=book-item-dialog]").within(() => {
        cy.get("[data-cy=book-item-stop]")
          .find("option:selected")
          .should("have.text", "Lisbon");
        cy.get("input#accommodation-name").should("have.value", "Casa do Largo");
        cy.get("input#accommodation-price").should("have.value", "568");
        cy.contains("button", "Add stay and mark booked").click();
      });
      item("Casa do Largo").should("have.attr", "data-status", "booked");
      cy.get("[data-cy=saved-item-cheapest]").should("not.exist");

      cy.get("[role=tab]").contains("Overview").click();
      cy.get("[data-cy=stop-card]")
        .contains("Casa do Largo")
        .should("be.visible");

      // Deleting the accommodation puts the item back on the shortlist.
      cy.get("[data-cy=stop-card]")
        .find("button[aria-label='Delete accommodation']")
        .click();
      cy.get("[data-cy=stop-card]").should("not.contain.text", "Casa do Largo");
      cy.get("[data-cy=research-tab-trigger]").click();
      item("Casa do Largo").should("have.attr", "data-status", "shortlisted");
    });

    it("keeps a flight's legs, and books its outbound leg", () => {
      openResearch();
      paste(skyscanner);
      item("skyscanner").find("[data-cy=saved-item-edit]").click();
      cy.get("[data-cy=saved-item-form]").within(() => {
        cy.get("[data-cy=flight-outbound-depart] input").type(
          `${may(10)}T22:15`,
        );
        cy.get("[data-cy=flight-outbound-arrive] input").type(
          `${may(11)}T15:30`,
        );
      });
      const zone = (field: string, name: string) => {
        cy.get(`[data-cy=saved-item-form] [data-cy=${field}] button`).click();
        cy.get("[role=dialog]").last().find("input").type(name);
        cy.get("[role=dialog]").last().contains("button", name).click();
      };
      zone("flight-outbound-depart-zone", "Europe/Berlin");
      zone("flight-outbound-arrive-zone", "Asia/Tokyo");
      cy.get("[data-cy=flight-outbound-duration]").should(
        "contain.text",
        "10h 15m",
      );
      cy.get("[data-cy=flight-outbound-stops]").select("2 stops");
      cy.get("[data-cy=saved-item-form-save]").click();
      cy.get("[data-cy=saved-item-form]").should("not.exist");

      item("skyscanner")
        .find("[data-cy=flight-summary-outbound]")
        .should("contain.text", "10h 15m")
        .and("contain.text", "2 stops")
        .and("contain.text", "+1");
      // Editing again shows what was saved.
      item("skyscanner").find("[data-cy=saved-item-edit]").click();
      cy.get("[data-cy=flight-outbound-depart] input").should(
        "have.value",
        `${may(10)}T22:15`,
      );
      cy.get("[data-cy=flight-outbound-stops]")
        .find("option:selected")
        .should("have.text", "2 stops");
      cy.contains("[data-cy=saved-item-form] button", "Cancel").click();

      setStatus("skyscanner", "booked");
      cy.get("[data-cy=book-item-dialog]").within(() => {
        cy.contains("button", "Add journey and mark booked").should("exist");
      });
    });

    it("leaves the status alone when the booking is cancelled", () => {
      openResearch();
      casaDoLargo();
      setStatus("Casa do Largo", "shortlisted");
      setStatus("Casa do Largo", "booked");
      cy.get("[data-cy=book-item-dialog]").contains("button", "Cancel").click();
      cy.get("[data-cy=book-item-dialog]").should("not.exist");
      item("Casa do Largo")
        .should("have.attr", "data-status", "shortlisted")
        .find("[data-cy=saved-item-status]")
        .should("have.value", "shortlisted");
      cy.get("[role=tab]").contains("Overview").click();
      cy.get("[data-cy=stop-card]").should("not.contain.text", "Casa do Largo");
    });

    it("keeps the accommodation when a booked item is deleted", () => {
      openResearch();
      casaDoLargo();
      setStatus("Casa do Largo", "booked");
      cy.contains("button", "Add stay and mark booked").click();
      item("Casa do Largo").find("[data-cy=saved-item-delete]").click();
      cy.get("[role=alertdialog]").contains("button", "Delete").click();
      cy.get("[data-cy=research-empty]").should("be.visible");
      cy.get("[role=tab]").contains("Overview").click();
      cy.get("[data-cy=stop-card]").contains("Casa do Largo").should("exist");
    });

    it("asks for a new stop when the trip has none", () => {
      openResearch();
      cy.get("[role=tab]").contains("Overview").click();
      cy.get("[data-cy=delete-stop-button]").click();
      cy.get("[data-cy=stop-card]").should("not.exist");
      cy.get("[data-cy=research-tab-trigger]").click();

      casaDoLargo();
      setStatus("Casa do Largo", "booked");
      cy.get("[data-cy=book-item-dialog]").within(() => {
        cy.contains("button", "Add stay and mark booked").click();
        cy.contains("Enter a name for the stop.").should("be.visible");
        cy.get("[data-cy=book-item-new-stop]").type("Lisbon");
        cy.contains("button", "Add stay and mark booked").click();
      });
      item("Casa do Largo").should("have.attr", "data-status", "booked");
      cy.get("[role=tab]").contains("Overview").click();
      cy.get("[data-cy=stop-name]").should("have.text", "Lisbon");
      cy.get("[data-cy=stop-card]").contains("Casa do Largo").should("exist");
    });
  });

  describe("export, import and sharing", () => {
    it("exports saved items and imports them back", () => {
      openResearch();
      paste(airbnb);
      type("Need 2 bathrooms");

      let exported = "";
      let tripPath = "";
      cy.location("pathname").then((path) => {
        tripPath = path;
      });
      cy.visit("/app/settings", {
        onBeforeLoad(win) {
          cy.stub(win.URL, "createObjectURL").callsFake((blob: Blob) => {
            void blob.text().then((text) => (exported = text));
            return "blob:stub";
          });
        },
      });
      cy.contains("button", "Export App Data").click();
      cy.wrap(null).should(() => {
        const tripId = tripPath.split("/").pop();
        const items = JSON.parse(exported).data.savedItems.filter(
          (i: { tripId: string }) => i.tripId === tripId,
        );
        expect(items.map((i: { kind: string }) => i.kind).sort()).to.deep.equal([
          "note",
          "stay",
        ]);
      });

      cy.contains("button", "Delete All Data").click();
      cy.get("[role=alertdialog]")
        .contains("button", "Delete all data")
        .click();
      cy.contains("All app data deleted.").should("be.visible");
      cy.then(() => {
        cy.get("input[type=file]").selectFile(
          { contents: Cypress.Buffer.from(exported), fileName: "export.json" },
          { force: true },
        );
      });
      cy.contains("imported", { matchCase: false, timeout: 20000 }).should("be.visible");
      cy.then(() => cy.visit(tripPath));
      cy.get("[data-cy=research-tab-trigger]").click();
      cy.get("[data-cy=research-tab-count]").should("have.text", "2");
      section("note").should("contain.text", "Need 2 bathrooms");
    });

    it("imports an export made before saved items existed", () => {
      openResearch();
      cy.getTestData().then((data) => {
        const { savedItems: _ignored, ...old } = data;
        const file = {
          version: 1,
          exportedAt: new Date().toISOString(),
          preferences: { theme: null },
          data: {
            ...old,
            settings: [
              {
                id: "user-settings",
                defaultCurrency: "USD",
                language: "en",
                timezone: "UTC",
                dateFormat: "dd/MM/yyyy",
              },
            ],
          },
        };
        cy.visit("/app/settings");
        cy.get("input[type=file]").selectFile(
          {
            contents: Cypress.Buffer.from(JSON.stringify(file)),
            fileName: "old.json",
          },
          { force: true },
        );
      });
      cy.contains("imported", { matchCase: false, timeout: 20000 }).should("be.visible");
      cy.visit("/app/trips");
      cy.get("[data-cy=trip-card]").should("have.length", 2);
    });

    it("shares saved items with the trip, keeping booked links", () => {
      openResearch();
      casaDoLargo();
      paste(skyscanner);
      setStatus("Casa do Largo", "booked");
      cy.contains("button", "Add stay and mark booked").click();
      item("Casa do Largo").should("have.attr", "data-status", "booked");

      let link = "";
      cy.window().then((win) => {
        cy.stub(win.navigator.clipboard, "writeText").callsFake(
          async (text: string) => {
            link = text;
          },
        );
      });
      cy.get("[data-cy=trip-actions-trigger]").click();
      cy.contains("Copy share link").click();
      cy.wrap(null).should(() => expect(link).to.contain("?import="));

      cy.then(() => cy.visit(new URL(link).pathname + new URL(link).search));
      cy.contains("button", /^Import$/).click();
      cy.url().should("include", "/app/trip/");
      cy.get("[data-cy=research-tab-trigger]").click();
      cy.get("[data-cy=saved-item]").should("have.length", 2);
      // The booking came along too, so the item still points at it.
      item("Casa do Largo").should("have.attr", "data-status", "booked");
    });

    it("opens a share link made before saved items existed", () => {
      openResearch();
      const old = {
        v: 1,
        trip: { id: "t1", name: "Old Trip", createdAt: 1, updatedAt: 1 },
        stops: [
          { id: "s1", name: "Porto", tripId: "t1", createdAt: 1, updatedAt: 1 },
        ],
        accommodations: [],
        transports: [],
        expenses: [],
      };
      cy.visit(`/?import=${compressToEncodedURIComponent(JSON.stringify(old))}`);
      cy.contains("button", /^Import$/).click();
      cy.url().should("include", "/app/trip/");
      cy.contains("Old Trip").should("be.visible");
      cy.get("[data-cy=research-tab-trigger]").click();
      cy.get("[data-cy=research-empty]").should("be.visible");
      cy.get("[data-cy=research-tab-count]").should("not.exist");
    });
  });
});
