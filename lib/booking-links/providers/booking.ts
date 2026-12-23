import {
  hasPriceFilter,
  PRICE_RANGE,
  STAY_FIELDS,
  type AccommodationSearch,
} from "../search";
import { defineProvider } from "../url";

/**
 * Booking.com search results: `https://www.booking.com/searchresults.html`
 *
 * Example (Barcelona, 4–8 Jan 2027, 1 adult, 1 room, up to $70/night):
 * `?ss=barcelona&checkin=2027-01-04&checkout=2027-01-08&group_adults=1
 *  &group_children=0&no_rooms=1&selected_currency=USD&nflt=price%3DUSD-0-70-1`
 */
export type BookingSearchParams = {
  /** Free-text destination ("search string"), e.g. `barcelona`. */
  ss?: string;
  /** Check-in date, `YYYY-MM-DD`. */
  checkin?: string;
  /** Check-out date, `YYYY-MM-DD`. */
  checkout?: string;
  /** Total adults across all rooms. */
  group_adults?: number;
  /** Number of children; one `age` per child must follow. */
  group_children?: number;
  /** Number of rooms. */
  no_rooms?: number;
  /** Repeated once per child, each 0–17: `age=7&age=4`. */
  age?: number[];
  /** ISO 4217 currency prices are shown in, e.g. `USD`. */
  selected_currency?: string;
  /**
   * Filter list. Price per night is
   * `price=<CUR>-<min>-<max>-1`, with the word `max` for no upper limit,
   * e.g. `price=USD-0-70-1` or `price=USD-50-max-1`.
   */
  nflt?: string;
};

export function toBookingParams(
  search: AccommodationSearch,
): BookingSearchParams {
  const params: BookingSearchParams = {
    ss: search.destination,
    checkin: search.checkIn,
    checkout: search.checkOut,
    group_adults: search.adults,
    group_children: search.childAges?.length,
    no_rooms: search.rooms,
    age: search.childAges,
  };
  if (hasPriceFilter(search)) {
    const min = search.priceMin ?? PRICE_RANGE.min;
    const max = search.priceMax ?? "max";
    params.selected_currency = search.currency;
    params.nflt = `price=${search.currency}-${min}-${max}-1`;
  }
  return params;
}

export const bookingProvider = defineProvider({
  id: "booking",
  label: "Booking.com",
  baseUrl: "https://www.booking.com/searchresults.html",
  fields: STAY_FIELDS,
  toParams: toBookingParams,
});
