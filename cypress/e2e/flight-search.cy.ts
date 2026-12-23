// E2E tests for the flights tab on /research: switching tabs, details shared
// with the stays search, flight settings and prefilled provider links.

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

describe("Flight search", () => {
  const year = new Date().getFullYear() + 1;
  const depart = `${year}-03-10`;
  const back = `${year}-03-14`;
  const yymmdd = (iso: string) => iso.slice(2).replaceAll("-", "");

  const visitSearch = () => {
    cy.clearAppStorage();
    cy.intercept("GET", "https://api.frankfurter.dev/**", {
      body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
    });
    // Mobile renders native date inputs, which Cypress can type into.
    cy.viewport(375, 900);
    cy.visit("/app/research", {
      onBeforeLoad(win) {
        win.localStorage.setItem("fzt-tutorial-seen", "true");
      },
    });
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  };

  const linkUrl = (id: string) =>
    cy
      .get(`[data-cy=provider-link-${id}]`)
      .invoke("attr", "href")
      .then((href) => new URL(href as string));

  it("switches between stays and flights with tabs", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-stays]").should(
      "have.attr",
      "aria-selected",
      "true",
    );
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=flight-search-form]").should("be.visible");
    cy.get("[data-cy=accommodation-search-form]").should("not.exist");
    cy.get("[data-cy=flight-links-need-places]").should("be.visible");
    cy.get("[data-cy=search-kind-stays]").click();
    cy.get("[data-cy=accommodation-search-form]").should("be.visible");
  });

  it("remembers the last tab between visits", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.reload();
    cy.get("[data-cy=flight-search-form]").should("be.visible");
  });

  it("carries destination, travellers and dates across both tabs", () => {
    visitSearch();
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    pickDates(depart, back);
    cy.get("[data-cy=search-adults-input]").clear().type("3");
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-input-0]").type("7");

    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-destination-input]").should("have.value", "Lisbon");
    cy.get("[data-cy=search-dates-input]")
      .should("have.attr", "data-from", depart)
      .and("have.attr", "data-to", back);
    cy.get("[data-cy=search-dates-input]").click();
    cy.contains("Select departure date").should("be.visible");
    cy.get("body").type("{esc}");
    cy.get("[data-cy=search-adults-input]").should("have.value", "3");
    cy.get("[data-cy=search-child-age-input-0]").should("have.value", "7");

    cy.get("[data-cy=search-destination-input]").clear().type("Porto{esc}");
    cy.get("[data-cy=search-adults-input]").clear().type("4");
    cy.get("[data-cy=search-kind-stays]").click();
    cy.get("[data-cy=search-destination-input]").should("have.value", "Porto");
    cy.get("[data-cy=search-adults-input]").should("have.value", "4");
    cy.get("[data-cy=search-rooms-input]").should("have.value", "1");
  });

  it("fills the nearest airport for a city without one", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    // Potsdam has no airport of its own; Berlin's is the one near it.
    cy.get("[data-cy=search-origin-input]").type("Potsdam{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "BER");
    cy.get("[data-cy=search-destination-input]").type("Wien{esc}");
    cy.get("[data-cy=search-destinationCode-input]").should(
      "have.value",
      "VIE",
    );
  });

  it("builds prefilled flight links from the settings", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    // Neither town has an airport, and both are too small to fill one in
    // from the name alone.
    cy.get("[data-cy=search-origin-input]").type("Óbidos{esc}");
    cy.get("[data-cy=search-destination-input]").type("Nazaré{esc}");
    pickDates(depart, back);
    cy.get("[data-cy=search-destinationCode-note]").should("exist");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "");
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "");

    // Without codes, only providers that take place names have links.
    cy.get("[data-cy=provider-link-google-flights]").should("exist");
    cy.get("[data-cy=provider-link-expedia-flights]").should("exist");
    cy.get("[data-cy=provider-unavailable-skyscanner]").should("exist");
    cy.get("[data-cy=provider-unavailable-kayak]").should("exist");
    linkUrl("google-flights").then((url) => {
      expect(url.searchParams.get("q")).to.eq(
        `Flights from Óbidos to Nazaré on ${depart} through ${back}`,
      );
    });

    cy.get("[data-cy=search-originCode-input]").type("lon");
    cy.get("[data-cy=search-destinationCode-input]").type("LIS");
    cy.get("[data-cy=search-cabin-select]").select("business");
    cy.get("[data-cy=search-direct-only-input]").check();
    cy.get("[data-cy=search-children-input]").clear().type("1");
    cy.get("[data-cy=search-child-age-input-0]").type("7");

    linkUrl("google-flights").then((url) => {
      expect(url.searchParams.get("q")).to.eq(
        `Flights from LON to LIS on ${depart} through ${back} business class nonstop`,
      );
    });
    linkUrl("skyscanner").then((url) => {
      expect(url.pathname).to.eq(
        `/transport/flights/lon/lis/${yymmdd(depart)}/${yymmdd(back)}/`,
      );
      expect(url.searchParams.get("adultsv2")).to.eq("2");
      expect(url.searchParams.get("childrenv2")).to.eq("7");
      expect(url.searchParams.get("cabinclass")).to.eq("business");
      expect(url.searchParams.get("rtn")).to.eq("1");
      expect(url.searchParams.get("currency")).to.eq("EUR");
      expect(url.searchParams.get("preferdirects")).to.eq("true");
    });
    linkUrl("kayak").then((url) => {
      expect(url.pathname).to.eq(
        `/flights/LON-LIS/${depart}/${back}/business/2adults/children-7`,
      );
      expect(url.searchParams.get("fs")).to.eq("stops=0");
    });
    linkUrl("momondo").then((url) => {
      expect(url.hostname).to.eq("www.momondo.com");
    });
    linkUrl("expedia-flights").then((url) => {
      expect(url.searchParams.get("trip")).to.eq("roundtrip");
      expect(url.searchParams.get("options")).to.eq("cabinclass:business");
      expect(url.searchParams.get("currency")).to.eq("EUR");
    });
  });

  it("searches one way with a single departure date", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("LHR{esc}");
    cy.get("[data-cy=search-destination-input]").type("Lisbon (LIS){esc}");
    cy.get("[data-cy=search-trip-type-select]").select("oneWay");
    cy.get("[data-cy=search-departure-input]").type(depart);

    linkUrl("skyscanner").then((url) => {
      expect(url.pathname).to.eq(
        `/transport/flights/lhr/lis/${yymmdd(depart)}/`,
      );
      expect(url.searchParams.get("rtn")).to.eq("0");
      expect(url.searchParams.get("currency")).to.eq("EUR");
    });
    linkUrl("google-flights").then((url) => {
      expect(url.searchParams.get("q")).to.eq(
        `Flights from LHR to LIS on ${depart} one way`,
      );
    });
    linkUrl("expedia-flights").then((url) => {
      expect(url.searchParams.get("trip")).to.eq("oneway");
      expect(url.searchParams.has("leg2")).to.eq(false);
      expect(url.searchParams.get("currency")).to.eq("EUR");
    });
  });

  it("fills airport codes from the places", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London{esc}");
    cy.get("[data-cy=search-destination-input]").type("Lisbon, Portugal{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "LON");
    cy.get("[data-cy=search-destinationCode-input]").should(
      "have.value",
      "LIS",
    );
    cy.get("[data-cy=search-originCode-note]").should(
      "have.text",
      "Picked for you: London – all airports (LON)",
    );
    cy.get("[data-cy=provider-link-skyscanner]").should("exist");
    linkUrl("kayak").then((url) => {
      expect(url.pathname).to.match(/^\/flights\/LON-LIS\//);
    });

    // The city's airports are one click away.
    cy.get("[data-cy=search-originCode-input]").click();
    cy.get("[data-cy=search-originCode-input-options]")
      .find("[data-cy=airport-option]")
      .first()
      .should("have.attr", "data-code", "LON")
      .and("contain", "London – all airports");
    cy.get("[data-cy=search-originCode-input-options]")
      .find("[data-cy=airport-option][data-code=LGW]")
      .click();
    cy.get("[data-cy=search-originCode-input]").should("have.value", "LGW");
    cy.get("[data-cy=search-originCode-note]").should(
      "have.text",
      "London Gatwick (LGW)",
    );
  });

  it("swaps From and To with their airport codes", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London{esc}");
    cy.get("[data-cy=search-destination-input]").type("Lisbon, Portugal{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "LON");
    // A code the user picked moves with its place.
    cy.get("[data-cy=search-destinationCode-input]").clear().type("OPO");
    cy.get("[data-cy=search-swap-places]")
      .should("have.attr", "aria-label", "Swap From and To")
      .click();
    cy.get("[data-cy=search-origin-input]").should(
      "have.value",
      "Lisbon, Portugal",
    );
    cy.get("[data-cy=search-destination-input]").should("have.value", "London");
    // Autofill settles 250ms after a place changes; wait past that, then
    // check the codes were not replaced and their notes followed them.
    cy.wait(600);
    cy.get("[data-cy=search-originCode-input]").should("have.value", "OPO");
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "LON");
    cy.get("[data-cy=search-destinationCode-note]").should(
      "have.text",
      "Picked for you: London – all airports (LON)",
    );
    linkUrl("kayak").then((url) => {
      expect(url.pathname).to.match(/^\/flights\/OPO-LON\//);
    });
  });

  it("keeps an invalid airport code flagged after a swap", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "LON");
    cy.get("[data-cy=search-originCode-input]").clear().type("XY{esc}");
    cy.get("[data-cy=search-originCode-error]").should("exist");
    cy.get("[data-cy=search-swap-places]").click();
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "XY");
    cy.get("[data-cy=search-destinationCode-error]").should("exist");
    cy.get("[data-cy=search-originCode-error]").should("not.exist");
  });

  it("keeps a code the user typed until they clear it", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "LON");
    cy.get("[data-cy=search-originCode-input]").clear().type("STN");
    cy.get("[data-cy=search-origin-input]").clear().type("Paris{esc}");
    // Long enough for the place to settle and be matched.
    cy.wait(600);
    cy.get("[data-cy=search-originCode-input]").should("have.value", "STN");
    // Emptied, it stays empty while the user types, then fills in again.
    cy.get("[data-cy=search-originCode-input]").clear();
    cy.wait(600);
    cy.get("[data-cy=search-originCode-input]").should("have.value", "");
    cy.get("[data-cy=search-originCode-input]").blur();
    cy.get("[data-cy=search-originCode-input]").should("have.value", "PAR");
  });

  it("suggests airports for a misspelt place", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-destination-input]").type("Lisbn{esc}");
    cy.get("[data-cy=search-destinationCode-note]").should(
      "contain",
      "Choose an airport for Lisbn",
    );
    cy.get("[data-cy=search-destinationCode-input]").should("have.value", "");
    cy.get("[data-cy=search-destinationCode-choose]").click();
    cy.get("[data-cy=search-destinationCode-input-options]")
      .find("[data-cy=airport-option][data-code=LIS]")
      .click();
    cy.get("[data-cy=search-destinationCode-input]").should(
      "have.value",
      "LIS",
    );
  });

  it("starts from the home airport set in Settings", () => {
    visitSearch();
    cy.visit("/app/settings");
    cy.get("[data-cy=home-airport-input]").type("gatwick");
    cy.get("[data-cy=home-airport-input-options]")
      .find("[data-cy=airport-option][data-code=LGW]")
      .click();
    cy.get("[data-cy=home-airport-current]").should(
      "contain",
      "London Gatwick (LGW)",
    );

    cy.visit("/app/research");
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").should("have.value", "London");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "LGW");
    cy.get("[data-cy=search-originCode-note]").should(
      "have.text",
      "Your home airport: London Gatwick (LGW)",
    );

    // Typing another place replaces it.
    cy.get("[data-cy=search-origin-input]").clear().type("Berlin{esc}");
    cy.get("[data-cy=search-originCode-input]").should("have.value", "BER");

    cy.visit("/app/settings");
    cy.get("[data-cy=home-airport-clear]").click();
    cy.get("[data-cy=home-airport-current]").should("not.exist");
  });

  it("flags an airport code that isn't three letters", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-originCode-input]").type("LO");
    cy.get("[data-cy=search-originCode-error]").should("be.visible");
    cy.get("[data-cy=search-originCode-input]").type("N");
    cy.get("[data-cy=search-originCode-error]").should("not.exist");
  });

  it("keeps its own favourite and removed providers", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London{esc}");
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    cy.get("[data-cy=provider-remove-expedia-flights]").click();
    cy.get("[data-cy=provider-link-expedia-flights]").should("not.exist");
    cy.get("[data-cy=search-kind-stays]").click();
    cy.get("[data-cy=providers-restore]").should("not.exist");
    cy.get("[data-cy=provider-link-expedia]").should("exist");
  });

  it("highlights the fields a flight provider's link fills in on hover", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London{esc}");
    cy.get("[data-cy=search-destination-input]").type("Lisbon{esc}");
    cy.get("[data-cy=flight-providers-note]").should("be.visible");
    cy.get("[data-field-state]").should("not.exist");
    const item = (id: string) =>
      cy.get(`[data-cy=provider-item][data-provider=${id}]`);
    const state = (selector: string, expected: "used" | "unused") =>
      cy
        .get(selector)
        .closest("[data-field-state]")
        .should("have.attr", "data-field-state", expected);

    // Google Flights reads no passengers from its link.
    item("google-flights").trigger("mouseover");
    state("[data-cy=search-origin-input]", "used");
    state("[data-cy=search-originCode-input]", "used");
    state("[data-cy=search-cabin-select]", "used");
    state("[data-cy=search-direct-only-input]", "used");
    state("[data-cy=search-adults-input]", "unused");
    state("[data-cy=search-children-input]", "unused");
    item("google-flights").trigger("mouseout");
    cy.get("[data-field-state]").should("not.exist");

    // Expedia takes passengers but has no direct-only option.
    item("expedia-flights").trigger("mouseover");
    state("[data-cy=search-adults-input]", "used");
    state("[data-cy=search-direct-only-input]", "unused");
    item("expedia-flights").trigger("mouseout");
    cy.get("[data-field-state]").should("not.exist");
  });
});
