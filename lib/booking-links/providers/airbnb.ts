import type { AccommodationSearch } from "../search";
import { defineProvider } from "../url";

/**
 * Airbnb home search: `https://www.airbnb.com/s/homes`
 *
 * Example (Barcelona, 4–8 Jan 2027, 1 adult, up to $70/night):
 * `/s/barcelona/homes?query=barcelona&checkin=2027-01-04&checkout=2027-01-08
 *  &adults=1&children=0&price_max=70&currency=USD`
 *
 * Airbnb's own links also put the destination in the path (`/s/barcelona/homes`),
 * but Airbnb geocodes that segment and an encoded comma sent "Lisbon, Portugal"
 * to Mafra. So the path stays `/s/homes` and the destination goes in `query`.
 * There are no rooms or child-age parameters.
 */
export type AirbnbSearchParams = {
  /** Free-text destination, e.g. `barcelona`. */
  query?: string;
  /** Check-in date, `YYYY-MM-DD`. */
  checkin?: string;
  /** Check-out date, `YYYY-MM-DD`. */
  checkout?: string;
  /** Number of adults. */
  adults?: number;
  /** Number of children (ages are not supported). */
  children?: number;
  /** Minimum price per night, in `currency`. */
  price_min?: number;
  /** Maximum price per night, in `currency`. */
  price_max?: number;
  /** ISO 4217 currency for prices and price filters, e.g. `USD`. */
  currency?: string;
};

export function toAirbnbParams(
  search: AccommodationSearch,
): AirbnbSearchParams {
  return {
    query: search.destination,
    checkin: search.checkIn,
    checkout: search.checkOut,
    adults: search.adults,
    children: search.childAges?.length,
    price_min: search.priceMin,
    price_max: search.priceMax,
    currency: search.currency,
  };
}

export const airbnbProvider = defineProvider({
  id: "airbnb",
  label: "Airbnb",
  baseUrl: "https://www.airbnb.com/s/homes",
  fields: ["destination", "dates", "adults", "children", "price"],
  toParams: toAirbnbParams,
});
