/**
 * The provider-neutral accommodation search, and the rules for turning raw
 * form values into it. Each provider maps this onto its own query params.
 */

/**
 * A search with only valid values. Any field left undefined is omitted from
 * the provider links, and the provider asks for it instead.
 */
export type AccommodationSearch = {
  destination?: string;
  /** YYYY-MM-DD; set together with checkOut, or neither. */
  checkIn?: string;
  /** YYYY-MM-DD; later than checkIn. */
  checkOut?: string;
  adults?: number;
  /** One age (0-17) per child; undefined omits children entirely. */
  childAges?: number[];
  rooms?: number;
  /** Price per night, in `currency`. Set only when narrower than the full range. */
  priceMin?: number;
  priceMax?: number;
  /** ISO 4217 code; set whenever priceMin or priceMax is set. */
  currency?: string;
};

/**
 * The stays form fields a provider's link can carry, in form order. Each
 * provider lists the ones it uses in `fields`.
 */
export const STAY_FIELDS = [
  "destination",
  "dates",
  "adults",
  "children",
  "rooms",
  "price",
] as const;
export type StayField = (typeof STAY_FIELDS)[number];

/** Raw form values, which may be empty, NaN or out of range. */
export type AccommodationSearchInput = {
  destination: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  /** [min, max] price per night from the slider. */
  priceRange: [number, number];
  currency: string;
};

/** Price slider bounds; the top value means "no maximum". */
export const PRICE_RANGE = { min: 0, max: 500, step: 10 } as const;

export const ACCOMMODATION_LIMITS = {
  adults: { min: 1, max: 30 },
  children: { min: 0, max: 10 },
  rooms: { min: 1, max: 30 },
  childAge: { min: 0, max: 17 },
} as const;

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

/** Keep only the valid values from the form, for building links live. */
export function toAccommodationSearch(
  input: AccommodationSearchInput,
): AccommodationSearch {
  const search: AccommodationSearch = {};
  const destination = input.destination.trim();
  if (destination) search.destination = destination;
  // YYYY-MM-DD strings compare correctly as text.
  if (
    isValidDate(input.checkIn) &&
    isValidDate(input.checkOut) &&
    input.checkOut > input.checkIn
  ) {
    search.checkIn = input.checkIn;
    search.checkOut = input.checkOut;
  }
  if (inRange(input.adults, ACCOMMODATION_LIMITS.adults)) {
    search.adults = input.adults;
  }
  if (inRange(input.rooms, ACCOMMODATION_LIMITS.rooms)) {
    search.rooms = input.rooms;
  }
  if (inRange(input.children, ACCOMMODATION_LIMITS.children)) {
    const ages = input.childAges.slice(0, input.children);
    if (
      ages.length === input.children &&
      ages.every((age) => inRange(age, ACCOMMODATION_LIMITS.childAge))
    ) {
      search.childAges = ages;
    }
  }
  const [priceMin, priceMax] = input.priceRange;
  if (Number.isFinite(priceMin) && priceMin > PRICE_RANGE.min) {
    search.priceMin = priceMin;
  }
  if (Number.isFinite(priceMax) && priceMax < PRICE_RANGE.max) {
    search.priceMax = priceMax;
  }
  if (search.priceMin !== undefined || search.priceMax !== undefined) {
    search.currency = input.currency;
  }
  return search;
}

/** True when the search carries a price filter. */
export function hasPriceFilter(
  search: AccommodationSearch,
): search is AccommodationSearch & { currency: string } {
  return search.currency !== undefined;
}
