import { buildUrl } from "@/lib/booking-links/url";
import {
  FLIGHT_FIELDS,
  hasAirportCodes,
  type CabinClass,
  type FlightSearch,
} from "../search";

/**
 * Skyscanner: `https://www.skyscanner.net/transport/flights/<from>/<to>/<out>/[<back>/]`
 *
 * Example (London to Lisbon, 4–8 Jan 2027, 2 adults, a 7-year-old):
 * `/transport/flights/lon/lis/270104/270108/?adultsv2=2&childrenv2=7&cabinclass=economy&rtn=1&currency=EUR`
 *
 * Places must be IATA airport or city codes (lower case) and dates
 * `YYMMDD`; without codes there is no prefilled search.
 */
export type SkyscannerSearchParams = {
  adultsv2?: number;
  /** Child ages joined by `|`, e.g. `7|4`. */
  childrenv2?: string;
  cabinclass: "economy" | "premiumeconomy" | "business" | "first";
  /** 1 for a return trip, 0 for one way. */
  rtn: 0 | 1;
  currency: "EUR";
  /** `true` to show direct flights first. */
  preferdirects?: "true";
};

const CABIN: Record<CabinClass, SkyscannerSearchParams["cabinclass"]> = {
  economy: "economy",
  premium: "premiumeconomy",
  business: "business",
  first: "first",
};

/** "2027-01-04" -> "270104". */
const toYymmdd = (value: string) => value.slice(2).replaceAll("-", "");

export function toSkyscannerParams(
  search: FlightSearch,
): SkyscannerSearchParams {
  return {
    adultsv2: search.adults,
    childrenv2: search.childAges?.length
      ? search.childAges.join("|")
      : undefined,
    cabinclass: CABIN[search.cabin],
    rtn: search.tripType === "return" ? 1 : 0,
    currency: "EUR",
    preferdirects: search.directOnly ? "true" : undefined,
  };
}

export const skyscannerProvider = {
  id: "skyscanner",
  label: "Skyscanner",
  needsCodes: true,
  fields: FLIGHT_FIELDS,
  build(search: FlightSearch): string | undefined {
    if (!hasAirportCodes(search)) return undefined;
    const path = [
      search.originCode.toLowerCase(),
      search.destinationCode.toLowerCase(),
    ];
    if (search.departDate) {
      path.push(toYymmdd(search.departDate));
      if (search.returnDate) path.push(toYymmdd(search.returnDate));
    }
    return buildUrl(
      `https://www.skyscanner.net/transport/flights/${path.join("/")}/`,
      toSkyscannerParams(search),
    );
  },
} as const;
