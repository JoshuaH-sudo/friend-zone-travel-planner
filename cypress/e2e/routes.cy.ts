// E2E tests for the Routes view on boards and the Routes tab on trips:
// routes worked out from saved items, toggling them, remembering the
// choice, and the phone layout. The map itself may not draw in a headless
// browser, so the tests check the list and the shown route keys.
import { compressToEncodedURIComponent } from "lz-string";
import { freshApp, may, seedBoard, visit, type SeedBoard } from "../support/boards";

const leg = (fromPlace: string, toPlace: string, depart: string) => ({
  fromPlace,
  toPlace,
  depart,
});

/** Two ways from Lisbon to Porto between the same stays, plus a stray flight. */
const portugal: SeedBoard = {
  name: "Portugal in May",
  places: ["Lisbon", "Porto"],
  origin: "Berlin",
  travellers: 2,
  items: [
    {
      kind: "flight",
      name: "BER ⇄ LIS/OPO",
      price: 180,
      priceBasis: "person",
      startDate: may(1),
      flight: { outbound: leg("Berlin", "Lisbon", may(1, "08:00")), return: leg("Porto", "Berlin", may(7, "18:00")) },
    },
    { kind: "stay", place: "Lisbon", name: "Casa do Largo", price: 300, priceBasis: "total", startDate: may(1), endDate: may(4) },
    { kind: "stay", place: "Porto", name: "Ribeira flat", price: 280, priceBasis: "total", startDate: may(4), endDate: may(7) },
    { kind: "train", name: "CP Alfa", price: 40, priceBasis: "total", startDate: may(4), flight: { outbound: leg("Lisbon", "Porto", may(4, "10:00")) } },
    { kind: "flight", name: "LIS → OPO hop", price: 30, priceBasis: "person", startDate: may(4), flight: { outbound: leg("Lisbon", "Porto", may(4, "07:00")) } },
    { kind: "flight", name: "Madrid detour", startDate: may(2), flight: { outbound: leg("Berlin", "Madrid", may(2)) } },
  ],
};

const rows = () => cy.get("[data-cy=route-row]");
const shownKeys = () =>
  cy.get("[data-cy=route-map-box]").invoke("attr", "data-shown");

const openRoutes = () => {
  cy.get("[data-cy=board-view-routes]").click();
  cy.location("search").should("eq", "?view=routes");
};

describe("Routes", () => {
  it("lists the planned order and one route per way through the options", () => {
    freshApp("/app");
    seedBoard(portugal);
    openRoutes();

    rows().should("have.length", 3);
    rows().first().should("have.attr", "data-route-kind", "planned")
      .and("contain", "Planned order")
      .and("contain", "Berlin → Lisbon → Porto → Berlin");
    cy.get("[data-route-kind=derived]").each(($row) => {
      cy.wrap($row).find("[data-cy=route-title]")
        .should("have.text", "Berlin → Lisbon → Porto → Berlin");
    });

    // The train route (360 + 300 + 40 + 280) beats the flight hop (… + 60).
    cy.contains("[data-cy=route-row]", "$980").within(() => {
      cy.get("[data-cy=route-cheapest]").should("exist");
      cy.contains("summary", "5 items").click();
      cy.get("[data-cy=route-step]").should("contain", "CP Alfa").and("not.contain", "LIS → OPO hop");
    });
    cy.contains("[data-cy=route-row]", "$1,000").find("[data-cy=route-cheapest]").should("not.exist");
    cy.get("[data-cy=routes-unrouted]").should("contain", "Madrid detour");
  });

  it("shows the best route by default, toggles more and remembers them", () => {
    freshApp("/app");
    seedBoard(portugal);
    openRoutes();

    cy.contains("[data-cy=route-row]", "$980").should("have.attr", "data-shown", "true");
    shownKeys().should("not.contain", ",");

    cy.contains("[data-cy=route-row]", "$1,000").find("[data-cy=route-toggle]").check();
    cy.get("[data-cy=route-row][data-shown=true]").should("have.length", 2);
    shownKeys().should("contain", ",");

    cy.reload();
    cy.get("[data-cy=route-row][data-shown=true]").should("have.length", 2);

    cy.get("[data-cy=routes-hide-all]").click();
    cy.get("[data-cy=route-row][data-shown=true]").should("have.length", 0);
    cy.get("[data-cy=routes-show-all]").click();
    cy.get("[data-cy=route-row][data-shown=true]").should("have.length", 3);
  });

  it("opens an item from a route in the item panel", () => {
    freshApp("/app");
    seedBoard(portugal);
    openRoutes();
    cy.contains("[data-cy=route-row]", "$980").within(() => {
      cy.contains("summary", "5 items").click();
      cy.contains("[data-cy=route-step]", "Casa do Largo").click();
    });
    cy.get("[data-cy=item-aside]").should("be.visible");
  });

  it("shows only the planned order for a board with no dated items", () => {
    freshApp("/app");
    seedBoard({ name: "Somewhere", places: ["Lisbon", "Porto", "Seville"] });
    openRoutes();
    rows().should("have.length", 1).first().should("contain", "Lisbon → Porto → Seville");
    cy.get("[data-cy=routes-empty]").should("be.visible");
    cy.get("[data-cy=route-row]").first().should("have.attr", "data-shown", "true");
  });

  it("lists places it can't find as not on the map", () => {
    freshApp("/app");
    seedBoard({ name: "Cabin", places: ["Lisbon", "Our cabin xq"] });
    openRoutes();
    cy.get("[data-cy=routes-unmapped]", { timeout: 15000 }).should("contain", "Our cabin xq")
      .and("not.contain", "Lisbon");
  });

  it("uses a bottom sheet on a phone", () => {
    freshApp("/app", 390);
    seedBoard(portugal);
    openRoutes();
    cy.get("[data-cy=route-sheet]").should("be.visible");
    cy.get("[data-cy=route-panel]").should("not.exist");
    cy.get("[data-cy=route-sheet-toggle]").click().should("have.attr", "aria-expanded", "true");
  });

  it("opens the trip Routes tab from an old ?tab=map link, with the booked route", () => {
    freshApp("/app");
    const now = Date.now();
    const bundle = {
      v: 1,
      trip: { id: "t", name: "Lisbon and Porto", createdAt: now, updatedAt: now },
      stops: [
        { id: "s1", name: "Lisbon", tripId: "t", createdAt: now, updatedAt: now },
        { id: "s2", name: "Porto", tripId: "t", createdAt: now + 1, updatedAt: now + 1 },
      ],
      accommodations: [
        { id: "a1", name: "Casa do Largo", price: 300, currency: "USD", checkIn: may(1), checkOut: may(4), stopId: "s1", createdAt: now, updatedAt: now },
      ],
      transports: [
        { id: "x1", name: "CP Alfa", type: "train", price: 40, currency: "USD", departureDateTime: may(4, "10:00"), stopId: "s2", createdAt: now, updatedAt: now },
      ],
      expenses: [],
    };
    visit(`/?import=${compressToEncodedURIComponent(JSON.stringify(bundle))}`);
    cy.get("[data-cy=import-confirm]").click();
    cy.location("pathname").should("match", /^\/app\/trip\//);
    cy.location("pathname").then((path) => visit(`${path}?tab=map`));

    cy.get("[data-cy=routes-tab-trigger]").should("have.attr", "aria-selected", "true");
    rows().should("have.length", 2);
    rows().first().should("contain", "Planned order");
    cy.get("[data-route-kind=booked]").should("have.attr", "data-shown", "true");
    cy.get("[data-route-kind=booked]").should("contain", "$340");
    cy.get("[data-route-kind=booked] label").invoke("text").should("contain", "Lisbon → Porto");
  });
});
