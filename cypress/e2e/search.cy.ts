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

describe("Saved stays", () => {
  const hotelUrl = "https://stays.example.com/hotel/casa-azul?ref=1";
  const blockedUrl = "https://www.booking.com/hotel/pt/somewhere.html";
  const brokenImageUrl = "https://stays.example.com/hotel/no-picture";

  const visit = () => {
    // Stub the server route: no real sites are fetched in tests.
    cy.intercept("GET", "/api/link-preview*", (req) => {
      const url = new URL(req.url).searchParams.get("url");
      if (url === hotelUrl) {
        req.reply({
          url,
          siteName: "Stays Example",
          name: "Casa Azul",
          price: "€120",
          address: "Rua Augusta 1, 1100-048 Lisbon, Portugal",
          image: `${new URL(req.url).origin}/og.png`,
          description: "A bright guesthouse in the heart of Baixa.",
        });
      } else if (url === brokenImageUrl) {
        req.reply({
          url,
          siteName: "Stays Example",
          name: "No Picture Inn",
          image: `${new URL(req.url).origin}/does-not-exist.png`,
        });
      } else if (url === blockedUrl) {
        req.reply({ url, siteName: "booking.com" });
      } else {
        req.reply({ statusCode: 502, body: { error: "fetch_failed" } });
      }
    }).as("preview");
    cy.viewport(1280, 900);
    cy.visit("/search", {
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

  it("adds a pasted link as a card with name link, price and address", () => {
    visit();
    paste(hotelUrl);
    cy.get("[data-cy=saved-stay-input]").should("have.value", "");
    cy.wait("@preview");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-name]")
      .should("contain.text", "Casa Azul")
      .and("have.attr", "href", hotelUrl)
      .and("have.attr", "target", "_blank")
      .and("have.attr", "rel")
      .and("match", /noopener/)
      .and("match", /noreferrer/);
    cy.get("[data-cy=saved-stay-price]").should("have.text", "€120");
    cy.get("[data-cy=saved-stay-address]").should(
      "have.text",
      "Rua Augusta 1, 1100-048 Lisbon, Portugal",
    );
    cy.get("[data-cy=saved-stay-site]").should("have.text", "Stays Example");
  });

  it("shows the Open Graph image and description", () => {
    visit();
    paste(hotelUrl);
    cy.wait("@preview");
    cy.get("[data-cy=saved-stay-image]")
      .should("be.visible")
      .and("have.attr", "referrerpolicy", "no-referrer")
      .and(($img) => {
        expect(($img[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0);
      });
    cy.get("[data-cy=saved-stay-description]").should(
      "have.text",
      "A bright guesthouse in the heart of Baixa.",
    );
  });

  it("hides an Open Graph image that fails to load", () => {
    visit();
    paste(brokenImageUrl);
    cy.wait("@preview");
    cy.get("[data-cy=saved-stay-name]").should(
      "contain.text",
      "No Picture Inn",
    );
    cy.get("[data-cy=saved-stay-image]").should("not.exist");
  });

  it("takes the link out of a pasted share message", () => {
    visit();
    paste(`Check out this place in Lisbon I found online. ${hotelUrl}.`);
    cy.wait("@preview")
      .its("request.url")
      .should("contain", encodeURIComponent(hotelUrl));
    cy.get("[data-cy=saved-stay-input]").should("have.value", "");
    cy.get("[data-cy=saved-stay-name]")
      .should("contain.text", "Casa Azul")
      .and("have.attr", "href", hotelUrl);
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

    cy.get("[data-cy=saved-stay-input]").clear().type(`${hotelUrl}{enter}`);
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-input]").type(`${hotelUrl}{enter}`);
    cy.get("[data-cy=saved-stay-error]").should("be.visible");
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
  });

  it("falls back to the host name when details can't be read", () => {
    visit();
    paste(blockedUrl);
    cy.wait("@preview");
    cy.get("[data-cy=saved-stay-card]").should(
      "have.attr",
      "data-status",
      "error",
    );
    cy.get("[data-cy=saved-stay-name]")
      .should("contain.text", "booking.com")
      .and("have.attr", "href", blockedUrl);
    cy.get("[data-cy=saved-stay-unreadable]").should("be.visible");

    paste("https://unreachable.example.org/stay");
    cy.wait("@preview");
    cy.get("[data-cy=saved-stay-card]")
      .first()
      .should("have.attr", "data-status", "error")
      .find("[data-cy=saved-stay-name]")
      .should("contain.text", "unreachable.example.org");
  });

  it("keeps a hand-entered price after a reload, without fetching again", () => {
    visit();
    paste(blockedUrl);
    cy.wait("@preview");
    cy.get("[data-cy=saved-stay-edit]").click();
    cy.get("[data-cy=saved-stay-edit-name]").type("Hotel Somewhere");
    cy.get("[data-cy=saved-stay-edit-price]").type("€95 / night");
    cy.get("[data-cy=saved-stay-save]").click();
    cy.get("[data-cy=saved-stay-name]").should(
      "contain.text",
      "Hotel Somewhere",
    );
    cy.get("[data-cy=saved-stay-price]").should("have.text", "€95 / night");
    cy.get("[data-cy=saved-stay-unreadable]").should("not.exist");

    cy.reload();
    cy.get("[data-cy=saved-stay-price]").should("have.text", "€95 / night");
    cy.get("[data-cy=saved-stay-name]").should(
      "contain.text",
      "Hotel Somewhere",
    );
    cy.get("@preview.all").should("have.length", 1);
  });

  it("removes a card, and it stays removed after a reload", () => {
    visit();
    paste(hotelUrl);
    paste(blockedUrl);
    cy.get("[data-cy=saved-stay-card]").should("have.length", 2);
    // Newest first: remove the hotel (second card).
    cy.get("[data-cy=saved-stay-card]")
      .eq(1)
      .find("[data-cy=saved-stay-remove]")
      .click();
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.reload();
    cy.get("[data-cy=saved-stay-card]").should("have.length", 1);
    cy.get("[data-cy=saved-stay-name]").should("have.attr", "href", blockedUrl);
  });
});
