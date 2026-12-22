import type { CabinClass, FlightField, FlightSearch } from "../search";

/**
 * Google Flights: `https://www.google.com/travel/flights`
 *
 * Example (London to Lisbon, 4–8 Jan 2027, business):
 * `?q=Flights%20from%20London%20to%20Lisbon%20on%202027-01-04%20through%202027-01-08%20business%20class`
 *
 * Google reads places, dates, one-way, cabin and nonstop from the English
 * text in `q`, and accepts city names as well as airport codes. Passengers
 * are not read from `q`; the user sets them on Google.
 */
export type GoogleFlightsSearchParams = {
  /**
   * `Flights from <origin> to <destination> on <YYYY-MM-DD>
   * [through <YYYY-MM-DD>] [one way] [<cabin> class] [nonstop]`
   */
  q: string;
  // Not set: `tfs` (encoded search state Google generates).
};

const CABIN_TEXT: Record<CabinClass, string | undefined> = {
  economy: undefined,
  premium: "premium economy",
  business: "business class",
  first: "first class",
};

export function toGoogleFlightsParams(
  search: FlightSearch,
): GoogleFlightsSearchParams {
  const from = search.originCode ?? search.origin;
  const to = search.destinationCode ?? search.destination;
  const parts = ["Flights"];
  if (from) parts.push(`from ${from}`);
  if (to) parts.push(`to ${to}`);
  if (search.departDate) {
    parts.push(`on ${search.departDate}`);
    if (search.returnDate) parts.push(`through ${search.returnDate}`);
  }
  if (search.tripType === "oneWay") parts.push("one way");
  const cabin = CABIN_TEXT[search.cabin];
  if (cabin) parts.push(cabin);
  if (search.directOnly) parts.push("nonstop");
  return { q: parts.join(" ") };
}

export const googleFlightsProvider = {
  id: "google-flights",
  label: "Google Flights",
  needsCodes: false,
  fields: [
    "tripType",
    "cabin",
    "origin",
    "destination",
    "dates",
    "directOnly",
  ] satisfies FlightField[],
  build(search: FlightSearch): string {
    const url = new URL("https://www.google.com/travel/flights");
    url.searchParams.set("q", toGoogleFlightsParams(search).q);
    return url.toString();
  },
} as const;
