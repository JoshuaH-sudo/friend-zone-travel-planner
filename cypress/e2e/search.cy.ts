// E2E tests for the standalone /search page: accommodation form validation
// and prefilled provider links (Booking.com, Airbnb).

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
    cy.visit("/search", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  };

  const typeDate = (field: "checkin" | "checkout", value: string) => {
    cy.get(`input[type=date][data-cy=search-${field}-input]`)
      .clear()
      .type(value);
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

  const fillLisbonSearch = () => {
    cy.get("[data-cy=search-destination-input]").type("Lisbon, Portugal");
    typeDate("checkin", checkIn);
    typeDate("checkout", checkOut);
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-input-0]").type("7");
  };

  it("loads with no trips, shows default values and links straight away", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").should("have.value", "");
    cy.get("[data-cy=search-checkin-input]").should("have.value", "");
    cy.get("[data-cy=search-checkout-input]").should("have.value", "");
    cy.get("[data-cy=search-adults-input]").should("have.value", "2");
    cy.get("[data-cy=search-children-input]").should("have.value", "0");
    cy.get("[data-cy=search-rooms-input]").should("have.value", "1");
    cy.get("[data-cy=search-submit-button]").should("not.exist");
    cy.get("[data-cy=provider-link-booking]").should(
      "have.attr",
      "href",
      "https://www.booking.com/searchresults.html?group_adults=2&group_children=0&no_rooms=1",
    );
    cy.get("[data-cy=provider-link-airbnb]").should(
      "have.attr",
      "href",
      "https://www.airbnb.com/s/homes?adults=2&children=0",
    );
  });

  it("shows one age input per child", () => {
    visitSearch();
    cy.get("[data-cy=search-children-input]").clear().type("2");
    cy.get("[data-cy^=search-child-age-input-]").should("have.length", 2);
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy^=search-child-age-input-]").should("have.length", 1);
  });

  it("flags a blank destination and leaves it out of the links", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").type("   ");
    cy.get("[data-cy=search-destination-error]").should("be.visible");
    linkUrl("booking")
      .its("searchParams")
      .invoke("has", "ss")
      .should("eq", false);
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("has", "query")
      .should("eq", false);
  });

  it("flags check-out before check-in and leaves both dates out", () => {
    visitSearch();
    typeDate("checkin", checkOut);
    typeDate("checkout", checkIn);
    cy.get("[data-cy=search-checkout-error]").should("be.visible");
    linkUrl("booking")
      .its("searchParams")
      .invoke("has", "checkin")
      .should("eq", false);
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("has", "checkout")
      .should("eq", false);

    // Moving check-in earlier fixes the range and clears the error.
    typeDate("checkin", `${year}-03-01`);
    cy.get("[data-cy=search-checkout-error]").should("not.exist");
    linkUrl("booking")
      .its("searchParams")
      .invoke("get", "checkout")
      .should("eq", checkIn);
  });

  it("flags a missing child age and leaves children out of the links", () => {
    visitSearch();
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
    cy.get("[data-cy^=provider-link-]")
      .should("have.length", 7)
      .each(($a) => {
        expect($a.attr("target")).to.equal("_blank");
        expect($a.attr("rel"))
          .to.match(/noopener/)
          .and.match(/noreferrer/);
      });
  });

  it("adds the price range to the Airbnb, Booking.com, Expedia, Vrbo and Trip.com links only", () => {
    visitSearch();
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
      "São Paulo / Centro & Sé",
    );
    typeDate("checkin", checkIn);
    typeDate("checkout", checkOut);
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

    cy.get("[data-cy=search-destination-input]").clear().type("Porto");
    linkUrl("booking")
      .its("searchParams")
      .invoke("get", "ss")
      .should("eq", "Porto");
    linkUrl("airbnb")
      .its("searchParams")
      .invoke("get", "query")
      .should("eq", "Porto");
  });

  it("picks dates with the calendar on desktop", () => {
    visitSearch("desktop");
    cy.get("[data-cy=search-destination-input]").type("Lisbon");

    const pickDate = (field: "checkin" | "checkout", iso: string) => {
      const [y, m] = iso.split("-").map(Number);
      cy.get(`button[data-cy=search-${field}-input]`).click();
      cy.get("select[aria-label='Choose the Year']").select(String(y));
      cy.get("select[aria-label='Choose the Month']").select(m - 1);
      cy.get(`[data-day="${iso}"] button`).click();
      cy.get(`button[data-cy=search-${field}-input]`).should(
        "have.attr",
        "data-value",
        iso,
      );
    };

    pickDate("checkin", checkIn);
    pickDate("checkout", checkOut);
    cy.get("[data-cy=provider-link-airbnb]")
      .should("have.attr", "href")
      .and("contain", `checkin=${checkIn}`)
      .and("contain", `checkout=${checkOut}`);
  });

  it("is reachable from the header navigation", () => {
    cy.clearAppStorage();
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=nav-search-link]").click();
    cy.location("pathname").should("eq", "/search");
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  });
});
