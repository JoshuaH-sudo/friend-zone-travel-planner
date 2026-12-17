import { hasPlaces, type TrainSearch } from "../search";

/**
 * Rome2Rio: `https://www.rome2rio.com/map/<From>/<To>`
 *
 * Example (London to Paris): `https://www.rome2rio.com/map/London/Paris`
 *
 * Free text in two path segments. It shows every way to travel between the
 * places, trains included, with links on to the operators. No dates.
 */
export const rome2rioProvider = {
  id: "rome2rio",
  label: "Rome2Rio",
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = encodeURIComponent(search.origin);
    const to = encodeURIComponent(search.destination);
    return `https://www.rome2rio.com/map/${from}/${to}`;
  },
} as const;
