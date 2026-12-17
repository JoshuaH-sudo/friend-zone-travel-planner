import { hasPlaces, placeSlug, type TrainSearch } from "../search";

/**
 * Omio: `https://www.omio.com/trains/<from>/<to>`
 *
 * Example (Frankfurt am Main to Zürich):
 * `https://www.omio.com/trains/frankfurt-am-main/zurich`
 *
 * The route page, with a search box filled in with the route. Omio's
 * results page needs its own position IDs, so dates and travellers can't
 * be passed.
 */
export const omioProvider = {
  id: "omio",
  label: "Omio",
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = placeSlug(search.origin);
    const to = placeSlug(search.destination);
    if (!from || !to) return undefined;
    return `https://www.omio.com/trains/${from}/${to}`;
  },
} as const;
