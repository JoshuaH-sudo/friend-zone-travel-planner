// E2E tests for boards: creating and deleting them, places, the Columns and
// Compare views, the item panel, planning a board as a trip, and boards in
// export, import and share links.
import { compressToEncodedURIComponent } from "lz-string";
import {
  boardItem,
  column,
  freshApp,
  may,
  openBoard,
  seedBoard,
  visit,
  type SeedBoard,
} from "../support/boards";

/** The spec's Porto example, priced in the app's default currency (USD). */
const whereToInMay: SeedBoard = {
  name: "Where to in May?",
  places: ["Lisbon", "Porto", "Seville"],
  travellers: 4,
  origin: "Berlin",
  items: [
    { kind: "flight", place: "Porto", name: "BER → OPO", price: 58, priceBasis: "person", startDate: may(12, "07:00") },
    { kind: "flight", place: "Porto", name: "OPO → BER", price: 64, priceBasis: "person", startDate: may(16, "20:00") },
    { kind: "stay", place: "Porto", name: "Ribeira riverside flat", price: 116, priceBasis: "night", startDate: may(12), endDate: may(16) },
    { kind: "stay", place: "Porto", name: "Big Porto hotel", price: 140, priceBasis: "night", startDate: may(12), endDate: may(16) },
    { kind: "stay", place: "Lisbon", name: "Casa do Largo", price: 142, priceBasis: "night", startDate: may(12), endDate: may(16) },
    { kind: "flight", place: "Lisbon", name: "BER → LIS", price: 89, priceBasis: "person" },
  ],
};

const summary = (place: string) => column(place).find("[data-cy=place-summary]");

describe("Boards", () => {
  describe("creating and deleting", () => {
    it("creates a board with defaults → edited in place, listed and opens on its page", () => {
      freshApp("/app");
      cy.get("[data-cy=nav-new-board]").click();

      // Created straight away with default values, then edited on the board.
      cy.location("pathname").should("match", /^\/app\/board\//);
      cy.get("[data-cy=board-title]").should("have.text", "Untitled board");
      cy.get("[data-cy=board-travellers]").should("have.text", "just you");

      cy.get("[data-cy=board-title-edit]").click();
      cy.get("[data-cy=board-title-input]").clear().type("Where to in May?{enter}");
      cy.get("[data-cy=board-title]").should("have.text", "Where to in May?");

      cy.get("[data-cy=board-travellers-edit]").click();
      cy.get("[data-cy=board-travellers-input]").clear().type("4");
      cy.get("[data-cy=board-travellers-save]").click();
      cy.get("[data-cy=board-travellers]").should("have.text", "4 friends");

      cy.get("[data-cy=board-origin]").click();
      cy.get("[data-cy=board-origin-input]").type("Berlin{enter}");
      cy.get("[data-cy=board-origin]").should("have.text", "from Berlin");

      cy.get("[data-cy=board-budget-edit]").click();
      cy.get("[data-cy=board-budget-input]").type("900{enter}");
      cy.get("[data-cy=board-budget]").should("contain", "up to").and("contain", "900");

      cy.get("[data-cy=board-description-edit]").click();
      cy.get("[data-cy=board-description-input]").type("Any week in May");
      cy.get("[data-cy=board-description-cancel]").click();
      cy.get("[data-cy=board-description]").should("have.text", "Add details");
      cy.get("[data-cy=board-description-edit]").click();
      cy.get("[data-cy=board-description-input]").type("Any week in May");
      cy.get("[data-cy=board-description-save]").click();
      cy.get("[data-cy=board-description]").should("have.text", "Any week in May");
      cy.contains("[data-cy=nav-board]", "Where to in May?").should("be.visible");

      cy.get("[data-cy=nav-library]").click();
      cy.contains("[data-cy=board-card]", "Where to in May?")
        .should("contain", "4 people")
        .click();
      cy.location("pathname").should("match", /^\/app\/board\//);
    });

    it("deletes a board with 3 items → the items are in the Inbox", () => {
      freshApp("/app");
      seedBoard({
        name: "Ski trip ideas",
        items: [
          { kind: "note", notes: "Snow in March?" },
          { kind: "link", url: "https://example.com/alps" },
          { kind: "stay", url: "https://www.airbnb.com/rooms/9", name: "Chalet" },
        ],
      });
      cy.get("[data-cy=board-delete]").click();
      cy.get("[role=alertdialog]").contains("button", "Delete").click();

      cy.location("pathname").should("eq", "/app");
      cy.contains("[data-cy=board-card]", "Ski trip ideas").should("not.exist");
      cy.get("[data-cy=nav-inbox-count]").should("have.text", "3");
      cy.get("[data-cy=nav-inbox]").click();
      cy.get("[data-cy=inbox-item]").should("have.length", 3);
    });
  });

  describe("places", () => {
    beforeEach(() => {
      freshApp("/app");
      seedBoard({
        name: "Where to in May?",
        places: ["Lisbon", "Porto", "Seville"],
        items: [{ kind: "stay", place: "Porto", name: "Ribeira riverside flat" }],
      });
    });

    const names = () =>
      cy
        .get("[data-cy=place-column] [data-cy=place-name]")
        .then(($names) => [...$names].map((n) => n.textContent));

    it("adds, renames and reorders places", () => {
      cy.get("[data-cy=add-place]").click();
      cy.get("[data-cy=add-place-input]").type("Faro{enter}");
      column("Faro").should("exist");

      column("Faro").find("[data-cy=place-menu]").click();
      cy.get("[data-cy=place-rename]").click();
      cy.get("[data-cy=place-rename-input]").clear().type("Algarve{enter}");
      column("Algarve").should("exist");
      column("Faro").should("not.exist");

      column("Algarve").find("[data-cy=place-menu]").click();
      cy.get("[data-cy=place-move-left]").click();
      names().should("deep.equal", ["Lisbon", "Porto", "Algarve", "Seville"]);
    });

    it("removes a place → its items move to No place on the same board", () => {
      column("Porto").find("[data-cy=place-menu]").click();
      cy.get("[data-cy=place-remove]").click();
      column("Porto").should("not.exist");
      column("").should("contain", "Ribeira riverside flat");
    });

    it("marks a leading place → labelled in both views and on the Library card", () => {
      column("Lisbon").find("[data-cy=place-menu]").click();
      cy.get("[data-cy=place-toggle-leading]").click();
      column("Lisbon").find("[data-cy=place-leading]").should("be.visible");
      column("Porto").find("[data-cy=place-leading]").should("not.exist");

      cy.get("[data-cy=board-plan]").should("contain", "Plan Lisbon as a trip");
      cy.get("[data-cy=board-view-compare]").click();
      cy.get('[data-cy=compare-place][data-place="Lisbon"] [data-cy=place-leading]').should("be.visible");

      cy.get("[data-cy=nav-library]").click();
      cy.contains("[data-cy=board-card]", "Where to in May?")
        .find("[data-cy=board-card-footer]")
        .should("contain", "Leading: Lisbon");
    });
  });

  describe("columns and compare", () => {
    it("summarises a place → the spec's Porto example", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      cy.get("[data-cy=board-travellers]").should("have.text", "4 friends");
      cy.get("[data-cy=board-origin]").should("have.text", "from Berlin");
      summary("Porto").find("[data-cy=place-summary-flights]").should("contain", "$122").and("contain", "$58 + $64");
      summary("Porto").find("[data-cy=place-summary-stay]").should("contain", "$116 / night");
      summary("Porto").find("[data-cy=place-summary-estimate]").should("have.text", "$238");
      summary("Porto").find("[data-cy=place-summary-count]").should("have.text", "4");
      // Items are grouped by kind in the Research tab's order.
      column("Porto")
        .find("[data-cy=place-section]")
        .then(($s) => [...$s].map((s) => s.dataset.kind))
        .should("deep.equal", ["stay", "flight"]);
      column("Porto").contains("[data-cy=board-item]", "Ribeira").find("[data-cy=saved-item-cheapest]").should("exist");
      // One flight: the cheapest one way, twice.
      summary("Lisbon").find("[data-cy=place-summary-flights]").should("contain", "$178").and("contain", "one way × 2");
    });

    it("leaves stays out without check-in and check-out dates → says so", () => {
      freshApp("/app");
      seedBoard({
        ...whereToInMay,
        items: whereToInMay.items!.map(({ endDate: _end, ...item }) => item),
      });
      summary("Porto").find("[data-cy=place-summary-estimate]").should("have.text", "$122");
      summary("Porto").find("[data-cy=place-summary-missing]").should("have.text", "Add check-in and check-out dates to include stays");
    });

    it("shows a board with no places like the Research tab", () => {
      freshApp("/app");
      seedBoard({
        name: "Copenhagen weekend",
        items: [
          { kind: "stay", name: "Nyhavn flat", price: 200, priceBasis: "night" },
          { kind: "flight", name: "BER → CPH", price: 80, priceBasis: "person" },
        ],
      });
      cy.get("[data-cy=board-view-compare]").should("not.exist");
      cy.get("[data-cy=research-section]")
        .then(($s) => [...$s].map((s) => s.dataset.kind))
        .should("deep.equal", ["stay", "flight"]);
      cy.contains("[data-cy=saved-item]", "Nyhavn flat").should("exist");
    });

    it("compares places → one column each, cheapest marked with ties, back to columns", () => {
      freshApp("/app");
      seedBoard({
        name: "Where to in May?",
        places: ["Lisbon", "Porto", "Seville"],
        items: [
          { kind: "flight", place: "Lisbon", price: 100, priceBasis: "person" },
          { kind: "flight", place: "Porto", price: 100, priceBasis: "person" },
          { kind: "flight", place: "Seville", price: 150, priceBasis: "person" },
        ],
      });
      cy.get("[data-cy=board-view-compare]").click();
      cy.get("[data-cy=compare-place]").should("have.length", 3);
      cy.get("[data-cy=compare-row-estimate] td[data-place=Lisbon] [data-cy=compare-cheapest]").should("exist");
      cy.get("[data-cy=compare-row-estimate] td[data-place=Porto] [data-cy=compare-cheapest]").should("exist");
      cy.get("[data-cy=compare-row-estimate] td[data-place=Seville] [data-cy=compare-cheapest]").should("not.exist");
      cy.get("[data-cy=compare-row-estimate] td[data-place=Seville]").should("contain", "$300");

      cy.get("[data-cy=board-view-columns]").click();
      cy.get("[data-cy=place-column]").should("have.length", 3);
    });

    it("scrolls the compare table sideways inside its box on a phone", () => {
      freshApp("/app", 390);
      seedBoard(whereToInMay);
      cy.get("[data-cy=board-view-compare]").click();
      cy.get("[data-cy=compare-scroll]").should(($box) => {
        expect($box[0].scrollWidth).to.be.greaterThan($box[0].clientWidth);
      });
      cy.document().should((doc) => {
        expect(doc.documentElement.scrollWidth).to.be.at.most(390);
      });
    });
  });

  describe("item panel and moving items", () => {
    const editPorto = () => {
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-select]").click();
      cy.get("[data-cy=item-panel-name]").should("have.text", "Ribeira riverside flat");
      cy.get("[data-cy=field-price-edit]").click();
      cy.get("[data-cy=item-panel-price-input]").clear().type("100");
      // Clicking away saves the field.
      cy.get("[data-cy=item-panel-name]").click();
      cy.get("[data-cy=item-panel-price-input]").should("not.exist");
      cy.get("[data-cy=item-panel-price]").should("have.text", "$100 / night");
    };

    it("edits a price in the side panel → row, summary and Compare update (wide)", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      editPorto();
      cy.get("[data-cy=item-aside]").should("be.visible");
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-price]").should("have.text", "$100 / night");
      summary("Porto").find("[data-cy=place-summary-estimate]").should("have.text", "$222");
      cy.get("[data-cy=board-view-compare]").click();
      cy.get("[data-cy=compare-row-estimate] td[data-place=Porto]").should("contain", "$222");
    });

    it("edits a price in the sheet → row, summary and Compare update (phone)", () => {
      freshApp("/app", 390);
      seedBoard(whereToInMay);
      cy.contains("[data-cy=place-chip]", "Porto").click();
      editPorto();
      cy.get("[data-cy=item-sheet]").should("be.visible");
      cy.get("[data-cy=item-aside]").should("not.exist");
      cy.get("body").type("{esc}");
      cy.get("[data-cy=item-sheet]").should("not.exist");
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-price]").should("have.text", "$100 / night");
      summary("Porto").find("[data-cy=place-summary-estimate]").should("have.text", "$222");
      cy.get("[data-cy=board-view-compare]").click();
      cy.get("[data-cy=compare-row-estimate] td[data-place=Porto]").should("contain", "$222");
    });

    it("shows values as text and edits them in place, one at a time", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-select]").click();
      cy.get("[data-cy=item-panel] select").should("not.exist");
      cy.get("[data-cy=item-panel-status]").should("have.text", "Idea");

      // Enter saves the name.
      cy.get("[data-cy=field-name-edit]").click();
      cy.get("[data-cy=field-name-editor] input").clear().type("River flat{enter}");
      cy.get("[data-cy=item-panel-name]").should("have.text", "River flat");
      cy.focused().should("have.attr", "data-cy", "field-name-edit");

      // Escape discards.
      cy.get("[data-cy=field-name-edit]").click();
      cy.get("[data-cy=field-name-editor] input").clear().type("Nope{esc}");
      cy.get("[data-cy=item-panel-name]").should("have.text", "River flat");

      // Opening another field saves the open one.
      cy.get("[data-cy=field-notes-edit]").click();
      cy.get("[data-cy=item-panel-notes-input]").type("Balcony over the river");
      cy.get("[data-cy=field-price-edit]").click();
      cy.get("[data-cy=item-panel-notes-input]").should("not.exist");
      cy.get("[data-cy=item-panel-notes]").should("have.text", "Balcony over the river");
      cy.get("[data-cy=item-panel-price-input]").should("be.visible");
      cy.get("[data-cy=item-panel] [data-open]").should("have.length", 1);
      cy.get("[data-cy=item-panel-price-input]").type("{esc}");

      // A dropdown saves when a value is picked.
      cy.get("[data-cy=field-status-edit]").click();
      cy.get("[data-cy=field-status-editor] select").select("Shortlisted");
      cy.get("[data-cy=item-panel-status]").should("have.text", "Shortlisted");
      boardItem("River flat").should("exist");
    });

    it("keeps a field open while picking in its calendar, saves on click away", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-select]").click();
      cy.get("[data-cy=field-dates-edit]").click();
      cy.get("[data-cy=item-panel-dates-input]").click();
      cy.get(`[data-day="${may(13)}"]:not([data-outside]) button`).click();
      cy.get(`[data-day="${may(15)}"]:not([data-outside]) button`).click();
      cy.get("[data-cy=item-panel-dates-input]")
        .should("have.attr", "data-from", may(13))
        .and("have.attr", "data-to", may(15));
      cy.get("[data-cy=item-panel-name]").click();
      cy.get("[data-cy=item-panel-dates-input]").should("not.exist");
      cy.get("[data-cy=item-panel-dates]").should("contain", "13").and("contain", "15");
    });

    it("keeps the edit when Escape closes a calendar, saves when focus leaves", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-select]").click();
      cy.get("[data-cy=field-dates-edit]").click();
      cy.get("[data-cy=item-panel-dates-input]").click();
      cy.get(`[data-day="${may(13)}"]:not([data-outside]) button`).click();
      cy.get(`[data-day="${may(15)}"]:not([data-outside]) button`).click();
      cy.get("body").type("{esc}");
      cy.get("[data-day]").should("not.exist");
      cy.get("[data-cy=item-panel-dates-input]")
        .should("have.attr", "data-from", may(13))
        .and("have.attr", "data-to", may(15));

      // Tabbing out of the field saves it.
      cy.get("[data-cy=item-panel-dates-input]").focus();
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.focused().should("have.attr", "data-cy", "field-board-edit");
      cy.get("[data-cy=item-panel-dates-input]").should("not.exist");
      cy.get("[data-cy=item-panel-dates]").should("contain", "13").and("contain", "15");
    });

    it("moves an item from Porto to Lisbon from the row menu → both summaries update", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      summary("Lisbon").find("[data-cy=place-summary-stay]").should("contain", "$142 / night");
      boardItem("Ribeira riverside flat").find("[data-cy=board-item-menu]").click();
      cy.get('[data-cy=board-item-move][data-place="Lisbon"]').click();
      column("Lisbon").should("contain", "Ribeira riverside flat");
      column("Porto").should("not.contain", "Ribeira riverside flat");
      summary("Lisbon").find("[data-cy=place-summary-stay]").should("contain", "$116 / night");
      summary("Porto").find("[data-cy=place-summary-stay]").should("contain", "$140 / night");
    });

    it("moves an item to another place and board from the panel", () => {
      freshApp("/app");
      seedBoard({ name: "Japan food", items: [] });
      seedBoard(whereToInMay);
      boardItem("Casa do Largo").find("[data-cy=board-item-select]").click();
      cy.get("[data-cy=field-place-edit]").click();
      cy.get("[data-cy=item-panel-place-input]").select("Seville");
      cy.get("[data-cy=item-panel-place]").should("have.text", "Seville");
      column("Seville").should("contain", "Casa do Largo");
      cy.get("[data-cy=field-board-edit]").click();
      cy.get("[data-cy=item-panel-board]").select("Japan food");
      cy.contains("[data-cy=board-item]", "Casa do Largo").should("not.exist");
      openBoard("Japan food");
      cy.contains("[data-cy=saved-item]", "Casa do Largo").should("exist");
    });

    it("moves an item to another board and place from the item form", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      cy.get("[data-cy=nav-inbox]").click();
      cy.get("[data-cy=library-save-input]").type("A note to sort{enter}");
      cy.get("[data-cy=inbox-item-edit]").click();
      cy.get("[data-cy=saved-item-form-board]").select("Where to in May?");
      cy.get("[data-cy=saved-item-form-place]").select("Porto");
      cy.get("[data-cy=saved-item-form-save]").click();
      cy.get("[data-cy=inbox-empty]").should("be.visible");
      openBoard("Where to in May?");
      column("Porto").should("contain", "A note to sort");
    });
  });

  describe("plan as a trip", () => {
    it("plans Lisbon → trip with stop and 3 shortlisted items; ideas stay on the board", () => {
      freshApp("/app");
      seedBoard({
        name: "Where to in May?",
        places: ["Lisbon", "Porto"],
        origin: "Berlin",
        items: [
          { kind: "stay", place: "Lisbon", status: "shortlisted", name: "Casa do Largo", startDate: may(12), endDate: may(16) },
          { kind: "flight", place: "Lisbon", status: "shortlisted", name: "BER → LIS", startDate: may(12, "07:05") },
          { kind: "flight", place: "Lisbon", status: "shortlisted", name: "LIS → BER", startDate: may(16, "20:15") },
          { kind: "activity", place: "Lisbon", name: "Sintra day trip" },
          { kind: "note", place: "Lisbon", notes: "Tram 28 early" },
          { kind: "stay", place: "Porto", status: "shortlisted", name: "Ribeira flat" },
        ],
      });
      column("Lisbon").find("[data-cy=place-menu]").click();
      cy.get("[data-cy=place-plan]").should("have.text", "Plan Lisbon as a trip").click();
      cy.get("[data-cy=plan-trip-name]").should("have.value", "Where to in May? — Lisbon");
      cy.get("[data-cy=plan-trip-start]").should("have.value", may(12));
      cy.get("[data-cy=plan-trip-items]").should("contain", "3 shortlisted items");
      cy.get("[data-cy=plan-trip-submit]").click();

      cy.location("pathname").should("match", /^\/app\/trip\//);
      cy.location("search").should("eq", "?tab=research");
      cy.get("[data-cy=research-tab]").should("be.visible");
      cy.contains("Where to in May? — Lisbon").should("exist");
      cy.get("[data-cy=saved-item]").should("have.length", 3);
      cy.contains("[data-cy=saved-item]", "Sintra").should("not.exist");
      cy.contains("[role=tab]", "Itinerary").click();
      cy.contains("Lisbon").should("exist");

      cy.go("back");
      cy.get("[data-cy=board-plan]").should("not.exist");
      cy.get("[data-cy=board-trip-link]").should("contain", "Where to in May? — Lisbon");
      column("Lisbon").should("contain", "Sintra day trip").and("contain", "Tram 28 early");
    });
  });

  describe("export, import and sharing", () => {
    it("opens a shared board → added to the Library with no trip", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      cy.get("[data-cy=nav-library]").click();
      cy.contains("[data-cy=board-card]", "Where to in May?").should("exist");
      cy.get("[data-cy=nav-trips]").click();
      cy.get("[data-cy=empty-state]").should("be.visible");
    });

    it("opens an old trip share link → imported as a trip", () => {
      freshApp("/app");
      const now = Date.now();
      const bundle = {
        v: 1,
        trip: { id: "t", name: "Shared Lisbon", createdAt: now, updatedAt: now },
        stops: [{ id: "s", name: "Lisbon", tripId: "t", createdAt: now, updatedAt: now }],
        accommodations: [],
        transports: [],
        expenses: [],
      };
      visit(`/?import=${compressToEncodedURIComponent(JSON.stringify(bundle))}`);
      cy.get("[data-cy=import-title]").should("contain", "trip");
      cy.get("[data-cy=import-confirm]").click();
      cy.location("pathname").should("match", /^\/app\/trip\//);
      cy.contains("Shared Lisbon").should("exist");
    });

    /** Capture the next exported file's text. */
    const captureExport = () => {
      cy.window().then((win) => {
        cy.stub(win.URL, "createObjectURL")
          .callsFake((blob: Blob) => {
            void blob.text().then((text) => {
              (win as unknown as { exported: string }).exported = text;
            });
            return "blob:stub";
          })
          .as("download");
      });
    };

    const importFile = (data: unknown) => {
      cy.get("input[type=file]").selectFile(
        {
          contents: Cypress.Buffer.from(JSON.stringify(data)),
          fileName: "backup.json",
          mimeType: "application/json",
        },
        { force: true },
      );
      cy.contains("App data imported.").should("be.visible");
    };

    it("exports and imports → boards and items' board links come back", () => {
      freshApp("/app");
      seedBoard(whereToInMay);
      visit("/app/settings");
      captureExport();
      cy.contains("button", "Export App Data").click();
      cy.window().its("exported").should("be.a", "string").then((text) => {
        const data = JSON.parse(text as unknown as string);
        expect(data.data.boards).to.have.length(1);
        expect(data.data.savedItems[0].boardId).to.eq(data.data.boards[0].id);
        cy.contains("button", "Delete All Data").click();
        cy.get("[role=alertdialog]").contains("button", "Delete all data").click();
        // Wait for the whole reset to finish, not just the boards removal:
        // an import that overlaps it gets wiped or has its status overwritten.
        cy.contains("All app data deleted.").should("be.visible");
        cy.get("[data-cy=nav-board]").should("not.exist");
        importFile(data);
      });
      openBoard("Where to in May?");
      column("Porto").should("contain", "Ribeira riverside flat");
      summary("Porto").find("[data-cy=place-summary-estimate]").should("have.text", "$238");
    });

    it("imports an export from before boards → its trip gets a board, once", () => {
      freshApp("/app/settings");
      const now = Date.now();
      const item = (i: number) => ({
        id: `old-${i}`,
        tripId: "trip-1",
        kind: "link",
        status: "idea",
        url: `https://example.com/${i}`,
        platform: "example.com",
        createdAt: now + i,
        updatedAt: now + i,
      });
      importFile({
        version: 1,
        exportedAt: new Date().toISOString(),
        preferences: { theme: null },
        data: {
          trips: [{ id: "trip-1", name: "Lisbon with the crew", createdAt: now, updatedAt: now }],
          stops: [],
          accommodations: [],
          transports: [],
          expenses: [],
          savedItems: [item(1), item(2), item(3)],
          settings: [
            {
              id: "user-settings",
              defaultCurrency: "USD",
              language: "en",
              timezone: "UTC",
              dateFormat: "yyyy-MM-dd",
            },
          ],
        },
      });
      cy.get("[data-cy=nav-inbox-count]").should("not.exist");
      cy.contains("[data-cy=nav-board]", "Lisbon with the crew").should("contain", "3");

      // Reloading makes no second board.
      cy.reload();
      cy.get("[data-cy=nav-board]").should("have.length", 1);

      // The trip's Research tab still shows them.
      cy.get("[data-cy=nav-trips]").click();
      cy.get("[data-cy=trip-card]").click();
      cy.get("[data-cy=research-tab-trigger]").click();
      cy.get("[data-cy=saved-item]").should("have.length", 3);
    });
  });
});
