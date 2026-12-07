// E2E tests for searching inside a board and starting a board from /search.
import { boardItem, column, freshApp, seedBoard, year } from "../support/boards";

const checkIn = `${year}-03-10`;
const checkOut = `${year}-03-14`;

/** Dates as the search dates provider stores them. */
const datesState = JSON.stringify({
  options: [{ id: "d1", checkIn, checkOut }],
  activeId: "d1",
});

const savedStays = JSON.stringify([
  {
    id: "s1",
    url: "https://www.airbnb.com/rooms/111",
    name: "Alfama loft",
    price: 120,
    currency: "EUR",
    priceBasis: "night",
    checkIn,
    checkOut,
  },
  {
    id: "s2",
    url: "https://www.booking.com/hotel/pt/baixa.html",
    name: "Baixa hotel",
  },
]);

describe("Search in a board", () => {
  const seed = () => {
    freshApp("/");
    seedBoard({
      name: "Where to in March?",
      places: ["Lisbon", "Porto"],
      leading: "Porto",
      travellers: 4,
    });
  };

  it("prefills the leading place and the travellers → changes with the place", () => {
    seed();
    cy.get("[data-cy=board-view-search]").click();
    cy.get("[data-cy=board-search-place] option:selected").should("have.text", "Porto");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Porto");
    cy.get("[data-cy=search-adults-input]").should("have.value", "4");
    cy.get("[data-cy=provider-link-booking]")
      .invoke("attr", "href")
      .should("contain", "Porto");
    cy.get("[data-cy=board-search-place]").select("Lisbon");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Lisbon");
    // The board's own paste bar is replaced by the search's save bar.
    cy.get("[data-cy=research-paste]").should("have.length", 1);
  });

  it("saves a found link into the chosen place with the board's search dates", () => {
    seed();
    cy.location("pathname").then((path) => {
      const boardId = path.split("/").pop();
      cy.window().then((win) =>
        win.localStorage.setItem(`fzt-search-dates:${boardId}`, datesState),
      );
    });
    cy.reload();
    cy.get("[data-cy=board-view-search]").click();
    cy.get("[data-cy=search-dates-input]")
      .should("have.attr", "data-from", checkIn)
      .and("have.attr", "data-to", checkOut);
    cy.get("[data-cy=board-search-place]").select("Lisbon");
    cy.get("[data-cy=board-search-save]").should("contain", "Lisbon");
    cy.get("[data-cy=board-search-save] input").trigger("paste", {
      clipboardData: { getData: () => "https://www.airbnb.com/rooms/42" },
    });
    cy.contains("Saved to Lisbon").should("be.visible");

    cy.get("[data-cy=board-view-columns]").click();
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 1);
    column("Porto").find("[data-cy=board-item]").should("have.length", 0);
    boardItem("Airbnb").find("[data-cy=board-item-select]").click();
    cy.get("[data-cy=item-panel-edit]").click();
    cy.get("[data-cy=saved-item-form-dates]")
      .should("have.attr", "data-from", checkIn)
      .and("have.attr", "data-to", checkOut);
  });

  it("keeps the /search dates apart from a board's", () => {
    seed();
    cy.get("[data-cy=board-view-search]").click();
    cy.get("[data-cy=search-dates-input]").should("not.have.attr", "data-from");
    cy.window().then((win) => {
      expect(win.localStorage.getItem("fzt-search-dates")).to.equal(null);
    });
  });
});

describe("New board from /search", () => {
  const visitSearch = () => {
    freshApp("/");
    cy.visit("/search", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
        win.localStorage.setItem("fzt-search-dates", datesState);
        win.localStorage.setItem("fzt-saved-stays", savedStays);
      },
      onLoad(win) {
        const style = win.document.createElement("style");
        style.textContent = "nextjs-portal { display: none !important; }";
        win.document.head.appendChild(style);
      },
    });
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
    cy.get("[data-cy=search-destination-input]").type("Lisbon");
    cy.get("[data-cy=search-adults-input]").clear().type("3");
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-input-0]").type("8");
    cy.get("[data-cy=search-create-board]").click();
  };

  it("prefills the board from the search → copies the saved stays into the place", () => {
    visitSearch();
    cy.get("[data-cy=board-form]").within(() => {
      cy.get("[data-cy=board-form-name]").should("have.value", "Lisbon");
      cy.get("[data-cy=board-form-places]").should("have.value", "Lisbon");
      cy.get("[data-cy=board-form-travellers]").should("have.value", "4");
      cy.get("[data-cy=board-form-nights]").should("have.value", "4");
      cy.get("[data-cy=search-copy-stays]").should("be.checked");
      cy.contains("Add my 2 saved stays");
      cy.get("[data-cy=board-form-save]").click();
    });
    cy.location("pathname").should("match", /^\/board\//);
    cy.get("[data-cy=board-title]").should("have.text", "Lisbon");
    cy.get("[data-cy=board-details]").should("contain", "4 nights");
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 2);
    boardItem("Alfama loft").find("[data-cy=board-item-price]").should("contain", "/ night");
    boardItem("Baixa hotel").should("exist");
    // The saved stays on /search are left as they were.
    cy.window().then((win) => {
      expect(JSON.parse(win.localStorage.getItem("fzt-saved-stays") ?? "[]")).to.have.length(2);
    });
  });

  it("leaves the saved stays out when unticked", () => {
    visitSearch();
    cy.get("[data-cy=search-copy-stays]").uncheck();
    cy.get("[data-cy=board-form-save]").click();
    cy.get("[data-cy=board-title]").should("have.text", "Lisbon");
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 0);
  });
});
