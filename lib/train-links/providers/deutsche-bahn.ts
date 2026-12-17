import { hasPlaces, type TrainSearch } from "../search";

/**
 * Deutsche Bahn: `https://www.bahn.de/buchung/fahrplan/suche#<params>`
 *
 * Example (Berlin to München, 10 Mar 2027, 2 adults, 1st class):
 * `#sts=true&so=Berlin&zo=M%C3%BCnchen&hd=2027-03-10T08%3A00%3A00&kl=1&r=13%3A16%3AKLASSENLOS%3A2`
 *
 * The search is read from the hash, not the query. bahn.de looks the
 * places up from the text in `so` and `zo`, so no station IDs are needed.
 * It covers trains across most of Europe, not only Germany.
 */
export type DeutscheBahnSearchParams = {
  /** Start the search on load: `true`. */
  sts: "true";
  /** From, as text: `Berlin`. */
  so: string;
  /** To, as text: `München`. */
  zo: string;
  /** Departure, local time: `2027-03-10T08:00:00`. */
  hd?: string;
  /** Class: `2` (default) or `1`. */
  kl: "1" | "2";
  /**
   * Travellers: `<type>:<discount>:<class>:<count>`; type 13 is an adult,
   * discount 16 none. Children aren't sent: the user adds them on bahn.de.
   */
  r?: string;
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
  if (search.departDate) params.hd = `${search.departDate}T${DEPARTURE_TIME}`;
  if (search.adults !== undefined) {
    params.r = `13:16:KLASSENLOS:${search.adults}`;
  }
  return params;
}

export const deutscheBahnProvider = {
  id: "deutsche-bahn",
  label: "Deutsche Bahn",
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
    return `https://www.bahn.de/buchung/fahrplan/suche#${hash}`;
  },
} as const;
