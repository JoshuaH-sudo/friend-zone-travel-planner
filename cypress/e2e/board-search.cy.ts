// E2E tests for researching inside a board and starting a board from /research.
import { boardItem, column, freshApp, seedBoard, showColumns, visit, year } from "../support/boards";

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

describe("Research in a board", () => {
  const seed = () => {
    freshApp("/");
    seedBoard({
      name: "Where to in March?",
      places: ["Lisbon", "Porto"],
      leading: "Porto",
      travellers: 4,
      items: [
        { kind: "stay", place: "Lisbon", url: "https://www.vrbo.com/1234", name: "Alfama loft" },
        { kind: "stay", place: "Porto", url: "https://www.booking.com/hotel/pt/ribeira.html", name: "Ribeira flat" },
      ],
    });
  };

  it("opens on the Research view, listed first", () => {
    seed();
    cy.location("pathname").then((path) => visit(path));
    cy.get("[data-cy=board-view-switch] button")
      .first()
      .should("have.attr", "data-cy", "board-view-research")
      .and("have.attr", "aria-pressed", "true")
      .and("have.text", "Research");
    cy.get("[data-cy=board-search]").should("be.visible");
  });

  const pasteLink = (url: string) =>
    cy.get("[data-cy=saved-stay-input]").trigger("paste", {
      clipboardData: { getData: () => url },
    });

  it("shows the saved links beside the search, like /research, for the chosen place", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=board-search-saved]").then(($left) => {
      cy.get("[data-cy=accommodation-search-section]").then(($right) => {
        expect($left[0].getBoundingClientRect().right).to.be.lessThan(
          $right[0].getBoundingClientRect().left,
        );
      });
    });
    cy.get("[data-cy=board-search-saved]").should("contain", "Saved to Porto");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-name]")
      .should("contain", "Ribeira flat")
      .and("have.attr", "href", "https://www.booking.com/hotel/pt/ribeira.html");

    cy.get("[data-cy=board-search-place]").select("Lisbon");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-name]").should("contain", "Alfama loft");

    pasteLink("https://www.airbnb.com/rooms/42");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 2);
    pasteLink("https://www.airbnb.com/rooms/42");
    cy.get("[data-cy=saved-stay-error]").should("be.visible");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 2);
  });

  it("edits and removes a saved link → the board item changes too", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-name]").clear().type("Ribeira riverside flat");
    cy.get("[data-cy=saved-stay-edit-price]").clear().type("95");
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-name]").should("contain", "Ribeira riverside flat");
    cy.get("[data-cy=board-view-columns]").click();
    column("Porto").should("contain", "Ribeira riverside flat");
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=saved-stay-remove]").click();
    cy.get("[data-cy=saved-stays-empty]").should("be.visible");
    cy.get("[data-cy=board-view-columns]").click();
    column("Porto").find("[data-cy=board-item]").should("have.length", 0);
  });

  it("prefills the leading place and the travellers → changes with the place", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=board-search-place] option:selected").should("have.text", "Porto");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Porto");
    cy.get("[data-cy=search-adults-input]").should("have.value", "4");
    cy.get("[data-cy=provider-link-booking]")
      .invoke("attr", "href")
      .should("contain", "Porto");
    cy.get("[data-cy=board-search-place]").select("Lisbon");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Lisbon");
    // The board's own paste bar gives way to the saved links input.
    cy.get("[data-cy=research-paste]").should("not.exist");
    cy.get("[data-cy=saved-stay-input]").should("have.length", 1);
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
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-dates-input]")
      .should("have.attr", "data-from", checkIn)
      .and("have.attr", "data-to", checkOut);
    cy.get("[data-cy=board-search-place]").select("Lisbon");
    cy.get("[data-cy=board-search-saved]").should("contain", "Lisbon");
    pasteLink("https://www.airbnb.com/rooms/42");
    cy.contains("Saved to Lisbon").should("be.visible");

    cy.get("[data-cy=board-view-columns]").click();
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 2);
    column("Porto").find("[data-cy=board-item]").should("have.length", 1);
    boardItem("Airbnb").find("[data-cy=board-item-select]").click();
    cy.get("[data-cy=item-panel-edit]").click();
    cy.get("[data-cy=saved-item-form-dates]")
      .should("have.attr", "data-from", checkIn)
      .and("have.attr", "data-to", checkOut);
  });

  it("keeps the /research dates apart from a board's", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-dates-input]").should("not.have.attr", "data-from");
    cy.window().then((win) => {
      expect(win.localStorage.getItem("fzt-search-dates")).to.equal(null);
    });
  });
});

describe("New board from /research", () => {
  const visitSearch = () => {
    freshApp("/");
    cy.visit("/research", {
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
    showColumns();
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 2);
    boardItem("Alfama loft").find("[data-cy=board-item-price]").should("contain", "/ night");
    boardItem("Baixa hotel").should("exist");
    // The saved stays on /research are left as they were.
    cy.window().then((win) => {
      expect(JSON.parse(win.localStorage.getItem("fzt-saved-stays") ?? "[]")).to.have.length(2);
    });
  });

  it("leaves the saved stays out when unticked", () => {
    visitSearch();
    cy.get("[data-cy=search-copy-stays]").uncheck();
    cy.get("[data-cy=board-form-save]").click();
    cy.get("[data-cy=board-title]").should("have.text", "Lisbon");
    showColumns();
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 0);
  });
});
