import { hasPlaces, type TrainField, type TrainSearch } from "../search";

/**
 * Rome2Rio: `https://www.rome2rio.com/map/<From>/<To>?<params>`
 *
 * Example (Berlin to Wrocław, 18 to 21 Dec 2026):
 * `https://www.rome2rio.com/map/Berlin/Wroc%C5%82aw?route=Train&departureDate=2026-12-18&returnDate=2026-12-21`
 *
 * Free text in two path segments. It shows every way to travel between the
 * places; `route=Train` opens the train route. Dates are passed on to the
 * operators it links to. No travellers, class or direct trains.
 */
export type Rome2RioSearchParams = {
  /** Open the train route: `Train`. */
  route: "Train";
  /** YYYY-MM-DD. */
  departureDate?: string;
  /** YYYY-MM-DD. */
  returnDate?: string;
};

export const rome2rioProvider = {
  id: "rome2rio",
  label: "Rome2Rio",
  fields: [
    "origin",
    "destination",
    "departDate",
    "returnDate",
  ] satisfies TrainField[],
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = encodeURIComponent(search.origin);
    const to = encodeURIComponent(search.destination);
    const params: Rome2RioSearchParams = { route: "Train" };
    if (search.departDate) {
      params.departureDate = search.departDate;
      if (search.returnDate) params.returnDate = search.returnDate;
    }
    const query = new URLSearchParams(params).toString();
    return `https://www.rome2rio.com/map/${from}/${to}?${query}`;
  },
} as const;
