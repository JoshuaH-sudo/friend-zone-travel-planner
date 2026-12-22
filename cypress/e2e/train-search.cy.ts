// E2E tests for the trains tab on /research: switching tabs, details shared
// with the stays and flights searches, and prefilled provider links.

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

/** Open the dates field and click the first day, then the second. */
const pickDates = (from: string, to: string) => {
  cy.get("[data-cy=search-dates-input]").click();
  showDay(from);
  cy.get(`[data-day="${from}"]:not([data-outside]) button`).click();
  showDay(to);
  cy.get(`[data-day="${to}"]:not([data-outside]) button`).click();
  cy.get("body").type("{esc}");
  cy.get("[data-day]").should("not.exist");
};

describe("Train search", () => {
  const year = new Date().getFullYear() + 1;
  const depart = `${year}-03-10`;
  const back = `${year}-03-14`;

  const visitSearch = (size: "mobile" | "desktop" = "mobile") => {
    cy.clearAppStorage();
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    // Mobile renders native date inputs, which Cypress can type into.
    if (size === "mobile") cy.viewport(375, 900);
    else cy.viewport(1280, 900);
    cy.visit("/app/research", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  };

  const openTrains = () => {
    cy.get("[data-cy=search-kind-trains]").click();
    cy.get("[data-cy=train-search-form]").should("be.visible");
  };

  const enterPlaces = (from: string, to: string) => {
    cy.get("[data-cy=search-origin-input]").clear().type(`${from}{esc}`);
    cy.get("[data-cy=search-destination-input]").clear().type(`${to}{esc}`);
  };

  const linkUrl = (id: string) =>
    cy
      .get(`[data-cy=provider-link-${id}]`)
      .should("have.attr", "target", "_blank")
      .and("have.attr", "rel")
      .and("contain", "noopener")
      .and("contain", "noreferrer")
      .then(() =>
        cy
          .get(`[data-cy=provider-link-${id}]`)
          .invoke("attr", "href")
          .then((href) => new URL(href as string)),
      );

  const dbHash = () =>
    linkUrl("deutsche-bahn").then(
      (url) => new URLSearchParams(url.hash.slice(1)),
    );

  it("switches to trains with a tab and remembers it", () => {
    visitSearch();
    openTrains();
    cy.get("[data-cy=accommodation-search-form]").should("not.exist");
    cy.get("[data-cy=flight-search-form]").should("not.exist");
    cy.get("[data-cy=search-kind-trains]").should(
      "have.attr",
      "aria-selected",
      "true",
    );
    // No airport code boxes, 2nd class and a return trip to start with.
    cy.get("[data-cy=search-originCode-input]").should("not.exist");
    cy.get("[data-cy=search-rail-class-select]").should("have.value", "second");
    cy.get("[data-cy=search-trip-type-select]").should("have.value", "return");
    cy.get("[data-cy=search-adults-input]").should("have.value", "2");

    cy.reload();
    cy.get("[data-cy=train-search-form]").should("be.visible");
  });

  it("asks for both places before showing links", () => {
    visitSearch();
    openTrains();
    cy.get("[data-cy=train-links-need-places]").should("be.visible");
    cy.get("[data-cy=search-origin-input]").type("Berlin{esc}");
    cy.get("[data-cy=train-links-need-places]").should("be.visible");
    cy.get("[data-cy^=provider-link-]").should("not.exist");
    cy.get("[data-cy=search-destination-input]").type("München{esc}");
    cy.get("[data-cy=train-links-need-places]").should("not.exist");
    cy.get("[data-cy^=provider-link-]").should("have.length", 5);
    cy.get("[data-cy=train-providers-note]").should("be.visible");
  });

  it("swaps From and To", () => {
    visitSearch();
    openTrains();
    cy.get("[data-cy=search-swap-places]").should("be.disabled");
    enterPlaces("Berlin", "München");
    cy.get("[data-cy=search-swap-places]").should("be.enabled").click();
    cy.get("[data-cy=search-origin-input]").should("have.value", "München");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Berlin");

    // An error already shown is checked again; an empty field gets no new one.
    cy.get("[data-cy=search-origin-input]").clear().blur();
    cy.get("[data-cy=search-origin-error]").should("exist");
    cy.get("[data-cy=search-swap-places]").click();
    cy.get("[data-cy=search-origin-input]").should("have.value", "Berlin");
    cy.get("[data-cy=search-destination-input]").should("have.value", "");
    cy.get("[data-cy=search-origin-error]").should("not.exist");
    cy.get("[data-cy=search-destination-error]").should("not.exist");
  });

  it("shares places, dates and travellers with flights and stays", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    enterPlaces("Berlin", "München");
    pickDates(depart, back);
    cy.get("[data-cy=search-adults-input]").clear().type("3");

    openTrains();
    cy.get("[data-cy=search-origin-input]").should("have.value", "Berlin");
    cy.get("[data-cy=search-destination-input]").should(
      "have.value",
      "München",
    );
    cy.get("[data-cy=search-dates-input]")
      .should("have.attr", "data-from", depart)
      .and("have.attr", "data-to", back);
    cy.get("[data-cy=search-adults-input]").should("have.value", "3");

    cy.get("[data-cy=search-destination-input]").clear().type("Paris{esc}");
    cy.get("[data-cy=search-kind-stays]").click();
    cy.get("[data-cy=search-destination-input]").should("have.value", "Paris");
    cy.get("[data-cy=search-adults-input]").should("have.value", "3");
  });

  it("builds prefilled train links", () => {
    visitSearch();
    openTrains();
    enterPlaces("Berlin", "München");
    pickDates(depart, back);

    dbHash().then((hash) => {
      expect(hash.get("so")).to.eq("Berlin");
      expect(hash.get("zo")).to.eq("München");
      expect(hash.get("hd")).to.eq(`${depart}T08:00:00`);
      expect(hash.get("rd")).to.eq(`${back}T08:00:00`);
      expect(hash.get("kl")).to.eq("2");
      expect(hash.get("r")).to.eq("13:16:KLASSENLOS:2");
      expect(hash.get("d")).to.be.null;
    });
    linkUrl("deutsche-bahn").then((url) => {
      expect(url.origin + url.pathname).to.eq(
        "https://int.bahn.de/en/buchung/fahrplan/suche",
      );
    });
    linkUrl("trainline").then((url) => {
      expect(url.href).to.eq(
        "https://www.thetrainline.com/en/train-times/berlin-to-munich",
      );
    });
    const ddmmyyyy = (iso: string) => iso.split("-").reverse().join("/");
    linkUrl("omio").then((url) => {
      expect(url.origin + url.pathname).to.eq(
        "https://www.omio.com/trains/berlin/munich",
      );
      expect(url.searchParams.get("departure_date")).to.eq(ddmmyyyy(depart));
      expect(url.searchParams.get("return_date")).to.eq(ddmmyyyy(back));
    });
    linkUrl("rome2rio").then((url) => {
      expect(url.origin + url.pathname).to.eq(
        "https://www.rome2rio.com/map/Berlin/M%C3%BCnchen",
      );
      expect(url.searchParams.get("route")).to.eq("Train");
      expect(url.searchParams.get("departureDate")).to.eq(depart);
      expect(url.searchParams.get("returnDate")).to.eq(back);
    });
    linkUrl("google-maps").then((url) => {
      const seconds = Date.UTC(year, 2, 10, 8) / 1000;
      expect(url.href).to.eq(
        `https://www.google.com/maps/dir/Berlin/M%C3%BCnchen/data=!4m6!4m5!2m3!6e0!7e2!8j${seconds}!3e3`,
      );
    });

    // Direct trains reach Deutsche Bahn.
    cy.get("[data-cy=search-train-direct-only-input]").check();
    dbHash().then((hash) => {
      expect(hash.get("d")).to.eq("true");
    });

    // Class, travellers and a one-way date reach Deutsche Bahn.
    cy.get("[data-cy=search-rail-class-select]").select("first");
    cy.get("[data-cy=search-adults-input]").clear().type("4");
    cy.get("[data-cy=search-trip-type-select]").select("oneWay");
    cy.get("[data-cy=search-departure-input]").clear().type(`${year}-03-12`);
    dbHash().then((hash) => {
      expect(hash.get("kl")).to.eq("1");
      expect(hash.get("r")).to.eq("13:16:KLASSENLOS:4");
      expect(hash.get("hd")).to.eq(`${year}-03-12T08:00:00`);
      expect(hash.get("rd")).to.be.null;
    });
  });

  it("highlights the fields a provider's link fills in on hover", () => {
    visitSearch();
    openTrains();
    enterPlaces("Berlin", "München");
    cy.get("[data-cy=train-providers-note]").should("be.visible");
    cy.get("[data-field-state]").should("not.exist");
    const item = (id: string) =>
      cy.get(`[data-cy=provider-item][data-provider=${id}]`);
    const state = (selector: string) =>
      cy.get(selector).closest("[data-field-state]");

    // Trainline only takes the places: the rest is greyed out.
    item("trainline").trigger("mouseover");
    state("[data-cy=search-origin-input]").should(
      "have.attr",
      "data-field-state",
      "used",
    );
    state("[data-cy=search-rail-class-select]")
      .should("have.attr", "data-field-state", "unused")
      .and("not.have.attr", "inert");
    state("[data-cy=search-adults-input]").should(
      "have.attr",
      "data-field-state",
      "unused",
    );
    item("trainline").trigger("mouseout");
    cy.get("[data-field-state]").should("not.exist");

    // Deutsche Bahn takes class, adults and direct trains, not children.
    item("deutsche-bahn").trigger("mouseover");
    state("[data-cy=search-rail-class-select]").should(
      "have.attr",
      "data-field-state",
      "used",
    );
    state("[data-cy=search-train-direct-only-input]").should(
      "have.attr",
      "data-field-state",
      "used",
    );
    state("[data-cy=search-children-input]").should(
      "have.attr",
      "data-field-state",
      "unused",
    );
    item("deutsche-bahn").trigger("mouseout");

    // Keyboard focus on a link does the same.
    cy.get("[data-cy=provider-link-omio]").focus();
    state("[data-cy=search-dates-input]").should(
      "have.attr",
      "data-field-state",
      "used",
    );
    cy.get("[data-cy=provider-link-omio]").blur();
    cy.get("[data-field-state]").should("not.exist");

    // Removing the hovered provider ends the highlighting.
    item("rome2rio").trigger("mouseover");
    cy.get("[data-field-state]").should("exist");
    cy.get("[data-cy=provider-remove-rome2rio]").click();
    cy.get("[data-field-state]").should("not.exist");
  });

  it("keeps direct trains apart from direct flights", () => {
    visitSearch();
    openTrains();
    enterPlaces("Berlin", "München");
    cy.get("[data-cy=search-train-direct-only-input]").check();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-direct-only-input]").should("not.be.checked");
    cy.get("[data-cy=search-direct-only-input]").check();
    openTrains();
    cy.get("[data-cy=search-train-direct-only-input]").should("be.checked");
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-direct-only-input]").uncheck();
    openTrains();
    cy.get("[data-cy=search-train-direct-only-input]").should("be.checked");
  });

  it("removes an airport code typed with a place", () => {
    visitSearch();
    openTrains();
    enterPlaces("Lisbon (LIS)", "Porto");
    linkUrl("rome2rio").then((url) => {
      expect(url.href).to.eq(
        "https://www.rome2rio.com/map/Lisbon/Porto?route=Train",
      );
    });
  });

  it("keeps its own favourite and removed providers", () => {
    visitSearch();
    openTrains();
    enterPlaces("London", "Paris");
    cy.get("[data-cy=provider-favourite-rome2rio]").click();
    cy.get("[data-cy=provider-item]")
      .first()
      .should("have.attr", "data-provider", "rome2rio");
    cy.get("[data-cy=provider-remove-omio]").click();
    cy.get("[data-cy=provider-link-omio]").should("not.exist");

    cy.reload();
    enterPlaces("London", "Paris");
    cy.get("[data-cy=provider-link-omio]").should("not.exist");
    cy.get("[data-cy=provider-item]")
      .first()
      .should("have.attr", "data-provider", "rome2rio");

    // The flights list is separate.
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=providers-restore]").should("not.exist");

    cy.get("[data-cy=search-kind-trains]").click();
    cy.get("[data-cy=providers-restore]").click();
    cy.get("[data-cy^=provider-link-]").should("have.length", 5);
  });

  it("gives one link per provider per date option", () => {
    visitSearch("desktop");
    openTrains();
    enterPlaces("Berlin", "München");
    pickDates(depart, back);
    cy.get("[data-cy=date-option-add]").click();
    pickDates(`${year}-03-17`, `${year}-03-21`);

    cy.get("[data-cy=provider-grid-column]").should("have.length", 2);
    const dbOption = (index: number) =>
      cy
        .get(
          `[data-cy=provider-option-link][data-provider=deutsche-bahn][data-index=${index}]`,
        )
        .invoke("attr", "href")
        .then((href) => new URLSearchParams(new URL(href as string).hash.slice(1)));
    dbOption(0).then((hash) => {
      expect(hash.get("hd")).to.eq(`${depart}T08:00:00`);
    });
    dbOption(1).then((hash) => {
      expect(hash.get("hd")).to.eq(`${year}-03-17T08:00:00`);
    });
  });
});
