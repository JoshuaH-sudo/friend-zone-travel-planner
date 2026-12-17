import { hasPlaces, placeSlug, type TrainSearch } from "../search";

/**
 * Trainline: `https://www.thetrainline.com/en/train-times/<from>-to-<to>`
 *
 * Example (Frankfurt am Main to Zürich):
 * `https://www.thetrainline.com/en/train-times/frankfurt-am-main-to-zurich`
 *
 * The route page lists times and has a search box filled in with the
 * route. Trainline's results page needs station URNs, so dates and
 * travellers can't be passed. Rare routes may have no page.
 */
export const trainlineProvider = {
  id: "trainline",
  label: "Trainline",
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = placeSlug(search.origin);
    const to = placeSlug(search.destination);
    if (!from || !to) return undefined;
    return `https://www.thetrainline.com/en/train-times/${from}-to-${to}`;
  },
} as const;
