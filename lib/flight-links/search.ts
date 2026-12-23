/**
 * The provider-neutral flight search, and the rules for turning raw form
 * values into it. Each provider maps this onto its own URL.
 */

export const CABIN_CLASSES = [
  "economy",
  "premium",
  "business",
  "first",
] as const;
export type CabinClass = (typeof CABIN_CLASSES)[number];

export type TripType = "return" | "oneWay";

/**
 * A search with only valid values. Any field left undefined is omitted from
 * the provider links, and the provider asks for it instead.
 */
export type FlightSearch = {
  /** Where the trip starts, as typed (a city or airport). */
  origin?: string;
  /** Where the trip goes, as typed. */
  destination?: string;
  /** IATA airport or city code, upper case, e.g. `LIS` or `LON`. */
  originCode?: string;
  destinationCode?: string;
  /** YYYY-MM-DD. */
  departDate?: string;
  /** YYYY-MM-DD, after departDate; only set on return trips. */
  returnDate?: string;
  tripType: TripType;
  adults?: number;
  /** One age (0-17) per child; undefined omits children entirely. */
  childAges?: number[];
  cabin: CabinClass;
  directOnly: boolean;
};

/**
 * The flights form fields a provider's link can carry, in form order. A
 * place counts as used whether the link takes its name or its airport
 * code. Each provider lists the ones it uses in `fields`.
 */
export const FLIGHT_FIELDS = [
  "tripType",
  "cabin",
  "origin",
  "destination",
  "dates",
  "adults",
  "children",
  "directOnly",
] as const;
export type FlightField = (typeof FLIGHT_FIELDS)[number];

/** Raw form values, which may be empty, NaN or out of range. */
export type FlightSearchInput = {
  origin: string;
  originCode: string;
  destination: string;
  destinationCode: string;
  tripType: TripType;
  departDate: string;
  returnDate: string;
  adults: number;
  children: number;
  childAges: number[];
  cabin: string;
  directOnly: boolean;
};

export const FLIGHT_LIMITS = {
  adults: { min: 1, max: 30 },
  children: { min: 0, max: 10 },
  childAge: { min: 0, max: 17 },
} as const;

/** Three letters, as IATA airport and city codes are. */
export const AIRPORT_CODE_REGEX = /^[A-Za-z]{3}$/;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

function inRange(value: number, limits: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= limits.min && value <= limits.max;
}

/**
 * The airport code for a place: the code field when filled in, else the
 * place itself when it is a bare code in capitals ("LIS") or ends in one in
 * brackets ("Lisbon (LIS)"). A bare "lis" or "Aba" may be a city's name, so
 * it is left to `resolveAirport`.
 */
export function airportCode(place: string, code: string): string | undefined {
  const trimmedCode = code.trim();
  if (AIRPORT_CODE_REGEX.test(trimmedCode)) return trimmedCode.toUpperCase();
  const trimmed = place.trim();
  if (/^[A-Z]{3}$/.test(trimmed)) return trimmed;
  const bracketed = /\(([A-Za-z]{3})\)\s*$/.exec(trimmed);
  return bracketed ? bracketed[1].toUpperCase() : undefined;
}

/** Keep only the valid values from the form, for building links live. */
export function toFlightSearch(input: FlightSearchInput): FlightSearch {
  const search: FlightSearch = {
    tripType: input.tripType === "oneWay" ? "oneWay" : "return",
    cabin: (CABIN_CLASSES as readonly string[]).includes(input.cabin)
      ? (input.cabin as CabinClass)
      : "economy",
    directOnly: input.directOnly === true,
  };
  const origin = input.origin.trim();
  if (origin) search.origin = origin;
  const destination = input.destination.trim();
  if (destination) search.destination = destination;
  const originCode = airportCode(input.origin, input.originCode);
  if (originCode) search.originCode = originCode;
  const destinationCode = airportCode(input.destination, input.destinationCode);
  if (destinationCode) search.destinationCode = destinationCode;

  if (isValidDate(input.departDate)) {
    search.departDate = input.departDate;
    // YYYY-MM-DD strings compare correctly as text.
    if (
      search.tripType === "return" &&
      isValidDate(input.returnDate) &&
      input.returnDate > input.departDate
    ) {
      search.returnDate = input.returnDate;
    }
  }
  if (inRange(input.adults, FLIGHT_LIMITS.adults)) {
    search.adults = input.adults;
  }
  if (inRange(input.children, FLIGHT_LIMITS.children)) {
    const ages = input.childAges.slice(0, input.children);
    if (
      ages.length === input.children &&
      ages.every((age) => inRange(age, FLIGHT_LIMITS.childAge))
    ) {
      search.childAges = ages;
    }
  }
  return search;
}

/** True when the search has both airport codes, for code-only providers. */
export function hasAirportCodes(
  search: FlightSearch,
): search is FlightSearch & { originCode: string; destinationCode: string } {
  return (
    search.originCode !== undefined && search.destinationCode !== undefined
  );
}
