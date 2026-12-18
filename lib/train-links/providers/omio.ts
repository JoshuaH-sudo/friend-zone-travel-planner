import {
  hasPlaces,
  placeSlug,
  type TrainField,
  type TrainSearch,
} from "../search";

/**
 * Omio: `https://www.omio.com/trains/<from>/<to>?departure_date=<DD/MM/YYYY>`
 *
 * Example (Berlin to Wrocław, 18 to 21 Dec 2026):
 * `https://www.omio.com/trains/berlin/wroclaw?departure_date=18%2F12%2F2026&return_date=21%2F12%2F2026`
 *
 * The route page, with its search box filled in with the route and the
 * dates. Omio's results page needs its own search ID, made when the user
 * presses Search, so travellers, class and direct trains can't be passed.
 */
export type OmioSearchParams = {
  /** Outward date, `DD/MM/YYYY`. */
  departure_date?: string;
  /** Return date, `DD/MM/YYYY`. */
  return_date?: string;
};

/** `2026-12-18` → `18/12/2026`. */
const omioDate = (iso: string) => iso.split("-").reverse().join("/");

export const omioProvider = {
  id: "omio",
  label: "Omio",
  fields: [
    "origin",
    "destination",
    "departDate",
    "returnDate",
  ] satisfies TrainField[],
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = placeSlug(search.origin);
    const to = placeSlug(search.destination);
    if (!from || !to) return undefined;
    const url = new URL(`https://www.omio.com/trains/${from}/${to}`);
    const params: OmioSearchParams = {};
    if (search.departDate) {
      params.departure_date = omioDate(search.departDate);
      if (search.returnDate) params.return_date = omioDate(search.returnDate);
    }
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    return url.toString();
  },
} as const;
