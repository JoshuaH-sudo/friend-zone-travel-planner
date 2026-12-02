/**
 * Pure builders for prefilled search links on external booking providers.
 *
 * Provider URL formats are public but unversioned; keep every format in this
 * file so a provider change only needs fixing in one place.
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
};

/** Raw form values, which may be empty, NaN or out of range. */
export type AccommodationSearchInput = {
  destination: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
};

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
  return search;
}

export type AccommodationProviderId = "booking" | "airbnb";

export type ProviderLink = {
  id: AccommodationProviderId;
  label: string;
  url: string;
};

type AccommodationProvider = {
  id: AccommodationProviderId;
  label: string;
  build: (search: AccommodationSearch) => string;
};

function buildBookingUrl(search: AccommodationSearch): string {
  const url = new URL("https://www.booking.com/searchresults.html");
  const params = url.searchParams;
  if (search.destination) params.set("ss", search.destination);
  if (search.checkIn && search.checkOut) {
    params.set("checkin", search.checkIn);
    params.set("checkout", search.checkOut);
  }
  if (search.adults !== undefined) {
    params.set("group_adults", String(search.adults));
  }
  if (search.childAges) {
    params.set("group_children", String(search.childAges.length));
  }
  if (search.rooms !== undefined) params.set("no_rooms", String(search.rooms));
  for (const age of search.childAges ?? []) {
    params.append("age", String(age));
  }
  return url.toString();
}

function buildAirbnbUrl(search: AccommodationSearch): string {
  // The destination goes only in `query`: Airbnb resolves a path segment
  // such as /s/Lisbon%2C%20Portugal/homes to the wrong place (Mafra).
  // Airbnb has no rooms or child-age parameters in its public search URL.
  const url = new URL("https://www.airbnb.com/s/homes");
  const params = url.searchParams;
  if (search.destination) params.set("query", search.destination);
  if (search.checkIn && search.checkOut) {
    params.set("checkin", search.checkIn);
    params.set("checkout", search.checkOut);
  }
  if (search.adults !== undefined) params.set("adults", String(search.adults));
  if (search.childAges) {
    params.set("children", String(search.childAges.length));
  }
  return url.toString();
}

export const accommodationProviders: AccommodationProvider[] = [
  { id: "booking", label: "Booking.com", build: buildBookingUrl },
  { id: "airbnb", label: "Airbnb", build: buildAirbnbUrl },
];

export function buildAccommodationLinks(
  search: AccommodationSearch,
): ProviderLink[] {
  return accommodationProviders.map((provider) => ({
    id: provider.id,
    label: provider.label,
    url: provider.build(search),
  }));
}
