// E2E tests for the standalone /research page: accommodation form validation
// and prefilled provider links (Booking.com, Airbnb).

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
  // The calendar stays open until the user leaves it.
  cy.contains("Select check-in date").should("be.visible");
  cy.get("body").type("{esc}");
  cy.get("[data-day]").should("not.exist");
  cy.get(trigger)
    .should("have.attr", "data-from", from)
    .and("have.attr", "data-to", to);
};

const searchDates = "[data-cy=search-dates-input]";

describe("Search page", () => {
  // Always use dates in the future so the tests do not age out.
  const year = new Date().getFullYear() + 1;
  const checkIn = `${year}-03-10`;
  const checkOut = `${year}-03-14`;

  const visitSearch = (viewport: "mobile" | "desktop" = "mobile") => {
    cy.clearAppStorage();
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    // Mobile renders native date inputs, which Cypress can type into.
    if (viewport === "mobile") cy.viewport(375, 900);
    else cy.viewport(1280, 900);
    cy.visit("/app/research", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  };

  /**
   * Set a price slider handle the way the browser does for a drag or arrow
   * key: change the native range input's value and fire an input event.
   */
  const setThumb = (index: 0 | 1, value: number) => {
    cy.get(`[data-cy=search-price-slider-thumb-${index}]`).then(($input) => {
      const input = $input[0] as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      setter?.call(input, String(value));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };

  /** Parsed URL of a provider link, read from its current href. */
  const linkUrl = (id: string) =>
    cy
      .get(`[data-cy=provider-link-${id}]`)
      .invoke("attr", "href")
      .then((href) => new URL(href as string));

  /** Links need a destination; most tests only care about the rest. */
  const typeDestination = () =>
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");

  const fillLisbonSearch = () => {
    cy.get("[data-cy=search-destination-input]").type("Lisbon, Portugal{esc}");
    pickDates(searchDates, checkIn, checkOut);
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-input-0]").type("7");
  };

  it("loads with no trips, shows default values and links once there is a destination", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]")
      .should("have.value", "")
      .and("have.attr", "aria-required", "true");
    cy.get("label[for=search-destination]").should("contain", "*");
    cy.get(searchDates).should("contain.text", "Check-in – check-out");
    cy.get(searchDates).should("not.have.attr", "data-from");
    cy.get("[data-cy=search-adults-input]").should("have.value", "2");
    cy.get("[data-cy=search-children-input]").should("have.value", "0");
    cy.get("[data-cy=search-rooms-input]").should("have.value", "1");
    cy.get("[data-cy=search-submit-button]").should("not.exist");
    cy.get("[data-cy^=provider-link-]").should("not.exist");
    cy.get("[data-cy=provider-links-need-destination]").should("be.visible");
    typeDestination();
    cy.get("[data-cy=provider-links-need-destination]").should("not.exist");
    cy.get("[data-cy=provider-link-booking]").should(
      "have.attr",
      "href",
      "https://www.booking.com/searchresults.html?ss=Lisbon&group_adults=2&group_children=0&no_rooms=1",
    );
    cy.get("[data-cy=provider-link-airbnb]").should(
      "have.attr",
      "href",
      "https://www.airbnb.com/s/homes?query=Lisbon&adults=2&children=0",
    );
  });

  it("shows one age input per child", () => {
    visitSearch();
    cy.get("[data-cy=search-children-input]").clear().type("2");
    cy.get("[data-cy^=search-child-age-input-]").should("have.length", 2);
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy^=search-child-age-input-]").should("have.length", 1);
  });

  it("flags a blank destination and shows no links without one", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").type("   {esc}");
    cy.get("[data-cy=search-destination-error]").should("be.visible");
    cy.get("[data-cy^=provider-link-]").should("not.exist");
    cy.get("[data-cy=provider-links-need-destination]").should("be.visible");
  });

  it("starts a new range when a day before check-in is clicked", () => {
    visitSearch();
    typeDestination();
    cy.get(searchDates).click();
    showDay(checkIn);
    cy.get(`[data-day="${checkIn}"]:not([data-outside]) button`).click();
    cy.contains("Select check-out date").should("be.visible");
    // Only check-in so far: links leave dates out.
    linkUrl("booking")
      .its("searchParams")
      .invoke("has", "checkin")
      .should("eq", false);

    cy.get(`[data-day="${year}-03-01"]:not([data-outside]) button`).click();
    cy.get(searchDates).should("have.attr", "data-from", `${year}-03-01`);
    cy.get(searchDates).should("not.have.attr", "data-to");
    cy.get(`[data-day="${checkOut}"]:not([data-outside]) button`).click();
    cy.get(searchDates)
      .should("have.attr", "data-to", checkOut)
      .and("contain.text", "13 nights");
    linkUrl("booking")
      .its("searchParams")
      .invoke("get", "checkin")
      .should("eq", `${year}-03-01`);
  });

  it("previews the range on hover, stays open, and restarts after a full range", () => {
    visitSearch("desktop");
    const day = (iso: string) =>
      cy.get(`[data-day="${iso}"]:not([data-outside])`);
    cy.get(searchDates).click();
    showDay(checkIn);
    day(checkIn).find("button").click();

    // Hovering a later day shades check-in up to it, like a chosen range.
    day(`${year}-03-12`).find("button").trigger("mouseover");
    day(`${year}-03-11`).should("have.class", "preview-day");
    day(`${year}-03-12`).should("have.class", "preview-end");
    day(`${year}-03-13`).should("not.have.class", "preview-day");

    // Picking check-out keeps the calendar open.
    day(checkOut).find("button").click();
    cy.get(searchDates).should("have.attr", "data-to", checkOut);
    cy.get("[data-cy=search-dates-input-calendar]").should("be.visible");
    day(`${year}-03-11`).should("not.have.class", "preview-day");

    // Another click starts over with a new check-in.
    day(`${year}-03-20`).find("button").click();
    cy.get(searchDates).should("have.attr", "data-from", `${year}-03-20`);
    cy.get(searchDates).should("not.have.attr", "data-to");
    cy.contains("Select check-out date").should("be.visible");

    // Clicking away closes it.
    cy.get("h1").click();
    cy.get("[data-cy=search-dates-input-calendar]").should("not.exist");
  });

  it("clears both dates at once", () => {
    visitSearch();
    typeDestination();
    pickDates(searchDates, checkIn, checkOut);
    cy.get(searchDates).click();
    cy.get("[data-cy=search-dates-input-clear]").click();
    cy.get(searchDates).should("not.have.attr", "data-from");
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("has", "checkin")
      .should("eq", false);
  });

  it("flags a missing child age and leaves children out of the links", () => {
    visitSearch();
    typeDestination();
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-error-0]").should("be.visible");
    linkUrl("booking")
      .its("searchParams")
      .invoke("has", "group_children")
      .should("eq", false);
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("has", "children")
      .should("eq", false);

    cy.get("[data-cy=search-child-age-input-0]").type("7");
    cy.get("[data-cy=search-child-age-error-0]").should("not.exist");
    linkUrl("booking")
      .its("searchParams")
      .invoke("getAll", "age")
      .should("deep.eq", ["7"]);
  });

  it("builds prefilled Booking.com and Airbnb links that open safely in a new tab", () => {
    visitSearch();
    fillLisbonSearch();

    cy.get("[data-cy=provider-link-booking]")
      .should(
        "have.attr",
        "href",
        `https://www.booking.com/searchresults.html?ss=Lisbon%2C+Portugal&checkin=${checkIn}&checkout=${checkOut}&group_adults=2&group_children=1&no_rooms=1&age=7`,
      )
      .and("have.attr", "target", "_blank")
      .and("have.attr", "rel")
      .and("match", /noopener/)
      .and("match", /noreferrer/);

    cy.get("[data-cy=provider-link-airbnb]")
      .should(
        "have.attr",
        "href",
        `https://www.airbnb.com/s/homes?query=Lisbon%2C+Portugal&checkin=${checkIn}&checkout=${checkOut}&adults=2&children=1`,
      )
      .and("have.attr", "target", "_blank")
      .and("have.attr", "rel")
      .and("match", /noopener/)
      .and("match", /noreferrer/);
  });

  it("builds prefilled links for Expedia, Hotels.com, Vrbo, Trip.com and Google Hotels", () => {
    visitSearch();
    fillLisbonSearch();

    const expected: Record<string, string> = {
      expedia: `https://www.expedia.com/Hotel-Search?destination=Lisbon%2C+Portugal&startDate=${checkIn}&endDate=${checkOut}&adults=2&children=1_7&rooms=1`,
      hotels: `https://www.hotels.com/Hotel-Search?destination=Lisbon%2C+Portugal&startDate=${checkIn}&endDate=${checkOut}&adults=2&children=1_7&rooms=1`,
      vrbo: `https://www.vrbo.com/search?destination=Lisbon%2C+Portugal&startDate=${checkIn}&endDate=${checkOut}&adults=2&children=1_7`,
      tripcom: `https://www.trip.com/hotels/list?keyword=Lisbon%2C+Portugal&checkin=${checkIn}&checkout=${checkOut}&adult=2&children=1&ages=7&crn=1`,
      google: `https://www.google.com/travel/search?q=hotels+in+Lisbon%2C+Portugal+from+March+10+${year}+to+March+14+${year}`,
    };
    for (const [id, href] of Object.entries(expected)) {
      cy.get(`[data-cy=provider-link-${id}]`).should("have.attr", "href", href);
    }
  });

  it("shows all 7 provider links, each opening safely in a new tab", () => {
    visitSearch();
    typeDestination();
    cy.get("[data-cy^=provider-link-]")
      .should("have.length", 7)
      .each(($a) => {
        expect($a.attr("target")).to.equal("_blank");
        expect($a.attr("rel"))
          .to.match(/noopener/)
          .and.match(/noreferrer/);
      });
  });

  it("highlights the fields a stay provider's link fills in on hover", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    cy.get("[data-cy=stay-providers-note]").should("be.visible");
    cy.get("[data-field-state]").should("not.exist");
    const item = (id: string) =>
      cy.get(`[data-cy=provider-item][data-provider=${id}]`);
    const state = (selector: string, expected: "used" | "unused") =>
      cy
        .get(selector)
        .closest("[data-field-state]")
        .should("have.attr", "data-field-state", expected);

    // Google Hotels only takes the destination and dates.
    item("google").trigger("mouseover");
    state("[data-cy=search-destination-input]", "used");
    state(searchDates, "used");
    state("[data-cy=search-adults-input]", "unused");
    state("[data-cy=search-rooms-input]", "unused");
    state("[data-cy=search-price-slider]", "unused");
    item("google").trigger("mouseout");
    cy.get("[data-field-state]").should("not.exist");

    // Hotels.com takes rooms but not the price.
    item("hotels").trigger("mouseover");
    state("[data-cy=search-rooms-input]", "used");
    state("[data-cy=search-price-slider]", "unused");
    item("hotels").trigger("mouseout");

    // Keyboard focus does the same.
    cy.get("[data-cy=provider-link-booking]").focus();
    state("[data-cy=search-price-slider]", "used");
    cy.get("[data-cy=provider-link-booking]").blur();
    cy.get("[data-field-state]").should("not.exist");
  });

  it("ends the field hint when the links go away under the pointer", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    cy.get("[data-cy=provider-item][data-provider=google]").trigger(
      "mouseover",
    );
    cy.get("[data-field-state]").should("exist");
    // Clearing the destination swaps the links for a placeholder.
    cy.get("[data-cy=search-destination-input]").clear();
    cy.get("[data-cy=provider-links-need-destination]").should("be.visible");
    cy.get("[data-field-state]").should("not.exist");
  });

  it("adds the price range to the Airbnb, Booking.com, Expedia, Vrbo and Trip.com links only", () => {
    visitSearch();
    typeDestination();
    // Default range: no price filter anywhere.
    cy.get("[data-cy=search-price-value]").should("have.text", "$0 – $500+");
    cy.get("[data-cy^=provider-link-]").each(($a) => {
      expect($a.attr("href")).not.to.match(/price|currency/);
    });

    setThumb(0, 50);
    setThumb(1, 200);
    cy.get("[data-cy=search-price-value]").should("have.text", "$50 – $200");

    linkUrl("airbnb").then((url) => {
      expect(url.searchParams.get("price_min")).to.equal("50");
      expect(url.searchParams.get("price_max")).to.equal("200");
      expect(url.searchParams.get("currency")).to.equal("USD");
    });
    linkUrl("booking").then((url) => {
      expect(url.searchParams.get("selected_currency")).to.equal("USD");
      expect(url.searchParams.get("nflt")).to.equal("price=USD-50-200-1");
    });
    for (const id of ["expedia", "vrbo"]) {
      linkUrl(id)
        .its("searchParams")
        .invoke("getAll", "nightly_price")
        .should("deep.eq", ["50", "200"]);
    }
    linkUrl("tripcom").then((url) => {
      expect(url.searchParams.get("listFilters")).to.equal(
        "15~Range*15*50~200",
      );
      expect(url.searchParams.get("curr")).to.equal("USD");
    });
    for (const id of ["hotels", "google"]) {
      cy.get(`[data-cy=provider-link-${id}]`)
        .invoke("attr", "href")
        .should("not.match", /price|currency|curr=|listFilters/i);
    }

    // Keyboard: repeated presses build on each other (200 -> 300 -> 400).
    // Wait for each update before the next press, as a person would.
    for (const expected of ["$50 – $300", "$50 – $400"]) {
      cy.get("[data-cy=search-price-slider-thumb-1]")
        .focus()
        .trigger("keydown", { key: "PageUp", force: true });
      cy.get("[data-cy=search-price-value]").should("have.text", expected);
    }

    // Upper handle back to the top: no maximum.
    setThumb(1, 500);
    cy.get("[data-cy=search-price-value]").should("have.text", "$50 – $500+");
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("has", "price_max")
      .should("eq", false);
    linkUrl("booking")
      .its("searchParams")
      .invoke("get", "nflt")
      .should("eq", "price=USD-50-max-1");
    for (const id of ["expedia", "vrbo"]) {
      linkUrl(id)
        .its("searchParams")
        .invoke("getAll", "nightly_price")
        .should("deep.eq", ["50"]);
    }
    linkUrl("tripcom")
      .its("searchParams")
      .invoke("get", "listFilters")
      .should("eq", "15~Range*15*50~");
  });

  it("encodes special characters in the destination", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").type(
      "São Paulo / Centro & Sé{esc}",
    );
    pickDates(searchDates, checkIn, checkOut);
    cy.get("[data-cy=provider-link-booking]")
      .invoke("attr", "href")
      .then((href) => {
        const url = new URL(href as string);
        expect(url.searchParams.get("ss")).to.equal("São Paulo / Centro & Sé");
        expect([...url.searchParams.keys()]).to.deep.equal([
          "ss",
          "checkin",
          "checkout",
          "group_adults",
          "group_children",
          "no_rooms",
        ]);
      });
    cy.get("[data-cy=provider-link-airbnb]")
      .invoke("attr", "href")
      .then((href) => {
        const url = new URL(href as string);
        expect(url.searchParams.get("query")).to.equal(
          "São Paulo / Centro & Sé",
        );
        expect(url.pathname).to.equal("/s/homes");
      });
  });

  it("updates the links live as the form changes", () => {
    visitSearch();
    fillLisbonSearch();
    linkUrl("booking")
      .its("searchParams")
      .invoke("get", "ss")
      .should("eq", "Lisbon, Portugal");

    cy.get("[data-cy=search-destination-input]").clear().type("Porto{esc}");
    linkUrl("booking")
      .its("searchParams")
      .invoke("get", "ss")
      .should("eq", "Porto");
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("get", "query")
      .should("eq", "Porto");
  });

  it("picks both dates on one two-month calendar on desktop", () => {
    visitSearch("desktop");
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    cy.get(searchDates).click();
    cy.get("[data-cy=search-dates-input-calendar] [role=grid]").should(
      "have.length",
      2,
    );
    cy.get("body").type("{esc}");
    pickDates(searchDates, checkIn, checkOut);
    cy.get(searchDates).should("contain.text", "4 nights");
    cy.get("[data-cy=provider-link-airbnb]")
      .should("have.attr", "href")
      .and("contain", `checkin=${checkIn}`)
      .and("contain", `checkout=${checkOut}`);
  });

  it("is reachable from the header navigation", () => {
    cy.clearAppStorage();
    cy.visit("/app", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=nav-research-link]").click();
    cy.location("pathname").should("eq", "/app/research");
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  });

  /** Provider ids in the order they are listed. */
  const listedIds = () =>
    cy
      .get("[data-cy=provider-item]")
      .then(($items) => [...$items].map((item) => item.dataset.provider));

  it("moves favourite providers to the top, and keeps them after a reload", () => {
    visitSearch();
    typeDestination();
    cy.get("[data-cy=provider-favourite-google]").click();
    cy.get("[data-cy=provider-favourite-vrbo]").click();
    listedIds().should("deep.equal", [
      "vrbo",
      "google",
      "booking",
      "airbnb",
      "expedia",
      "hotels",
      "tripcom",
    ]);
    cy.get("[data-cy=provider-favourite-google]").should(
      "have.attr",
      "aria-pressed",
      "true",
    );
    cy.reload();
    typeDestination();
    listedIds().its(0).should("equal", "vrbo");
    cy.get("[data-cy=provider-favourite-vrbo]").click();
    listedIds().its(0).should("equal", "google");
    listedIds().its(5).should("equal", "vrbo");
  });

  it("removes default providers and adds them back", () => {
    visitSearch();
    typeDestination();
    cy.get("[data-cy=providers-restore]").should("not.exist");
    cy.get("[data-cy=provider-remove-booking]").click();
    cy.get("[data-cy=provider-remove-airbnb]").click();
    cy.get("[data-cy^=provider-link-]").should("have.length", 5);
    cy.get("[data-cy=provider-link-booking]").should("not.exist");
    cy.reload();
    typeDestination();
    cy.get("[data-cy^=provider-link-]").should("have.length", 5);
    cy.get("[data-cy=providers-restore]").should("contain.text", "(2)").click();
    cy.get("[data-cy^=provider-link-]").should("have.length", 7);
    cy.get("[data-cy=providers-restore]").should("not.exist");
    listedIds().its(0).should("equal", "booking");
  });

  describe("date options", () => {
    const chip = (index: number) =>
      cy.get(`[data-cy=date-option][data-index=${index}]`);
    const addDates = () => cy.get("[data-cy=date-option-add]").click();

    it("adds, switches and removes date options, and keeps them after a reload", () => {
      visitSearch();
      // No chips and no add button until the first dates are chosen.
      cy.get("[data-cy=date-option]").should("not.exist");
      cy.get("[data-cy=date-option-add]").should("not.exist");

      pickDates(searchDates, checkIn, checkOut);
      cy.get("[data-cy=date-option]").should("not.exist");
      addDates();
      // The new option is active and empty; the first shows as a chip.
      cy.get(searchDates).should("not.have.attr", "data-from");
      chip(0)
        .should("have.attr", "data-from", checkIn)
        .and("contain.text", "4 nights");
      chip(1)
        .should("have.attr", "data-active")
        .then(() => chip(1).should("contain.text", "New dates"));
      cy.get("[data-cy=date-option-add]").should("not.exist");

      pickDates(searchDates, `${year}-03-17`, `${year}-03-21`);
      chip(0).should("have.attr", "data-to", checkOut);
      chip(1).should("have.attr", "data-from", `${year}-03-17`);

      // Selecting a chip makes the dates field show it.
      chip(0).find("[data-cy=date-option-select]").click();
      chip(0)
        .find("[data-cy=date-option-select]")
        .should("have.attr", "aria-pressed", "true");
      cy.get(searchDates).should("have.attr", "data-from", checkIn);

      // Reload restores both options and the active one.
      chip(1).find("[data-cy=date-option-select]").click();
      cy.reload();
      chip(1).should("have.attr", "data-active");
      cy.get(searchDates).should("have.attr", "data-from", `${year}-03-17`);

      // Removing down to one hides the chips.
      chip(1).find("[data-cy=date-option-remove]").click();
      cy.get("[data-cy=date-option]").should("not.exist");
      cy.get(searchDates).should("have.attr", "data-from", checkIn);
    });

    it("holds at most four options", () => {
      visitSearch();
      const day = (d: number) => `${year}-03-${String(d).padStart(2, "0")}`;
      pickDates(searchDates, day(1), day(3));
      [5, 9, 13].forEach((d) => {
        addDates();
        pickDates(searchDates, day(d), day(d + 2));
      });
      cy.get("[data-cy=date-option]").should("have.length", 4);
      cy.get("[data-cy=date-option-add]").should("not.exist");
    });

    it("flags dates that are already an option", () => {
      visitSearch();
      typeDestination();
      pickDates(searchDates, checkIn, checkOut);
      addDates();
      pickDates(searchDates, checkIn, checkOut);
      cy.get("[data-cy=search-dates-error]").should(
        "have.text",
        "These dates are already an option.",
      );
      cy.get("[data-cy=date-option-add]").should("not.exist");
      // Only one valid option: links stay a single list.
      cy.get("[data-cy=provider-grid]").should("not.exist");
      cy.get("[data-cy=provider-link-booking]").should("exist");
    });

    it("shows a provider-by-dates grid on wide screens", () => {
      visitSearch("desktop");
      cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
      cy.get("[data-cy=provider-remove-airbnb]").click();
      pickDates(searchDates, checkIn, checkOut);
      addDates();
      pickDates(searchDates, `${year}-03-17`, `${year}-03-21`);

      cy.get("[data-cy=provider-grid-column]").should("have.length", 2);
      cy.get("[data-cy=provider-grid-column][data-index=1]").should(
        "have.attr",
        "data-active",
      );
      const optionLink = (provider: string, index: number) =>
        cy
          .get(
            `[data-cy=provider-option-link][data-provider=${provider}][data-index=${index}]`,
          )
          .should("have.attr", "target", "_blank")
          .and("have.attr", "rel", "noopener noreferrer")
          .invoke("attr", "href")
          .then((href) => new URL(href as string).searchParams);
      optionLink("booking", 0).then((params) => {
        expect(params.get("checkin")).to.eq(checkIn);
        expect(params.get("checkout")).to.eq(checkOut);
        expect(params.get("ss")).to.eq("Lisbon");
      });
      optionLink("booking", 1).then((params) => {
        expect(params.get("checkin")).to.eq(`${year}-03-17`);
        expect(params.get("checkout")).to.eq(`${year}-03-21`);
        expect(params.get("ss")).to.eq("Lisbon");
      });
      // A removed provider is gone from every column.
      cy.get("[data-cy=provider-option-link][data-provider=airbnb]").should(
        "not.exist",
      );
      cy.get("[data-cy=provider-option-link]").should("have.length", 12);

      // A column heading selects its option.
      cy.get("[data-cy=provider-grid-column][data-index=0] button").click();
      cy.get(searchDates).should("have.attr", "data-from", checkIn);
    });

    it("shows one tab per option on narrow screens", () => {
      visitSearch();
      typeDestination();
      cy.viewport(390, 900);
      pickDates(searchDates, checkIn, checkOut);
      addDates();
      pickDates(searchDates, `${year}-03-17`, `${year}-03-21`);

      cy.get("[data-cy=provider-grid]").should("not.exist");
      cy.get("[data-cy=provider-tab]").should("have.length", 2);
      cy.get("[data-cy=provider-link-booking]").should("have.length", 1);
      linkUrl("booking")
        .its("searchParams")
        .invoke("get", "checkin")
        .should("eq", `${year}-03-17`);

      cy.get("[data-cy=provider-tab][data-index=0]").click();
      linkUrl("booking")
        .its("searchParams")
        .invoke("get", "checkin")
        .should("eq", checkIn);
      // The tab also makes that option active.
      cy.get(searchDates).should("have.attr", "data-from", checkIn);
    });
  });
});

describe("Saved stays", () => {
  const airbnbUrl = "https://www.airbnb.com/rooms/12345?check_in=2027-05-01";
  const airbnbUrl2 = "https://www.airbnb.co.uk/rooms/67890";
  const bookingUrl = "https://www.booking.com/hotel/pt/somewhere.html";
  const otherUrl = "https://stays.example.com/hotel/casa-azul";

  const year = new Date().getFullYear() + 1;

  const visit = (viewport: "mobile" | "desktop" = "desktop") => {
    // Nothing is fetched for a saved link: fail the test if anything tries.
    cy.intercept("/api/**", { forceNetworkError: true }).as("api");
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    // Mobile renders native date and currency inputs Cypress can fill in.
    if (viewport === "mobile") cy.viewport(375, 900);
    else cy.viewport(1280, 900);
    cy.visit("/app/research", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=saved-stays-empty]").should("be.visible");
  };

  const paste = (text: string) =>
    cy.get("[data-cy=saved-stay-input]").trigger("paste", {
      clipboardData: { getData: () => text },
    });

  const group = (platform: string) =>
    cy.get(`[data-cy=saved-stay-group][data-platform="${platform}"]`);

  it("sits to the left of the search form on wide screens", () => {
    visit();
    cy.get("[data-cy=saved-stays-section]").then(($left) => {
      cy.get("[data-cy=accommodation-search-section]").then(($right) => {
        expect($left[0].getBoundingClientRect().right).to.be.lessThan(
          $right[0].getBoundingClientRect().left,
        );
      });
    });
  });

  it("adds a pasted link as it is, opening safely in a new tab", () => {
    visit();
    paste(airbnbUrl);
    cy.get("[data-cy=saved-stay-input]").should("have.value", "");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-name]")
      .should("contain.text", "airbnb.com/rooms/12345")
      .and("have.attr", "href", airbnbUrl)
      .and("have.attr", "target", "_blank")
      .and("have.attr", "rel")
      .and("match", /noopener/)
      .and("match", /noreferrer/);
    cy.get("@api.all").should("have.length", 0);
  });

  it("groups links by platform, including country domains", () => {
    visit();
    paste(airbnbUrl);
    paste(bookingUrl);
    paste(airbnbUrl2);
    paste(otherUrl);
    cy.get("[data-cy=saved-stay-group]").should("have.length", 3);
    // The platform added to most recently comes first.
    cy.get("[data-cy=saved-stay-group-name]").then(($names) => {
      expect([...$names].map((n) => n.textContent)).to.deep.equal([
        "stays.example.com",
        "Airbnb",
        "Booking.com",
      ]);
    });
    group("Airbnb").find("[data-cy=saved-stay-card]").should("have.length", 2);
    group("Airbnb").should("contain.text", "2 links");
    group("Booking.com")
      .find("[data-cy=saved-stay-name]")
      .should("have.attr", "href", bookingUrl);
  });

  it("treats a flight link as a flight, not a stay", () => {
    visit();
    paste("https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8");
    group("Google Flights")
      .find("[data-cy=saved-stay-kind]")
      .should("have.attr", "data-kind", "flight");
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-price]").type("180");
    // A flight's price is a total: there are no nights to price.
    cy.get("[data-cy=saved-stay-edit-basis]").should("not.exist");
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-price-total]").should("be.visible");
    cy.get("[data-cy=saved-stay-price-night]").should("not.exist");
  });

  it("treats a Rome2rio train route as a train", () => {
    visit();
    paste(
      "https://www.rome2rio.com/map/Berlin/Wroc%C5%82aw?accom_comparison=true&route=Train",
    );
    cy.get("[data-cy=saved-stay-kind]").should(
      "have.attr",
      "data-kind",
      "train",
    );
  });

  it("changes a link's type by hand and keeps it after a reload", () => {
    visit();
    paste(otherUrl);
    // A link from a site it doesn't know is priced like a stay.
    cy.get("[data-cy=saved-stay-kind]").should("not.exist");
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-basis]").should("exist");
    cy.get("[data-cy=saved-stay-edit-kind-train]").click();
    cy.get("[data-cy=saved-stay-edit-kind-train]").should(
      "have.attr",
      "aria-checked",
      "true",
    );
    // A train has no nights to price.
    cy.get("[data-cy=saved-stay-edit-basis]").should("not.exist");
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-kind]").should(
      "have.attr",
      "data-kind",
      "train",
    );
    cy.reload();
    cy.get("[data-cy=saved-stay-kind]").should(
      "have.attr",
      "data-kind",
      "train",
    );
  });

  it("groups links by type, stays first, and keeps the choice", () => {
    visit();
    paste("https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8");
    paste(airbnbUrl);
    paste("https://www.rome2rio.com/map/Berlin/Wroc%C5%82aw?route=Train");
    paste(bookingUrl);
    cy.get("[data-cy=saved-stays-group-by-kind]").click();
    cy.get("[data-cy=saved-stay-group-name]").then(($names) => {
      expect([...$names].map((n) => n.textContent)).to.deep.equal([
        "Stay",
        "Flight",
        "Train",
      ]);
    });
    cy.get('[data-cy=saved-stay-group][data-kind="stay"]')
      .find("[data-cy=saved-stay-card]")
      .should("have.length", 2);
    cy.reload();
    cy.get("[data-cy=saved-stays-group-by-kind]").should(
      "have.attr",
      "aria-checked",
      "true",
    );
    cy.get("[data-cy=saved-stay-group]").should("have.length", 3);
  });

  // The date gets the room first: the zone shortens to its offset, then
  // moves under the date, and never covers it.
  (
    [
      ["mobile", 320],
      ["mobile", 375],
      ["desktop", 1280],
    ] as const
  ).forEach(([viewport, width]) => {
    it(`keeps a flight's date and time zone apart at ${width}px`, () => {
      visit(viewport);
      cy.viewport(width, 900);
      paste("https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8");
      cy.get("[data-cy=saved-stay-edit]").click();
      cy.get("[data-cy=flight-outbound-depart-zone] button").click();
      cy.get("[role=dialog]").last().find("input").type("Europe/Amsterdam");
      cy.get("[role=dialog]")
        .last()
        .contains("button", "Europe/Amsterdam")
        .click();
      cy.get("[data-cy=flight-outbound-depart]").then(($date) => {
        cy.get("[data-cy=flight-outbound-depart-zone]").then(($zone) => {
          const date = $date[0].getBoundingClientRect();
          const zone = $zone[0].getBoundingClientRect();
          const row = $date[0].parentElement!.getBoundingClientRect();
          const root = $date[0].ownerDocument.documentElement;
          const remWidth =
            row.width / parseFloat(getComputedStyle(root).fontSize);
          const stacked = zone.top >= date.bottom;
          expect(stacked || zone.left >= date.right, "no overlap").to.equal(
            true,
          );
          expect(stacked, "stacked below 20rem").to.equal(remWidth < 20);
          const shortShown = remWidth >= 20 && remWidth < 28;
          cy.get("[data-cy=flight-outbound-depart-zone]")
            .find("[data-cy=timezone-short-label]")
            .should(shortShown ? "be.visible" : "not.be.visible")
            // Summer time makes it GMT+2.
            .invoke("text")
            .should("match", /^GMT\+[12]$/);
          cy.get("[data-cy=flight-outbound-depart-zone]")
            .find("[data-cy=timezone-label]")
            .should(shortShown ? "not.be.visible" : "be.visible")
            .invoke("text")
            .should("match", /^Europe\/Amsterdam\s\(GMT\+[12]\)$/);
        });
      });
    });
  });

  it("saves a flight's times, time zones and stops, with its duration", () => {
    visit("mobile");
    paste("https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8");
    cy.get("[data-cy=saved-stay-edit]").click();
    // A time zone is picked from the picker's dialog, by search.
    const zone = (field: string, name: string) => {
      cy.get(`[data-cy=${field}] button`).click();
      cy.get("[role=dialog]").last().find("input").type(name);
      cy.get("[role=dialog]").last().contains("button", name).click();
    };
    cy.get("[data-cy=flight-outbound-depart] input").type(
      `${year}-06-10T10:00`,
    );
    zone("flight-outbound-depart-zone", "Europe/London");
    cy.get("[data-cy=flight-outbound-arrive] input").type(
      `${year}-06-10T13:00`,
    );
    zone("flight-outbound-arrive-zone", "America/New York");
    // London to New York is 8 hours, not the 3 the clocks show. June keeps
    // both sides on summer time, whatever the year.
    cy.get("[data-cy=flight-outbound-duration]").should(
      "contain.text",
      "8h 00m",
    );
    cy.get("[data-cy=flight-outbound-stops]").select("Direct");

    // The return starts in the outbound's zones, swapped.
    cy.get("[data-cy=flight-trip-return]").click();
    cy.get("[data-cy=flight-return-depart-zone]").should(
      "contain.text",
      "America/New York",
    );
    cy.get("[data-cy=flight-return-arrive-zone]").should(
      "contain.text",
      "Europe/London",
    );
    cy.get("[data-cy=flight-return-depart] input").type(`${year}-06-17T18:00`);
    cy.get("[data-cy=flight-return-arrive] input").type(`${year}-06-18T06:30`);
    cy.get("[data-cy=flight-return-duration]").should("contain.text", "7h 30m");
    cy.get("[data-cy=flight-return-stops]").select("1 stop");
    cy.get("[data-cy=saved-stay-save]").click();

    const summary = () => {
      cy.get("[data-cy=flight-summary-outbound]")
        .should("contain.text", "8h 00m")
        .and("contain.text", "Direct");
      cy.get("[data-cy=flight-summary-return]")
        .should("contain.text", "7h 30m")
        .and("contain.text", "1 stop")
        .and("contain.text", "+1");
    };
    summary();
    cy.reload();
    summary();
  });

  it("saves the search's destination and airports with a link", () => {
    visit("mobile");
    pickDates(searchDates, `${year}-06-10`, `${year}-06-17`);
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("Potsdam{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "BER");
    cy.get("[data-cy=search-destination-input]").type("Wien{esc}");
    cy.get("[data-cy=search-destinationCode-input]").should(
      "have.value",
      "VIE",
    );

    paste("https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8");
    cy.get("[data-cy=flight-summary-outbound]").should(
      "contain.text",
      "Potsdam (BER) → Wien (VIE)",
    );
    cy.get("[data-cy=flight-summary-return]").should(
      "contain.text",
      "Wien (VIE) → Potsdam (BER)",
    );
    paste(bookingUrl);

    // Both links went to Wien, which they can now be grouped by.
    cy.get("[data-cy=saved-stays-group-by-destination]").click();
    cy.get('[data-cy=saved-stay-group][data-destination="Wien"]')
      .find("[data-cy=saved-stay-card]")
      .should("have.length", 2);

    // The flight's form starts from the search's airports.
    cy.get("[data-cy=flight-summary]")
      .closest("[data-cy=saved-stay-card]")
      .find("[data-cy=saved-stay-edit]")
      .click();
    cy.get("[data-cy=flight-outbound-fromPlace]").should(
      "have.value",
      "Potsdam",
    );
    cy.get("[data-cy=flight-outbound-from]").should("have.value", "BER");
    cy.get("[data-cy=flight-outbound-toPlace]").should("have.value", "Wien");
    cy.get("[data-cy=flight-outbound-to]").should("have.value", "VIE");
    cy.get("[data-cy=flight-return-fromPlace]").should("have.value", "Wien");
    cy.get("[data-cy=flight-return-from]").should("have.value", "VIE");
    cy.get("[data-cy=flight-outbound-toPlace]").clear().type("Bratislava{esc}");
    cy.get("[data-cy=flight-outbound-to]").clear().type("BTS{esc}");
    cy.get("[data-cy=saved-stay-edit-destination]")
      .should("have.value", "Wien")
      .clear()
      .type("Bratislava");
    cy.get("[data-cy=saved-stay-save]").click();

    cy.reload();
    cy.get('[data-cy=saved-stay-group][data-destination="Bratislava"]')
      .find("[data-cy=flight-summary-outbound]")
      .should("contain.text", "Potsdam (BER) → Bratislava (BTS)");
    cy.get('[data-cy=saved-stay-group][data-destination="Wien"]')
      .find("[data-cy=saved-stay-card]")
      .should("have.length", 1);
  });

  it("groups links without a destination apart", () => {
    visit("mobile");
    paste(airbnbUrl);
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    paste(bookingUrl);
    cy.get("[data-cy=saved-stays-group-by-destination]").click();
    cy.get('[data-cy=saved-stay-group][data-destination="Lisbon"]').should(
      "contain.text",
      "booking.com",
    );
    cy.get(
      '[data-cy=saved-stay-group][data-destination="No destination"]',
    ).should("contain.text", "airbnb.com");
  });

  it("flags an arrival before the departure", () => {
    visit("mobile");
    paste("https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8");
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=flight-outbound-duration]").should(
      "contain.text",
      "Set both times",
    );
    cy.get("[data-cy=flight-outbound-depart] input").type(
      `${year}-03-10T10:00`,
    );
    cy.get("[data-cy=flight-outbound-arrive] input").type(
      `${year}-03-10T09:00`,
    );
    cy.get("[data-cy=flight-outbound-duration]").should(
      "contain.text",
      "Arrives before it departs",
    );
  });

  it("takes the link out of a pasted share message", () => {
    visit();
    paste(`Check out this place in Lisbon I found online. ${otherUrl}.`);
    cy.get("[data-cy=saved-stay-input]").should("have.value", "");
    cy.get("[data-cy=saved-stay-name]").should("have.attr", "href", otherUrl);
  });

  it("rejects invalid and duplicate links", () => {
    visit();
    cy.get("[data-cy=saved-stay-input]").type("not a link{enter}");
    cy.get("[data-cy=saved-stay-error]").should("be.visible");
    cy.get("[data-cy=saved-stay-input]")
      .clear()
      .type("ftp://example.com{enter}");
    cy.get("[data-cy=saved-stay-error]").should("be.visible");
    cy.get("[data-cy=saved-stay-card]").should("not.exist");

    cy.get("[data-cy=saved-stay-input]").clear().type(`${otherUrl}{enter}`);
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-input]").type(`${otherUrl}{enter}`);
    cy.get("[data-cy=saved-stay-error]").should("be.visible");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
  });

  it("keeps a name, price and notes after a reload", () => {
    visit();
    paste(bookingUrl);
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-name]").type("Hotel Somewhere");
    cy.get("[data-cy=saved-stay-edit-price]").should(
      "have.attr",
      "placeholder",
      "120",
    );
    cy.get("[data-cy=saved-stay-edit-price]").type("95");
    cy.get("[data-cy=saved-stay-edit-notes]").type("Near the beach");
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-name]")
      .should("contain.text", "Hotel Somewhere")
      .and("have.attr", "href", bookingUrl);
    // Settings default to USD and prices to per night. No dates: no total.
    cy.get("[data-cy=saved-stay-price-night]").should(
      "have.text",
      "$95 / night",
    );
    cy.get("[data-cy=saved-stay-price-total]").should("not.exist");
    cy.get("[data-cy=saved-stay-notes]").should("have.text", "Near the beach");

    cy.reload();
    cy.get("[data-cy=saved-stay-name]").should(
      "contain.text",
      "Hotel Somewhere",
    );
    cy.get("[data-cy=saved-stay-price-night]").should(
      "have.text",
      "$95 / night",
    );
    cy.get("[data-cy=saved-stay-notes]").should("have.text", "Near the beach");
    group("Booking.com").should("exist");
  });

  it("shows a price in another currency converted to the user's", () => {
    visit("mobile");
    paste(bookingUrl);
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-price]").type("100");
    cy.get("[data-cy=saved-stay-edit-currency] select").select("EUR", {
      force: true,
    });
    cy.get("[data-cy=saved-stay-save]").click();
    // 100 EUR at 0.93 EUR per USD.
    cy.get("[data-cy=saved-stay-price-night]").should(
      "have.text",
      "≈ $108 / night",
    );
    cy.get("[data-cy=saved-stay-price-original]").should(
      "have.text",
      "Entered as €100 / night",
    );
    cy.reload();
    cy.get("[data-cy=saved-stay-price-original]").should(
      "have.text",
      "Entered as €100 / night",
    );
  });

  it("shows both the per-night and total price, whichever was entered", () => {
    visit("mobile");
    pickDates(searchDates, `${year}-03-10`, `${year}-03-14`);
    paste(bookingUrl);

    // A total for the 4-night stay: per night is worked out.
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-basis-night]").should(
      "have.attr",
      "aria-checked",
      "true",
    );
    cy.get("[data-cy=saved-stay-edit-price]").type("400");
    cy.get("[data-cy=saved-stay-edit-basis-total]").click();
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-price-total]").should(
      "have.text",
      "$400 total",
    );
    cy.get("[data-cy=saved-stay-price-night]").should(
      "have.text",
      "$100 / night",
    );

    // Switch to per night: the total is worked out instead.
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-basis-total]").should(
      "have.attr",
      "aria-checked",
      "true",
    );
    cy.get("[data-cy=saved-stay-edit-price]").clear().type("120");
    cy.get("[data-cy=saved-stay-edit-basis-night]").click();
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-price-night]").should(
      "have.text",
      "$120 / night",
    );
    cy.get("[data-cy=saved-stay-price-total]").should(
      "have.text",
      "$480 total",
    );

    cy.reload();
    cy.get("[data-cy=saved-stay-price-total]").should(
      "have.text",
      "$480 total",
    );
  });

  it("starts with the search form's dates, which can be changed", () => {
    visit("mobile");
    paste(airbnbUrl);
    // No dates in the form yet: none on the link.
    cy.get("[data-cy=saved-stay-dates]").should("not.exist");

    pickDates(searchDates, `${year}-03-10`, `${year}-03-14`);
    paste(bookingUrl);
    group("Booking.com")
      .find("[data-cy=saved-stay-dates]")
      .should("contain.text", "4 nights");

    // Changing the form later doesn't move dates already saved.
    pickDates(searchDates, `${year}-03-10`, `${year}-03-12`);
    group("Booking.com")
      .find("[data-cy=saved-stay-dates]")
      .should("contain.text", "4 nights");

    // An older link without dates picks up the form's when edited.
    group("Airbnb").find("[data-cy=saved-stay-edit]").click();
    group("Airbnb")
      .find("[data-cy=saved-stay-edit-dates]")
      .should("have.attr", "data-from", `${year}-03-10`)
      .and("have.attr", "data-to", `${year}-03-12`);
    group("Airbnb").find("[data-cy=saved-stay-save]").click();
    group("Airbnb")
      .find("[data-cy=saved-stay-dates]")
      .should("contain.text", "2 nights");

    group("Booking.com").find("[data-cy=saved-stay-edit]").click();
    pickDates(
      "[data-cy=saved-stay-edit-dates]",
      `${year}-03-10`,
      `${year}-03-15`,
    );
    group("Booking.com").find("[data-cy=saved-stay-save]").click();
    group("Booking.com")
      .find("[data-cy=saved-stay-dates]")
      .should("contain.text", "5 nights");
    cy.reload();
    group("Booking.com")
      .find("[data-cy=saved-stay-dates]")
      .should("contain.text", "5 nights");
  });

  it("removes a link, and its empty group, after a reload too", () => {
    visit();
    paste(airbnbUrl);
    paste(bookingUrl);
    group("Airbnb").find("[data-cy=saved-stay-remove]").click();
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    group("Airbnb").should("not.exist");
    cy.reload();
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-name]").should("have.attr", "href", bookingUrl);
  });

  describe("comparing dates", () => {
    const march = (day: number) => `${year}-03-${String(day).padStart(2, "0")}`;
    const card = (url: string) =>
      cy
        .get(`[data-cy=saved-stay-name][href="${url}"]`)
        .closest("[data-cy=saved-stay-card]");
    /** Give a saved link a price, as a per-night or total amount. */
    const price = (url: string, amount: number, basis: "night" | "total") => {
      card(url).find("[data-cy=saved-stay-edit]").click();
      card(url).find("[data-cy=saved-stay-edit-price]").type(String(amount));
      card(url).find(`[data-cy=saved-stay-edit-basis-${basis}]`).click();
      card(url).find("[data-cy=saved-stay-save]").click();
    };
    const addDates = (from: string, to: string) => {
      cy.get("[data-cy=date-option-add]").click();
      pickDates(searchDates, from, to);
    };
    const summary = (index: number) =>
      cy.get(`[data-cy=date-comparison-card][data-index=${index}]`);
    const dateGroup = (key: string) =>
      cy.get(`[data-cy=saved-stay-group][data-dates="${key}"]`);

    it("starts new links with the active option's dates", () => {
      visit("mobile");
      pickDates(searchDates, march(10), march(14));
      addDates(march(17), march(21));
      paste(bookingUrl);
      group("Booking.com")
        .find("[data-cy=saved-stay-dates]")
        .should("contain.text", "4 nights")
        .and("contain.text", "17");
    });

    it("groups saved links by each date range, earliest first", () => {
      visit("mobile");
      paste(otherUrl);
      // Saved out of date order, while editing a single range.
      pickDates(searchDates, `${year}-04-01`, `${year}-04-03`);
      paste(airbnbUrl2);
      pickDates(searchDates, march(17), march(21));
      paste(bookingUrl);
      pickDates(searchDates, march(10), march(14));
      paste(airbnbUrl);

      cy.get("[data-cy=saved-stays-group-by-dates]").click();
      cy.get("[data-cy=saved-stay-group]")
        .then(($groups) => [...$groups].map((g) => g.dataset.dates))
        .should("deep.equal", [
          `${march(10)}|${march(14)}`,
          `${march(17)}|${march(21)}`,
          `${year}-04-01|${year}-04-03`,
          "none",
        ]);
      dateGroup(`${year}-04-01|${year}-04-03`)
        .find("[data-cy=saved-stay-group-name]")
        .should("contain.text", "2 nights");
      dateGroup("none")
        .find("[data-cy=saved-stay-group-name]")
        .should("have.text", "No dates");
      dateGroup("none")
        .find("[data-cy=saved-stay-name]")
        .should("have.attr", "href", otherUrl);

      // Editing a stay's dates moves it to that range's group.
      dateGroup(`${march(10)}|${march(14)}`)
        .find("[data-cy=saved-stay-edit]")
        .click();
      pickDates("[data-cy=saved-stay-edit-dates]", march(17), march(21));
      cy.get("[data-cy=saved-stay-save]").click();
      dateGroup(`${march(10)}|${march(14)}`).should("not.exist");
      dateGroup(`${march(17)}|${march(21)}`)
        .find("[data-cy=saved-stay-card]")
        .should("have.length", 2);

      // The choice is kept.
      cy.reload();
      cy.get("[data-cy=saved-stays-group-by-dates]").should(
        "have.attr",
        "aria-checked",
        "true",
      );
    });

    it("summarises each option and marks the cheapest", () => {
      visit("mobile");
      pickDates(searchDates, march(10), march(14));
      paste(airbnbUrl);
      paste(bookingUrl);
      addDates(march(17), march(21));
      paste(otherUrl);
      price(airbnbUrl, 100, "night");
      price(bookingUrl, 90, "night");
      price(otherUrl, 300, "total");

      cy.get("[data-cy=date-comparison-card]").should("have.length", 2);
      summary(0)
        .find("[data-cy=date-comparison-count]")
        .should("have.text", "2 saved");
      summary(0)
        .find("[data-cy=date-comparison-night]")
        .should("have.text", "from $90 / night");
      summary(0)
        .find("[data-cy=date-comparison-total]")
        .should("have.text", "from $360 total");
      summary(1)
        .find("[data-cy=date-comparison-count]")
        .should("have.text", "1 saved");
      summary(1)
        .find("[data-cy=date-comparison-night]")
        .should("have.text", "from $75 / night");
      summary(1)
        .find("[data-cy=date-comparison-total]")
        .should("have.text", "from $300 total");
      summary(1)
        .find("[data-cy=date-comparison-cheapest-night]")
        .should("exist");
      summary(1)
        .find("[data-cy=date-comparison-cheapest-total]")
        .should("exist");
      summary(0)
        .find("[data-cy^=date-comparison-cheapest]")
        .should("not.exist");

      // Selecting a card makes its option active.
      summary(0).click();
      cy.get(searchDates).should("have.attr", "data-from", march(10));
    });

    it("can mark different options cheapest per night and in total", () => {
      visit("mobile");
      pickDates(searchDates, march(10), march(14));
      paste(airbnbUrl);
      addDates(march(17), march(22));
      paste(bookingUrl);
      addDates(march(24), march(26));
      price(airbnbUrl, 90, "night");
      price(bookingUrl, 80, "night");

      // 4 × $90 = $360 total beats 5 × $80 = $400; $80 / night beats $90.
      summary(0)
        .find("[data-cy=date-comparison-cheapest-total]")
        .should("exist");
      summary(0)
        .find("[data-cy=date-comparison-cheapest-night]")
        .should("not.exist");
      summary(1)
        .find("[data-cy=date-comparison-cheapest-night]")
        .should("exist");
      summary(1)
        .find("[data-cy=date-comparison-cheapest-total]")
        .should("not.exist");
      // An option with nothing saved says so.
      summary(2)
        .find("[data-cy=date-comparison-no-prices]")
        .should("have.text", "Nothing saved yet");
    });
  });
});

describe("Use a saved link in the search", () => {
  const year = new Date().getFullYear() + 1;
  const day = (d: number) => `${year}-03-${String(d).padStart(2, "0")}`;
  const chip = (index: number) =>
    cy.get(`[data-cy=date-option][data-index=${index}]`);

  /** Open /app/research with these saved links and date options. */
  const visitWith = (
    stays: Record<string, unknown>[],
    dates?: { checkIn: string; checkOut: string }[],
  ) => {
    cy.clearAppStorage();
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    cy.viewport(375, 900);
    cy.visit("/app/research", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
        win.localStorage.setItem("fzt-saved-stays", JSON.stringify(stays));
        if (dates) {
          const options = dates.map((d, i) => ({ id: `opt${i}`, ...d }));
          win.localStorage.setItem(
            "fzt-search-dates",
            JSON.stringify({ options, activeId: options.at(-1)!.id }),
          );
        }
      },
    });
    cy.get("[data-cy=saved-stay-card]").should("have.length", stays.length);
  };

  const useLink = (url: string) =>
    cy
      .get(`[data-cy=saved-stay-name][href="${url}"]`)
      .closest("[data-cy=saved-stay-card]")
      .find("[data-cy=saved-stay-use-in-search]")
      .click();

  const lisbonStay = {
    id: "lisbon",
    url: "https://www.airbnb.com/rooms/12345",
    name: "Casa Azul",
    destination: "Lisbon",
    checkIn: day(10),
    checkOut: day(14),
  };

  it("fills the destination and dates, and keeps the other fields", () => {
    visitWith([lisbonStay]);
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-destination-input]").type("Porto{esc}");
    cy.get("[data-cy=search-adults-input]").clear().type("3");

    useLink(lisbonStay.url);
    cy.get("[data-cy=search-kind-stays]").should(
      "have.attr",
      "aria-selected",
      "true",
    );
    cy.get("[data-cy=search-destination-input]").should("have.value", "Lisbon");
    cy.get("[data-cy=search-dates-input]")
      .should("have.attr", "data-from", day(10))
      .and("have.attr", "data-to", day(14));
    cy.get("[data-cy=search-adults-input]").should("have.value", "3");
    cy.get("[data-cy=search-prefill-status]")
      .should("be.visible")
      .and("contain.text", "Casa Azul");
    cy.get("[data-cy=provider-link-booking]")
      .invoke("attr", "href")
      .should("contain", "Lisbon");
  });

  it("makes a matching date option active instead of adding one", () => {
    visitWith(
      [lisbonStay],
      [
        { checkIn: day(10), checkOut: day(14) },
        { checkIn: day(17), checkOut: day(21) },
      ],
    );
    chip(1).should("have.attr", "data-active");
    useLink(lisbonStay.url);
    chip(0).should("have.attr", "data-active");
    cy.get("[data-cy=date-option]").should("have.length", 2);
  });

  it("adds the dates as a new option when the active one has others", () => {
    visitWith([lisbonStay], [{ checkIn: day(17), checkOut: day(21) }]);
    useLink(lisbonStay.url);
    cy.get("[data-cy=date-option]").should("have.length", 2);
    chip(0).should("have.attr", "data-from", day(17));
    chip(1).should("have.attr", "data-active");
    chip(1).should("have.attr", "data-from", day(10));
  });

  it("fills an empty active option rather than adding one", () => {
    visitWith([lisbonStay], [{ checkIn: "", checkOut: "" }]);
    useLink(lisbonStay.url);
    cy.get("[data-cy=date-option]").should("not.exist");
    cy.get("[data-cy=search-dates-input]").should(
      "have.attr",
      "data-from",
      day(10),
    );
  });

  it("fills a one-way flight's places, airports and trip type", () => {
    const flight = {
      id: "flight",
      url: "https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8",
      kind: "flight",
      kindPicked: true,
      checkIn: day(10),
      flight: {
        outbound: {
          fromPlace: "Potsdam",
          from: "BER",
          toPlace: "Lisbon",
          to: "LIS",
          depart: `${day(10)}T07:15`,
        },
      },
    };
    visitWith([flight]);
    useLink(flight.url);
    cy.get("[data-cy=search-kind-flights]").should(
      "have.attr",
      "aria-selected",
      "true",
    );
    cy.get("[data-cy=search-origin-input]").should("have.value", "Potsdam");
    cy.get("[data-cy=search-destination-input]").should("have.value", "Lisbon");
    cy.get("[data-cy=search-trip-type-select]:visible").should(
      "have.value",
      "oneWay",
    );
    // Once the airport list has loaded, the link's codes are still there.
    cy.get("[data-cy=search-destinationCode-note]").should("be.visible");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "BER");
    cy.get("[data-cy=search-destinationCode-input]").should(
      "have.value",
      "LIS",
    );
    // One way: only the departure day, in the native date input on mobile.
    cy.get("[data-cy=search-departure-input]").should("have.value", day(10));
  });

  it("offers no button for a link with nothing to fill", () => {
    visitWith([
      { id: "bare", url: "https://www.booking.com/hotel/pt/somewhere.html" },
    ]);
    cy.get("[data-cy=saved-stay-use-in-search]").should("not.exist");
  });
});
