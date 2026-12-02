/**
 * Pure builders for prefilled search links on external booking providers.
 *
 * Provider URL formats are public but unversioned; keep every format in this
 * file so a provider change only needs fixing in one place.
 */

import { format } from "date-fns";
import { enUS } from "date-fns/locale";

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

export type AccommodationProviderId =
  | "booking"
  | "airbnb"
  | "expedia"
  | "hotels"
  | "vrbo"
  | "tripcom"
  | "google";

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
  if (search.currency) {
    // Booking's price filter: price=<CUR>-<min>-<max>-1, "max" for no limit.
    params.set("selected_currency", search.currency);
    const min = search.priceMin ?? PRICE_RANGE.min;
    const max = search.priceMax ?? "max";
    params.set("nflt", `price=${search.currency}-${min}-${max}-1`);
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
  if (search.priceMin !== undefined) {
    params.set("price_min", String(search.priceMin));
  }
  if (search.priceMax !== undefined) {
    params.set("price_max", String(search.priceMax));
  }
  if (search.currency) params.set("currency", search.currency);
  return url.toString();
}

/**
 * Expedia-group search (Expedia, Hotels.com, Vrbo). `children` is a comma
 * list of `<room>_<age>`; every child is put in room 1. These sites block
 * automated requests, so the format has only been checked by hand.
 */
function buildExpediaGroupUrl(
  base: string,
  search: AccommodationSearch,
  includeRooms: boolean,
): string {
  const url = new URL(base);
  const params = url.searchParams;
  if (search.destination) params.set("destination", search.destination);
  if (search.checkIn && search.checkOut) {
    params.set("startDate", search.checkIn);
    params.set("endDate", search.checkOut);
  }
  if (search.adults !== undefined) params.set("adults", String(search.adults));
  if (search.childAges && search.childAges.length > 0) {
    params.set("children", search.childAges.map((age) => `1_${age}`).join(","));
  }
  if (includeRooms && search.rooms !== undefined) {
    params.set("rooms", String(search.rooms));
  }
  return url.toString();
}

function buildTripComUrl(search: AccommodationSearch): string {
  const url = new URL("https://www.trip.com/hotels/list");
  const params = url.searchParams;
  if (search.destination) params.set("keyword", search.destination);
  if (search.checkIn && search.checkOut) {
    params.set("checkin", search.checkIn);
    params.set("checkout", search.checkOut);
  }
  if (search.adults !== undefined) params.set("adult", String(search.adults));
  if (search.childAges) {
    params.set("children", String(search.childAges.length));
    if (search.childAges.length > 0) {
      params.set("ages", search.childAges.join(","));
    }
  }
  if (search.rooms !== undefined) params.set("crn", String(search.rooms));
  return url.toString();
}

/** "2027-03-10" -> "March 10 2027", always in English for Google to parse. */
function toGoogleDateText(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  return format(new Date(y, m - 1, d), "MMMM d yyyy", { locale: enUS });
}

/**
 * Google ignores date parameters but reads English dates written in `q`.
 * It does not read guest counts from `q`, so those are left out.
 */
function buildGoogleHotelsUrl(search: AccommodationSearch): string {
  const url = new URL("https://www.google.com/travel/search");
  let query = search.destination ? `hotels in ${search.destination}` : "hotels";
  if (search.checkIn && search.checkOut) {
    query += ` from ${toGoogleDateText(search.checkIn)} to ${toGoogleDateText(search.checkOut)}`;
  }
  url.searchParams.set("q", query);
  return url.toString();
}

export const accommodationProviders: AccommodationProvider[] = [
  { id: "booking", label: "Booking.com", build: buildBookingUrl },
  { id: "airbnb", label: "Airbnb", build: buildAirbnbUrl },
  {
    id: "expedia",
    label: "Expedia",
    build: (s) =>
      buildExpediaGroupUrl("https://www.expedia.com/Hotel-Search", s, true),
  },
  {
    id: "hotels",
    label: "Hotels.com",
    build: (s) =>
      buildExpediaGroupUrl("https://www.hotels.com/Hotel-Search", s, true),
  },
  {
    id: "vrbo",
    label: "Vrbo",
    // Vrbo books whole properties, so there is no rooms parameter.
    build: (s) => buildExpediaGroupUrl("https://www.vrbo.com/search", s, false),
  },
  { id: "tripcom", label: "Trip.com", build: buildTripComUrl },
  { id: "google", label: "Google Hotels", build: buildGoogleHotelsUrl },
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
