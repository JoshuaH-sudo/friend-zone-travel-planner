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
    freshApp("/app");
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

  /** Pick one of the board's places in the destination dropdown. */
  const chooseDestination = (name: string) => {
    cy.get("[data-cy=search-destination-input]").clear().type(name);
    cy.contains("[data-cy=destination-option]", name).click();
    cy.get("[data-cy=destination-options]").should("not.exist");
  };

  const stayCard = (name: string) =>
    cy.contains("[data-cy=saved-stay-card]", name);

  it("shows the board's saved links beside the search → groups them by destination", () => {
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
    cy.get("[data-cy=saved-stay-card]").should("have.length", 2);
    stayCard("Ribeira flat")
      .find("[data-cy=saved-stay-name]")
      .should("have.attr", "href", "https://www.booking.com/hotel/pt/ribeira.html");

    cy.get("[data-cy=saved-stays-group-by-destination]").should("have.attr", "aria-checked", "true");
    cy.get("[data-cy=saved-stay-group-name]").should("have.length", 2);
    cy.get("[data-cy=saved-stay-group][data-destination=Lisbon]").should("contain", "Alfama loft");
    cy.get("[data-cy=saved-stay-group][data-destination=Porto]").should("contain", "Ribeira flat");
    cy.get("[data-cy=saved-stay-destination]").should("not.exist");
    // Grouped another way, each link names its destination.
    cy.get("[data-cy=saved-stays-group-by-platform]").click();
    stayCard("Alfama loft").find("[data-cy=saved-stay-destination]").should("have.text", "Lisbon");
    stayCard("Ribeira flat").find("[data-cy=saved-stay-destination]").should("have.text", "Porto");
    cy.get("[data-cy=saved-stays-group-by-destination]").click();

    chooseDestination("Lisbon");
    pasteLink("https://www.airbnb.com/rooms/42");
    cy.get("[data-cy=saved-stay-group][data-destination=Lisbon] [data-cy=saved-stay-card]")
      .should("have.length", 2);
    pasteLink("https://www.airbnb.com/rooms/42");
    cy.get("[data-cy=saved-stay-error]").should("be.visible");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 3);
  });

  it("saves a flight link with the search's airports → shown on the board", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("Potsdam{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "BER");
    chooseDestination("Lisbon");
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "LIS");
    pasteLink("https://www.skyscanner.de/transport/flights/ber/lis/");
    cy.get("[data-cy=saved-stay-group][data-destination=Lisbon]")
      .find("[data-cy=flight-summary-outbound]")
      .should("contain.text", "Potsdam (BER) → Lisbon (LIS)");

    // The flight's form offers the board's places, as the search does.
    cy.get("[data-cy=saved-stay-group][data-destination=Lisbon]")
      .find("[data-cy=flight-summary]")
      .closest("[data-cy=saved-stay-card]")
      .find("[data-cy=saved-stay-edit]")
      .click();
    cy.get("[data-cy=flight-outbound-toPlace]").should("have.value", "Lisbon").clear();
    cy.get("[data-cy=destination-option]").should("contain", "Lisbon").and("contain", "Porto");
    cy.contains("[data-cy=destination-option]", "Porto").click();
    cy.get("[data-cy=flight-outbound-toPlace]").should("have.value", "Porto");
    cy.get("[data-cy=flight-outbound-to]").should("have.value", "OPO");
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=flight-summary-outbound]").should(
      "contain.text",
      "Potsdam (BER) → Porto (OPO)",
    );

    showColumns();
    // The flight now goes to Porto, so it is filed there. Column cards are
    // short on room: just the codes.
    column("Porto")
      .find("[data-cy=board-item][data-kind=flight] [data-cy=flight-summary]")
      .should("contain.text", "BER → OPO");
    column("Lisbon").find("[data-cy=board-item][data-kind=flight]").should("not.exist");
  });

  it("adds places from a flight's From and To → filed under both, in both columns", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    pasteLink("https://www.skyscanner.de/transport/flights/ber/tyo/");
    cy.get("[data-cy=flight-summary]")
      .closest("[data-cy=saved-stay-card]")
      .find("[data-cy=saved-stay-edit]")
      .click();

    // From and To offer to add a new place, as the search does.
    cy.get("[data-cy=flight-outbound-fromPlace]").clear().type("Berlin");
    cy.contains("[data-cy=origin-create]", "Berlin").click();
    cy.contains("Added Berlin to places").should("be.visible");
    cy.get("[data-cy=flight-outbound-toPlace]").clear().type("Tokyo");
    cy.contains("[data-cy=destination-create]", "Tokyo").click();
    cy.contains("Added Tokyo to places").should("be.visible");
    cy.get("[data-cy=flight-outbound-toPlace]").should("have.value", "Tokyo");
    cy.get("[data-cy=saved-stay-save]").click();

    // The saved list has it under both places.
    cy.get("[data-cy=saved-stay-group][data-destination=Berlin]")
      .find("[data-cy=flight-summary]")
      .should("contain.text", "Berlin");
    cy.get("[data-cy=saved-stay-group][data-destination=Tokyo]")
      .find("[data-cy=flight-summary]")
      .should("contain.text", "Tokyo");

    // So do the place columns.
    showColumns();
    column("Berlin").find("[data-cy=board-item][data-kind=flight]").should("have.length", 1);
    column("Tokyo").find("[data-cy=board-item][data-kind=flight]").should("have.length", 1);
  });

  it("edits and removes a saved link → the board item changes too", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    stayCard("Ribeira flat").find("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-name]").clear().type("Ribeira riverside flat");
    cy.get("[data-cy=saved-stay-edit-price]").clear().type("95");
    cy.get("[data-cy=saved-stay-save]").click();
    stayCard("Ribeira riverside flat").should("exist");
    cy.get("[data-cy=board-view-columns]").click();
    column("Porto").should("contain", "Ribeira riverside flat");
    cy.get("[data-cy=board-view-research]").click();
    stayCard("Ribeira riverside flat").find("[data-cy=saved-stay-remove]").click();
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=board-view-columns]").click();
    column("Porto").find("[data-cy=board-item]").should("have.length", 0);
  });

  it("keeps showing the link after a price is added → named links show their URL too", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    stayCard("Ribeira flat")
      .find("[data-cy=saved-stay-url]")
      .should("have.text", "booking.com/hotel/pt/ribeira.html");

    pasteLink("https://www.airbnb.com/rooms/42");
    stayCard("airbnb.com/rooms/42").find("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-price]").clear().type("80");
    cy.get("[data-cy=saved-stay-save]").click();
    stayCard("airbnb.com/rooms/42")
      .find("[data-cy=saved-stay-name]")
      .should("contain.text", "airbnb.com/rooms/42")
      .and("have.attr", "href", "https://www.airbnb.com/rooms/42");
    stayCard("airbnb.com/rooms/42").find("[data-cy=saved-stay-url]").should("not.exist");
  });

  it("prefills the leading place and the travellers → changes with the place", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-destination-input]").should("have.value", "Porto");
    cy.get("[data-cy=search-adults-input]").should("have.value", "4");
    cy.get("[data-cy=provider-link-booking]")
      .invoke("attr", "href")
      .should("contain", "Porto");
    // The destination is a searchable dropdown of the board's places.
    cy.get("[data-cy=search-destination-input]").clear().type("lis");
    cy.get("[data-cy=destination-option]").should("have.length", 1);
    cy.get("[data-cy=destination-create]").should("exist");
    cy.get("[data-cy=search-destination-input]").type("bon");
    cy.get("[data-cy=destination-create]").should("not.exist");
    cy.get("[data-cy=search-destination-input]").type("{enter}");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Lisbon");
    cy.get("[data-cy=board-search-saved]").should("contain", "Saved to Lisbon");
    // The board's own paste bar gives way to the saved links input.
    cy.get("[data-cy=research-paste]").should("not.exist");
    cy.get("[data-cy=saved-stay-input]").should("have.length", 1);
  });

  it("remembers the airport chosen for each place", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-destination-input]").should("have.value", "Porto");
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "OPO");
    // A code chosen for Porto is kept with the place.
    cy.get("[data-cy=search-destinationCode-input]").clear().type("FAO");
    cy.location("pathname").then((path) => visit(path));
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "FAO");
    cy.get("[data-cy=search-destinationCode-note]").should(
      "contain",
      "Saved for this place",
    );
    // Other places fill in as usual, and Porto's code comes back.
    cy.get("[data-cy=search-destination-input]").clear().type("Lisbon{enter}");
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "LIS");
    cy.get("[data-cy=search-destination-input]").clear().type("Porto{enter}");
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "FAO");
    // From picks board places too, and gets the same saved code.
    cy.get("[data-cy=search-origin-input]").clear().type("Porto{enter}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "FAO");
    // Clearing it goes back to the airport found for the place.
    cy.get("[data-cy=search-destinationCode-input]").clear().blur();
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "OPO");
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
    chooseDestination("Lisbon");
    cy.get("[data-cy=board-search-saved]").should("contain", "Lisbon");
    pasteLink("https://www.airbnb.com/rooms/42");
    cy.contains("Saved to Lisbon").should("be.visible");

    cy.get("[data-cy=board-view-columns]").click();
    column("Lisbon").find("[data-cy=board-item]").should("have.length", 2);
    column("Porto").find("[data-cy=board-item]").should("have.length", 1);
    boardItem("Airbnb").find("[data-cy=board-item-select]").click();
    cy.get("[data-cy=field-dates-edit]").click();
    cy.get("[data-cy=item-panel-dates-input]")
      .should("have.attr", "data-from", checkIn)
      .and("have.attr", "data-to", checkOut);
  });

  it("adds a new destination from the + button in the input → same as the list option", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    // A board place, also with its country: nothing to add.
    cy.get("[data-cy=search-destination-input]").clear().type("Lisbon");
    cy.get("[data-cy=destination-create-button]").should("not.exist");
    cy.get("[data-cy=search-destination-input]").type(", Portugal");
    cy.get("[data-cy=destination-create-button]").should("not.exist");
    // A new place: the button shows while the field is in use, with its
    // tooltip text as its name, and stays out of the tab order.
    cy.get("[data-cy=search-destination-input]").clear().type("Madrid");
    cy.get("[data-cy=destination-create-button]")
      .should("have.attr", "aria-label", "Add “Madrid” to this board's places")
      .and("have.attr", "tabindex", "-1");
    cy.get("[data-cy=search-destination-input]").blur();
    cy.get("[data-cy=destination-create-button]").should("not.exist");
    cy.get("[data-cy=search-destination-input]").focus();
    cy.get("[data-cy=destination-create-button]").click();
    cy.contains("Added Madrid to places").should("be.visible");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Madrid");
    // Now on the board, so the button goes away.
    cy.get("[data-cy=destination-create-button]").should("not.exist");
    cy.get("[data-cy=board-search-saved]").should("contain", "Saved to Madrid");
  });

  it("adds a new destination to the places → saves links to it", () => {
    seed();
    cy.get("[data-cy=board-view-research]").click();
    cy.get("[data-cy=search-destination-input]").clear().type("Madrid");
    cy.get("[data-cy=destination-option]").should("not.exist");
    cy.get("[data-cy=destination-create]").should("contain", "Add “Madrid” to places").click();
    cy.contains("Added Madrid to places").should("be.visible");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Madrid");
    cy.get("[data-cy=provider-link-booking]")
      .invoke("attr", "href")
      .should("contain", "Madrid");
    cy.get("[data-cy=board-search-saved]").should("contain", "Saved to Madrid");
    pasteLink("https://www.airbnb.com/rooms/77");
    cy.contains("Saved to Madrid").should("be.visible");

    cy.get("[data-cy=board-view-columns]").click();
    column("Madrid").find("[data-cy=board-item]").should("have.length", 1);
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
    freshApp("/app");
    cy.visit("/app/research", {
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
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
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
      cy.get("[data-cy=search-copy-stays]").should("be.checked");
      cy.contains("Add my 2 saved stays");
      cy.get("[data-cy=board-form-save]").click();
    });
    cy.location("pathname").should("match", /^\/app\/board\//);
    cy.get("[data-cy=board-title]").should("have.text", "Lisbon");
    cy.get("[data-cy=board-travellers]").should("have.text", "4 friends");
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
