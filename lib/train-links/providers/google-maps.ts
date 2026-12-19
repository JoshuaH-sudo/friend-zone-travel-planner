import { hasPlaces, type TrainField, type TrainSearch } from "../search";

/**
 * Google Maps: `https://www.google.com/maps/dir/<From>/<To>/data=<data>`
 *
 * Example (Berlin to Wrocław, leaving 18 Dec 2026 at 08:00):
 * `https://www.google.com/maps/dir/Berlin/Wroc%C5%82aw/data=!4m6!4m5!2m3!6e0!7e2!8j1797580800!3e3`
 *
 * The `data` part is Google's own encoding, as in the links Maps makes:
 * `!3e3` picks public transport, and `!2m3!6e0!7e2!8j<seconds>` sets a
 * departure time, given as local time written as if it were UTC. The
 * `!4m<n>` blocks count the entries nested in them. One way only, with no
 * travellers or class.
 */

/** The form has no time of day, so searches start from 08:00. */
const DEPARTURE_HOUR = 8;

/** `2026-12-18` at 08:00 local time, as Google writes it. */
function departureSeconds(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, DEPARTURE_HOUR) / 1000;
}

export function googleMapsData(departDate?: string): string {
  return departDate
    ? `!4m6!4m5!2m3!6e0!7e2!8j${departureSeconds(departDate)}!3e3`
    : "!4m2!4m1!3e3";
}

export const googleMapsProvider = {
  id: "google-maps",
  label: "Google Maps",
  fields: ["origin", "destination", "departDate"] satisfies TrainField[],
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const from = encodeURIComponent(search.origin);
    const to = encodeURIComponent(search.destination);
    return `https://www.google.com/maps/dir/${from}/${to}/data=${googleMapsData(search.departDate)}`;
  },
} as const;
