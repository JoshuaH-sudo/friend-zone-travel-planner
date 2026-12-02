import {
  hasPriceFilter,
  PRICE_RANGE,
  type AccommodationSearch,
} from "../search";
import { defineProvider } from "../url";

/**
 * Expedia Group hotel search, shared by Expedia (`/Hotel-Search`),
 * Hotels.com (`/Hotel-Search`) and Vrbo (`/search`).
 *
 * Example (Expedia; Barcelona, 4–8 Jan 2027, 1 adult, 1 room, up to $70/night):
 * `?rooms=1&destination=Barcelona%2C+Barcelona%2C+Catalonia%2C+Spain
 *  &regionId=513&startDate=2027-01-04&endDate=2027-01-08&adults=1
 *  &sort=RECOMMENDED&nightly_price=-3&nightly_price=70`
 *
 * These sites block automated requests, so only links captured by hand in a
 * browser confirm the format.
 */
export type ExpediaGroupSearchParams = {
  /** Free-text destination, e.g. `Barcelona`. Expedia resolves it itself. */
  destination?: string;
  /** Check-in date, `YYYY-MM-DD`. */
  startDate?: string;
  /** Check-out date, `YYYY-MM-DD`. */
  endDate?: string;
  /** Number of adults (per room as a comma list; here the total, in room 1). */
  adults?: number;
  /**
   * Children as a comma list of `<room>_<age>`, e.g. `1_7,1_4`.
   * Every child is put in room 1.
   */
  children?: string;
  /** Number of rooms. Not used by Vrbo, which books whole properties. */
  rooms?: number;
  /**
   * Price per night, repeated as `[min, max]` in the site's own currency
   * (USD on expedia.com; there is no currency parameter). The captured link
   * sent `-3` for the lowest handle; links here send `0`. With no upper limit
   * only the minimum is sent.
   */
  nightly_price?: number[];
  // Not set: `regionId` (Expedia's internal place ID, which free text cannot
  // supply) and `sort` (the default order is kept).
};

type ExpediaGroupOptions = {
  /** Send `rooms` (Expedia, Hotels.com) or not (Vrbo). */
  rooms: boolean;
  /** Send `nightly_price`; only confirmed for Expedia. */
  price: boolean;
};

export function toExpediaGroupParams(
  search: AccommodationSearch,
  options: ExpediaGroupOptions,
): ExpediaGroupSearchParams {
  const params: ExpediaGroupSearchParams = {
    destination: search.destination,
    startDate: search.checkIn,
    endDate: search.checkOut,
    adults: search.adults,
    children:
      search.childAges && search.childAges.length > 0
        ? search.childAges.map((age) => `1_${age}`).join(",")
        : undefined,
    rooms: options.rooms ? search.rooms : undefined,
  };
  if (options.price && hasPriceFilter(search)) {
    const min = search.priceMin ?? PRICE_RANGE.min;
    params.nightly_price =
      search.priceMax !== undefined ? [min, search.priceMax] : [min];
  }
  return params;
}

export const expediaProvider = defineProvider({
  id: "expedia",
  label: "Expedia",
  baseUrl: "https://www.expedia.com/Hotel-Search",
  toParams: (search) =>
    toExpediaGroupParams(search, { rooms: true, price: true }),
});

export const hotelsComProvider = defineProvider({
  id: "hotels",
  label: "Hotels.com",
  baseUrl: "https://www.hotels.com/Hotel-Search",
  toParams: (search) =>
    toExpediaGroupParams(search, { rooms: true, price: false }),
});

export const vrboProvider = defineProvider({
  id: "vrbo",
  label: "Vrbo",
  baseUrl: "https://www.vrbo.com/search",
  toParams: (search) =>
    toExpediaGroupParams(search, { rooms: false, price: false }),
});
