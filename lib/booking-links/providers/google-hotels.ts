import { format } from "date-fns";
import { enUS } from "date-fns/locale";
import type { AccommodationSearch } from "../search";
import { defineProvider } from "../url";

/**
 * Google Hotels search: `https://www.google.com/travel/search`
 *
 * Example (Barcelona, 4–8 Jan 2027):
 * `?q=hotels%20in%20barcelona%20from%20January%204%202027%20to%20January%208%202027
 *  &ved=...&ts=...&qs=CAE4DQ&ap=MAE`
 *
 * Google ignores `checkin`/`checkout` params but reads English dates written
 * in `q`. It does not read guests or prices from `q`.
 */
export type GoogleHotelsSearchParams = {
  /**
   * Natural-language query:
   * `hotels in <destination> from <Month D YYYY> to <Month D YYYY>`,
   * always in English, e.g. `hotels in barcelona from January 4 2027 to January 8 2027`.
   */
  q: string;
  // Not set: `ts` (encoded search state with dates, guests and currency),
  // `qs`, `ap` and `ved` (opaque tracking/state values Google generates).
};

/** "2027-01-04" -> "January 4 2027". */
function toGoogleDateText(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  return format(new Date(y, m - 1, d), "MMMM d yyyy", { locale: enUS });
}

export function toGoogleHotelsParams(
  search: AccommodationSearch,
): GoogleHotelsSearchParams {
  let q = search.destination ? `hotels in ${search.destination}` : "hotels";
  if (search.checkIn && search.checkOut) {
    q += ` from ${toGoogleDateText(search.checkIn)} to ${toGoogleDateText(search.checkOut)}`;
  }
  return { q };
}

export const googleHotelsProvider = defineProvider({
  id: "google",
  label: "Google Hotels",
  baseUrl: "https://www.google.com/travel/search",
  fields: ["destination", "dates"],
  toParams: toGoogleHotelsParams,
});
