import { buildUrl } from "@/lib/booking-links/url";
import type { CabinClass, FlightField, FlightSearch } from "../search";

/**
 * Expedia flights: `https://www.expedia.com/Flights-Search`
 *
 * Example (London to Lisbon, 4–8 Jan 2027, 2 adults, a 7-year-old):
 * `?trip=roundtrip&leg1=from:London,to:Lisbon,departure:01/04/2027TANYT
 *  &leg2=from:Lisbon,to:London,departure:01/08/2027TANYT
 *  &passengers=adults:2,children:1[7],seniors:0,infantinlap:N
 *  &options=cabinclass:economy&mode=search&currency=EUR`
 *
 * Places can be names or codes; Expedia asks which airport when a name is
 * ambiguous. Dates are `MM/DD/YYYY`. It has no direct-only parameter.
 */
export type ExpediaFlightSearchParams = {
  trip: "roundtrip" | "oneway";
  leg1: string;
  leg2?: string;
  passengers: string;
  options: string;
  mode: "search";
  currency: "EUR";
};

const CABIN: Record<CabinClass, string> = {
  economy: "economy",
  premium: "premium",
  business: "business",
  first: "first",
};

/** "2027-01-04" -> "01/04/2027". */
function toUsDate(value: string): string {
  const [y, m, d] = value.split("-");
  return `${m}/${d}/${y}`;
}

/**
 * A place as one field of a leg, whose fields are split on commas: only the
 * text before the first comma ("Potsdam, Germany" -> "Potsdam").
 */
function field(place: string): string {
  return place.split(",")[0].trim();
}

function leg(from = "", to = "", date?: string): string {
  const departure = date ? `${toUsDate(date)}TANYT` : "";
  return `from:${field(from)},to:${field(to)},departure:${departure}`;
}

export function toExpediaFlightParams(
  search: FlightSearch,
): ExpediaFlightSearchParams {
  const from = search.originCode ?? search.origin;
  const to = search.destinationCode ?? search.destination;
  const ages = search.childAges ?? [];
  const children = ages.length ? `${ages.length}[${ages.join(";")}]` : "0";
  return {
    trip: search.tripType === "return" ? "roundtrip" : "oneway",
    leg1: leg(from, to, search.departDate),
    leg2:
      search.tripType === "return"
        ? leg(to, from, search.returnDate)
        : undefined,
    passengers: `adults:${search.adults ?? 1},children:${children},seniors:0,infantinlap:N`,
    options: `cabinclass:${CABIN[search.cabin]}`,
    mode: "search",
    currency: "EUR",
  };
}

export const expediaFlightsProvider = {
  id: "expedia-flights",
  label: "Expedia",
  needsCodes: false,
  fields: [
    "tripType",
    "cabin",
    "origin",
    "destination",
    "dates",
    "adults",
    "children",
  ] satisfies FlightField[],
  build(search: FlightSearch): string {
    return buildUrl(
      "https://www.expedia.com/Flights-Search",
      toExpediaFlightParams(search),
    );
  },
} as const;
