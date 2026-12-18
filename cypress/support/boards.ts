/**
 * Helpers for the board and Library specs: a clean, offline app and boards
 * seeded through a board share link, the way a friend would send one.
 */
import { compressToEncodedURIComponent } from "lz-string";

export type SeedItem = {
  kind: "stay" | "flight" | "train" | "activity" | "link" | "note";
  status?: "idea" | "shortlisted" | "booked";
  place?: string;
  url?: string;
  name?: string;
  notes?: string;
  price?: number;
  currency?: string;
  priceBasis?: "night" | "total" | "person";
  startDate?: string;
  endDate?: string;
  /** Flight (or train) legs, as `SavedItemDocument["flight"]`. */
  flight?: {
    outbound: Record<string, string | number>;
    return?: Record<string, string | number>;
  };
};

export type SeedBoard = {
  name: string;
  places?: string[];
  leading?: string;
  travellers?: number;
  origin?: string;
  items?: SeedItem[];
};

/** Dates a year ahead, so the tests do not age out. */
export const year = new Date().getFullYear() + 1;
export const may = (day: number, time?: string) =>
  `${year}-05-${String(day).padStart(2, "0")}${time ? `T${time}` : ""}`;

/** Offline, no tutorial, stubbed exchange rates; the app at `path`. */
export const freshApp = (path = "/app", width = 1280) => {
  cy.clearAppStorage();
  cy.intercept({ hostname: /^(?!localhost$).+/ }, { statusCode: 204 });
  cy.intercept("GET", "https://api.frankfurter.dev/**", {
    body: { rates: { EUR: 0.93, GBP: 0.79, USD: 1 } },
  });
  cy.viewport(width, 900);
  visit(path);
};

export const visit = (path: string) =>
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.setItem("fzt-tutorial-seen", "true");
    },
    onLoad(win) {
      // The dev server's corner badge can cover buttons near the bottom.
      const style = win.document.createElement("style");
      style.textContent = "nextjs-portal { display: none !important; }";
      win.document.head.appendChild(style);
    },
  });

/** The share-link payload for a board. */
export function boardBundle(seed: SeedBoard) {
  const now = Date.now();
  const places = (seed.places ?? []).map((name, i) => ({ id: `p${i}`, name }));
  const placeId = (name?: string) => places.find((p) => p.name === name)?.id;
  return {
    v: 1,
    kind: "board",
    board: {
      id: "seed-board",
      name: seed.name,
      places,
      ...(seed.leading ? { leadingPlaceId: placeId(seed.leading) } : {}),
      ...(seed.travellers ? { travellers: seed.travellers } : {}),
      ...(seed.origin ? { origin: seed.origin } : {}),
      createdAt: now,
      updatedAt: now,
    },
    items: (seed.items ?? []).map(({ place, ...item }, i) => ({
      status: "idea",
      ...(item.price !== undefined ? { currency: "USD" } : {}),
      ...item,
      ...(placeId(place) ? { placeId: placeId(place) } : {}),
      id: `i${i}`,
      createdAt: now + i,
      updatedAt: now + i,
    })),
  };
}

/** Switch a board page to its Columns view (Research is the default). */
export const showColumns = () => {
  cy.get("[data-cy=board-view-columns]").click();
  cy.location("search").should("eq", "?view=columns");
};

/** Open a board from the sidebar, in its Columns view. */
export const openBoard = (name: string) => {
  cy.contains("[data-cy=nav-board]", name).click();
  cy.location("pathname").should("match", /^\/app\/board\//);
  // When starting from another board the pathname already matches, so wait
  // for the target board to render before switching views; otherwise the
  // Columns click lands on the old board and cancels the navigation.
  cy.get("[data-cy=board-title]").should("have.text", name);
  showColumns();
};

/**
 * Open a share link for the board and accept it; ends on the board page,
 * in its Columns view.
 */
export const seedBoard = (seed: SeedBoard) => {
  const encoded = compressToEncodedURIComponent(JSON.stringify(boardBundle(seed)));
  visit(`/app?import=${encoded}`);
  cy.get("[data-cy=import-title]").should("contain", "board");
  cy.get("[data-cy=import-confirm]").click();
  cy.location("pathname").should("match", /^\/app\/board\//);
  cy.get("[data-cy=board-title]").should("have.text", seed.name);
  showColumns();
};

export const column = (place: string) =>
  cy.get(`[data-cy=place-column][data-place="${place}"]`);

export const boardItem = (text: string) =>
  cy.contains("[data-cy=board-item]", text);
