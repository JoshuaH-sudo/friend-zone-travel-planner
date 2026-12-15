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
    cy.visit("/research", {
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
    cy.get("[data-cy=search-destination-input]").type("Lisbon");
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

    cy.get("[data-cy=search-destination-input]").clear().type("Porto");
    cy.get("[data-cy=search-adults-input]").clear().type("4");
    cy.get("[data-cy=search-kind-stays]").click();
    cy.get("[data-cy=search-destination-input]").should("have.value", "Porto");
    cy.get("[data-cy=search-adults-input]").should("have.value", "4");
    cy.get("[data-cy=search-rooms-input]").should("have.value", "1");
  });

  it("builds prefilled flight links from the settings", () => {
    visitSearch();
    cy.get("[data-cy=search-kind-flights]").click();
    cy.get("[data-cy=search-origin-input]").type("London");
    cy.get("[data-cy=search-destination-input]").type("Lisbon");
    pickDates(depart, back);

    // Without codes, only providers that take place names have links.
    cy.get("[data-cy=provider-link-google-flights]").should("exist");
    cy.get("[data-cy=provider-link-expedia-flights]").should("exist");
    cy.get("[data-cy=provider-unavailable-skyscanner]").should("exist");
    cy.get("[data-cy=provider-unavailable-kayak]").should("exist");
    linkUrl("google-flights").then((url) => {
      expect(url.searchParams.get("q")).to.eq(
        `Flights from London to Lisbon on ${depart} through ${back}`,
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
    cy.get("[data-cy=search-origin-input]").type("LHR");
    cy.get("[data-cy=search-destination-input]").type("Lisbon (LIS)");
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
    cy.get("[data-cy=search-origin-input]").type("London");
    cy.get("[data-cy=search-destination-input]").type("Lisbon");
    cy.get("[data-cy=provider-remove-expedia-flights]").click();
    cy.get("[data-cy=provider-link-expedia-flights]").should("not.exist");
    cy.get("[data-cy=search-kind-stays]").click();
    cy.get("[data-cy=providers-restore]").should("not.exist");
    cy.get("[data-cy=provider-link-expedia]").should("exist");
  });
});
