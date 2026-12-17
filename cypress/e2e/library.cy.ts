// E2E tests for the Library home page, the Inbox and the navigation.
import { column, freshApp, openBoard, seedBoard, visit } from "../support/boards";

const mayBoard = {
  name: "Where to in May?",
  places: ["Lisbon", "Porto", "Seville"],
};

const save = (text: string) => {
  cy.get("[data-cy=library-save-input]").type(text);
  cy.get("[data-cy=library-save-submit]").click();
};

const tile = (text: string) => cy.contains("[data-cy=item-tile]", text);

describe("Library", () => {
  it("first visit → save box and an invitation to create a first board", () => {
    freshApp("/app");
    cy.get("[data-cy=library-save]").should("be.visible");
    cy.get("[data-cy=library-empty]").should("be.visible");
    cy.get("[data-cy=library-first-board]").click();
    cy.get("[data-cy=board-form]").should("not.exist");
    cy.location("pathname").should("match", /^\/app\/board\//);
    cy.get("[data-cy=board-title]").should("have.text", "Untitled board");
  });

  it("pastes a link without choosing a board → saved to the Inbox", () => {
    freshApp("/app");
    cy.get("[data-cy=library-save-board]").should("have.value", "");
    cy.get("[data-cy=library-save-input]").trigger("paste", {
      clipboardData: { getData: () => "Look: https://www.airbnb.com/rooms/123" },
    });
    tile("Airbnb")
      .should("have.attr", "data-kind", "stay")
      .find("[data-cy=item-tile-where]")
      .should("have.text", "Inbox · not sorted");
    cy.get("[data-cy=library-empty]").should("not.exist");
    cy.get("[data-cy=nav-inbox-count]").should("have.text", "1");
  });

  it("saves to a board → put in the place its link names", () => {
    freshApp("/app");
    seedBoard(mayBoard);
    cy.get("[data-cy=nav-library]").click();
    cy.get("[data-cy=library-save-board]").select("Where to in May?");
    save("https://www.booking.com/hotel/pt/porto/ribeira.html");
    tile("Booking.com")
      .find("[data-cy=item-tile-where]")
      .should("have.text", "Where to in May? · Porto");
    cy.get("[data-cy=nav-inbox-count]").should("not.exist");
  });

  it("saves a link naming two places → no place", () => {
    freshApp("/app");
    seedBoard(mayBoard);
    cy.get("[data-cy=nav-library]").click();
    cy.get("[data-cy=library-save-board]").select("Where to in May?");
    save("https://example.com/lisbon-or-porto");
    tile("example.com")
      .find("[data-cy=item-tile-where]")
      .should("have.text", "Where to in May?");
  });

  it("shows board cards and filters Recently saved by kind", () => {
    freshApp("/app");
    seedBoard({
      ...mayBoard,
      travellers: 4,
      items: [
        { kind: "stay", place: "Lisbon", name: "Casa do Largo" },
        { kind: "flight", place: "Porto", name: "BER → OPO" },
        { kind: "note", notes: "Leave after 17:00 on Friday" },
      ],
    });
    cy.get("[data-cy=nav-library]").click();
    cy.contains("[data-cy=board-card]", "Where to in May?").within(() => {
      cy.contains("Comparing 3 places");
      cy.contains("4 people");
      cy.get("[data-cy=board-card-places] li").should("have.length", 3);
      cy.get("[data-cy=board-card-counts]").should("have.text", "1 stay · 1 flight · 1 note");
    });
    cy.get("[data-cy=item-tile]").should("have.length", 3);
    cy.get("[data-cy=library-filter-flight]").click();
    cy.get("[data-cy=item-tile]").should("have.length", 1).and("contain", "BER → OPO");
    cy.get("[data-cy=library-filter-all]").click();
    cy.get("[data-cy=item-tile]").should("have.length", 3);
  });

  it("opens the Library at / → Trips in the navigation opens the trips list", () => {
    freshApp("/app");
    cy.get("[data-cy=library]").should("exist");
    cy.get("[data-cy=nav-trips]").click();
    cy.location("pathname").should("eq", "/app/trips");
    cy.get("[data-cy=plan-trip-button]").should("be.visible");
  });
});

describe("Inbox", () => {
  it("sorts an item with seville in its URL → lands in the Seville column", () => {
    freshApp("/app");
    seedBoard(mayBoard);
    visit("/app/inbox");
    cy.get("[data-cy=inbox-empty]").should("be.visible");
    save("https://example.com/guides/seville-day-trips");
    cy.get("[data-cy=inbox-item]").should("have.length", 1);
    cy.get("[data-cy=inbox-item-board]").select("Where to in May?");
    cy.get("[data-cy=inbox-empty]").should("be.visible");
    openBoard("Where to in May?");
    column("Seville").should("contain", "seville-day-trips");
  });
});

describe("Navigation", () => {
  it("lists Library, Inbox with its count, Trips, Research, boards and Settings on wide screens", () => {
    freshApp("/app");
    seedBoard(mayBoard);
    visit("/app");
    save("A thought");
    cy.get("[data-cy=sidebar]").within(() => {
      cy.get("[data-cy=nav-library]").should("have.attr", "aria-current", "page");
      cy.get("[data-cy=nav-inbox-count]").should("have.text", "1");
      cy.get("[data-cy=nav-trips]").should("have.attr", "href", "/app/trips");
      cy.get("[data-cy=nav-research-link]").should("have.attr", "href", "/app/research");
      cy.get("[data-cy=nav-settings]").should("have.attr", "href", "/app/settings");
      cy.contains("[data-cy=nav-board]", "Where to in May?").click();
    });
    cy.location("pathname").should("match", /^\/app\/board\//);
    cy.get("[data-cy=bottom-nav]").should("not.exist");
  });

  it("shows a bottom bar with Boards, Inbox, Research and Trips on phones", () => {
    freshApp("/app", 390);
    save("A thought");
    cy.get("[data-cy=sidebar]").should("not.exist");
    cy.get("[data-cy=bottom-nav] a").should("have.length", 4);
    cy.get("[data-cy=bottom-nav] [data-cy=nav-inbox-count]").should("have.text", "1");
    cy.get("[data-cy=bottom-nav] [data-cy=nav-inbox]").click();
    cy.location("pathname").should("eq", "/app/inbox");
    cy.get("[data-cy=bottom-nav] [data-cy=nav-trips]").click();
    cy.location("pathname").should("eq", "/app/trips");
    cy.get("[data-cy=bottom-nav] [data-cy=nav-library]").click();
    cy.get("[data-cy=library]").should("exist");
    cy.document().should((doc) => {
      expect(doc.documentElement.scrollWidth).to.be.at.most(390);
    });
  });
});
