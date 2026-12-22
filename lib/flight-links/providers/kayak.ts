import { buildUrl } from "@/lib/booking-links/url";
import {
  FLIGHT_FIELDS,
  hasAirportCodes,
  type CabinClass,
  type FlightSearch,
} from "../search";

/**
 * Kayak and Momondo (one company, one URL format):
 * `https://www.kayak.com/flights/<FROM>-<TO>/<out>[/<back>][/<cabin>][/<n>adults][/children-<ages>]`
 *
 * Example (London to Lisbon, 4–8 Jan 2027, business, 2 adults, a 7-year-old
 * and a baby on a lap, direct only):
 * `/flights/LON-LIS/2027-01-04/2027-01-08/business/2adults/children-7-1L?fs=stops=0`
 *
 * Places must be IATA airport or city codes. Children are listed by age;
 * under-2s are lap infants (`1L`). Economy is the default and left out.
 */
export type KayakSearchParams = {
  /** Filters; `stops=0` keeps direct flights only. */
  fs?: "stops=0";
  sort: "bestflight_a";
};

const CABIN: Record<CabinClass, string | undefined> = {
  economy: undefined,
  premium: "premium",
  business: "business",
  first: "first",
};

export function toKayakPath(
  search: FlightSearch & { originCode: string; destinationCode: string },
): string {
  const parts = [`${search.originCode}-${search.destinationCode}`];
  if (search.departDate) {
    parts.push(search.departDate);
    if (search.returnDate) parts.push(search.returnDate);
  }
  const cabin = CABIN[search.cabin];
  if (cabin) parts.push(cabin);
  if (search.adults && search.adults > 1) parts.push(`${search.adults}adults`);
  if (search.childAges?.length) {
    const ages = search.childAges.map((age) => (age < 2 ? "1L" : String(age)));
    parts.push(`children-${ages.join("-")}`);
  }
  return parts.join("/");
}

export function toKayakParams(search: FlightSearch): KayakSearchParams {
  return {
    fs: search.directOnly ? "stops=0" : undefined,
    sort: "bestflight_a",
  };
}

function kayakFamily(id: string, label: string, base: string) {
  return {
    id,
    label,
    needsCodes: true,
    fields: FLIGHT_FIELDS,
    build(search: FlightSearch): string | undefined {
      if (!hasAirportCodes(search)) return undefined;
      return buildUrl(`${base}/${toKayakPath(search)}`, toKayakParams(search));
    },
  } as const;
}

export const kayakProvider = kayakFamily(
  "kayak",
  "Kayak",
  "https://www.kayak.com/flights",
);

export const momondoProvider = kayakFamily(
  "momondo",
  "Momondo",
  "https://www.momondo.com/flight-search",
);
