import {
  hasPriceFilter,
  PRICE_RANGE,
  STAY_FIELDS,
  type AccommodationSearch,
} from "../search";
import { defineProvider } from "../url";

/**
 * Trip.com hotel list: `https://www.trip.com/hotels/list`
 *
 * Example captured from Trip.com (Barcelona, 4–8 Jan 2027, 1 adult, 1 room,
 * up to $70/night), trimmed to the params used here:
 * `?cityName=Barcelona&searchWord=Barcelona&checkin=2027-01-04
 *  &checkout=2027-01-08&crn=1&adult=1&listFilters=...,15~Range*15*0~70,...
 *  &curr=USD`
 *
 * Trip.com's own links identify the place by `cityId`/`provinceId`/
 * `countryId`, which free text cannot supply; `keyword` is used instead and
 * the page was confirmed to read it, along with every other param below.
 */
export type TripComSearchParams = {
  /** Free-text destination, e.g. `Barcelona`. */
  keyword?: string;
  /** Check-in date, `YYYY-MM-DD`. */
  checkin?: string;
  /** Check-out date, `YYYY-MM-DD`. */
  checkout?: string;
  /** Number of adults. */
  adult?: number;
  /** Number of children; ages follow in `ages`. */
  children?: number;
  /** Child ages as a comma list, e.g. `7,4`. */
  ages?: string;
  /** Number of rooms ("crn" = room count). */
  crn?: number;
  /**
   * Comma list of filters. Price per night is `15~Range*15*<min>~<max>`,
   * with an empty max for no upper limit, e.g. `15~Range*15*0~70` or
   * `15~Range*15*50~` (read by the page as `0|70` and `50|`).
   */
  listFilters?: string;
  /** ISO 4217 currency for prices and the price filter, e.g. `USD`. */
  curr?: string;
};

export function toTripComParams(
  search: AccommodationSearch,
): TripComSearchParams {
  const params: TripComSearchParams = {
    keyword: search.destination,
    checkin: search.checkIn,
    checkout: search.checkOut,
    adult: search.adults,
    children: search.childAges?.length,
    ages:
      search.childAges && search.childAges.length > 0
        ? search.childAges.join(",")
        : undefined,
    crn: search.rooms,
  };
  if (hasPriceFilter(search)) {
    const min = search.priceMin ?? PRICE_RANGE.min;
    const max = search.priceMax ?? "";
    params.listFilters = `15~Range*15*${min}~${max}`;
    params.curr = search.currency;
  }
  return params;
}

export const tripComProvider = defineProvider({
  id: "tripcom",
  label: "Trip.com",
  baseUrl: "https://www.trip.com/hotels/list",
  fields: STAY_FIELDS,
  toParams: toTripComParams,
});
