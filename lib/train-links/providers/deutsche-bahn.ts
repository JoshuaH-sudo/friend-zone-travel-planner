import { hasPlaces, type TrainField, type TrainSearch } from "../search";

/**
 * Deutsche Bahn: `https://int.bahn.de/en/buchung/fahrplan/suche#<params>`
 *
 * Example (Berlin Hbf to Wrocław Główny, 18 to 21 Dec 2026, 1 adult,
 * 2nd class, direct trains only):
 * `#sts=true&so=Berlin%20Hbf&zo=Wroclaw%20Glowny&kl=2&r=13%3A16%3AKLASSENLOS%3A1&hd=2026-12-18T08%3A00%3A00&hza=D&rd=2026-12-21T08%3A00%3A00&rza=D&d=true`
 *
 * The search is read from the hash, not the query. bahn.de looks the
 * places up from the text in `so` and `zo`, so the station IDs it adds
 * itself (`soid`, `zoid`) aren't needed. It covers trains across most of
 * Europe, not only Germany. The English site is used, as on bahn.de's own
 * international links.
 */
export type DeutscheBahnSearchParams = {
  /** Start the search on load: `true`. */
  sts: "true";
  /** From, as text: `Berlin Hbf`. */
  so: string;
  /** To, as text: `Wroclaw Glowny`. */
  zo: string;
  /** Class: `2` (default) or `1`. */
  kl: "1" | "2";
  /**
   * Travellers: `<type>:<discount>:<class>:<count>`; type 13 is an adult,
   * discount 16 none. Children aren't sent: the user adds them on bahn.de.
   */
  r?: string;
  /** Outward departure, local time: `2026-12-18T08:00:00`. */
  hd?: string;
  /** `hd` is a departure (`D`), not an arrival (`A`). */
  hza?: "D";
  /** Return departure, local time: `2026-12-21T08:00:00`. */
  rd?: string;
  /** `rd` is a departure. */
  rza?: "D";
  /** Direct trains only: `true`. */
  d?: "true";
};

/** The form has no time of day, so searches start from 08:00. */
const DEPARTURE_TIME = "08:00:00";

export function toDeutscheBahnParams(
  search: TrainSearch & { origin: string; destination: string },
): DeutscheBahnSearchParams {
  const params: DeutscheBahnSearchParams = {
    sts: "true",
    so: search.origin,
    zo: search.destination,
    kl: search.railClass === "first" ? "1" : "2",
  };
  if (search.adults !== undefined) {
    params.r = `13:16:KLASSENLOS:${search.adults}`;
  }
  if (search.departDate) {
    params.hd = `${search.departDate}T${DEPARTURE_TIME}`;
    params.hza = "D";
  }
  if (search.returnDate) {
    params.rd = `${search.returnDate}T${DEPARTURE_TIME}`;
    params.rza = "D";
  }
  if (search.directOnly) params.d = "true";
  return params;
}

export const deutscheBahnProvider = {
  id: "deutsche-bahn",
  label: "Deutsche Bahn",
  fields: [
    "origin",
    "destination",
    "departDate",
    "returnDate",
    "adults",
    "railClass",
    "directOnly",
  ] satisfies TrainField[],
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    // Percent-encoded by hand: URLSearchParams would write spaces as "+",
    // which a hash read with decodeURIComponent keeps as a literal plus.
    const hash = Object.entries(toDeutscheBahnParams(search))
      .filter(([, value]) => value !== undefined)
      .map(
        ([key, value]) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`,
      )
      .join("&");
    return `https://int.bahn.de/en/buchung/fahrplan/suche#${hash}`;
  },
} as const;
