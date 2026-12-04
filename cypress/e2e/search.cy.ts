// E2E tests for the standalone /search page: accommodation form validation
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
    cy.visit("/search", {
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

  const fillLisbonSearch = () => {
    cy.get("[data-cy=search-destination-input]").type("Lisbon, Portugal");
    pickDates(searchDates, checkIn, checkOut);
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-input-0]").type("7");
  };

  it("loads with no trips, shows default values and links straight away", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").should("have.value", "");
    cy.get(searchDates).should("contain.text", "Check-in – check-out");
    cy.get(searchDates).should("not.have.attr", "data-from");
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

  it("starts a new range when a day before check-in is clicked", () => {
    visitSearch();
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

  it("picks both dates on one two-month calendar on desktop", () => {
    visitSearch("desktop");
    cy.get("[data-cy=search-destination-input]").type("Lisbon");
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
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=nav-search-link]").click();
    cy.location("pathname").should("eq", "/search");
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  });

  /** Provider ids in the order they are listed. */
  const listedIds = () =>
    cy
      .get("[data-cy=provider-item]")
      .then(($items) => [...$items].map((item) => item.dataset.provider));

  it("moves favourite providers to the top, and keeps them after a reload", () => {
    visitSearch();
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
    listedIds().its(0).should("equal", "vrbo");
    cy.get("[data-cy=provider-favourite-vrbo]").click();
    listedIds().its(0).should("equal", "google");
    listedIds().its(5).should("equal", "vrbo");
  });

  it("removes default providers and adds them back", () => {
    visitSearch();
    cy.get("[data-cy=providers-restore]").should("not.exist");
    cy.get("[data-cy=provider-remove-booking]").click();
    cy.get("[data-cy=provider-remove-airbnb]").click();
    cy.get("[data-cy^=provider-link-]").should("have.length", 5);
    cy.get("[data-cy=provider-link-booking]").should("not.exist");
    cy.reload();
    cy.get("[data-cy^=provider-link-]").should("have.length", 5);
    cy.get("[data-cy=providers-restore]").should("contain.text", "(2)").click();
    cy.get("[data-cy^=provider-link-]").should("have.length", 7);
    cy.get("[data-cy=providers-restore]").should("not.exist");
    listedIds().its(0).should("equal", "booking");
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
});
