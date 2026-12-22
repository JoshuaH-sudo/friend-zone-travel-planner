import {
  hasPriceFilter,
  PRICE_RANGE,
  STAY_FIELDS,
  type AccommodationSearch,
} from "../search";
import { defineProvider, type AccommodationProviderId } from "../url";

/**
 * Expedia Group hotel search, shared by Expedia (`/Hotel-Search`),
 * Hotels.com (`/Hotel-Search`) and Vrbo (`/search`).
 *
 * Example (Expedia; Barcelona, 4–8 Jan 2027, 1 adult, 1 room, up to $70/night):
 * `?rooms=1&destination=Barcelona%2C+Barcelona%2C+Catalonia%2C+Spain
 *  &regionId=513&startDate=2027-01-04&endDate=2027-01-08&adults=1
 *  &sort=RECOMMENDED&nightly_price=-3&nightly_price=70`
 *
 * Example (Vrbo; Yokohama, 13–19 Dec 2026, 2 adults, 1 child aged 5,
 * up to $109/night) — same params, no `rooms`:
 * `/search?destination=Yokohama%2C+Kanagawa+Prefecture%2C+Japan&regionId=10593
 *  &startDate=2026-12-13&endDate=2026-12-19&adults=2&children=1_5
 *  &sort=RECOMMENDED&nightly_price=-3&nightly_price=109`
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
   * Children as a comma list of `<room>_<age>`, e.g. `1_5` (one child aged 5
   * in room 1) or `1_7,1_4`.
   * Every child is put in room 1.
   */
  children?: string;
  /** Number of rooms. Not used by Vrbo, which books whole properties. */
  rooms?: number;
  /**
   * Price per night, repeated as `[min, max]` in the site's own currency
   * (USD on expedia.com and vrbo.com; there is no currency parameter). Both
   * captured links sent `-3` for the lowest handle; links here send `0`. With
   * no upper limit only the minimum is sent.
   */
  nightly_price?: number[];
  // Not set: `regionId` (Expedia's internal place ID, which free text cannot
  // supply) and `sort` (the default order is kept).
};

type ExpediaGroupOptions = {
  /** Send `rooms` (Expedia, Hotels.com) or not (Vrbo). */
  rooms: boolean;
  /** Send `nightly_price`; confirmed for Expedia and Vrbo. */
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

/** One Expedia Group site; its fields follow from the same options. */
function expediaGroupProvider<Id extends AccommodationProviderId>(
  id: Id,
  label: string,
  baseUrl: string,
  options: ExpediaGroupOptions,
) {
  return defineProvider({
    id,
    label,
    baseUrl,
    fields: STAY_FIELDS.filter(
      (field) =>
        (field !== "rooms" || options.rooms) &&
        (field !== "price" || options.price),
    ),
    toParams: (search) => toExpediaGroupParams(search, options),
  });
}

export const expediaProvider = expediaGroupProvider(
  "expedia",
  "Expedia",
  "https://www.expedia.com/Hotel-Search",
  { rooms: true, price: true },
);

export const hotelsComProvider = expediaGroupProvider(
  "hotels",
  "Hotels.com",
  "https://www.hotels.com/Hotel-Search",
  { rooms: true, price: false },
);

export const vrboProvider = expediaGroupProvider(
  "vrbo",
  "Vrbo",
  "https://www.vrbo.com/search",
  { rooms: false, price: true },
);
