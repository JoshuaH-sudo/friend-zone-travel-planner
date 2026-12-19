import {
  hasPlaces,
  placeSlug,
  type TrainField,
  type TrainSearch,
} from "../search";

/**
 * Trainline: `https://www.thetrainline.com/en/train-times/<from>-to-<to>`
 *
 * Example (Frankfurt am Main to Zürich):
 * `https://www.thetrainline.com/en/train-times/frankfurt-am-main-to-zurich`
 *
 * The route page lists times and has a search box filled in with the
 * route. Trainline's results page
 * (`/book/results?origin=urn:trainline:generic:loc:7630&...`) needs
 * station URNs, which only Trainline's location search gives, and it can't
 * be called from the browser. So dates, travellers, class and direct
 * trains can't be passed. Rare routes may have no page.
 */
export const trainlineProvider = {
  id: "trainline",
  label: "Trainline",
  fields: ["origin", "destination"] satisfies TrainField[],
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = placeSlug(search.origin);
    const to = placeSlug(search.destination);
    if (!from || !to) return undefined;
    return `https://www.thetrainline.com/en/train-times/${from}-to-${to}`;
  },
} as const;
