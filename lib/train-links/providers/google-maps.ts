import { hasPlaces, type TrainSearch } from "../search";

/**
 * Google Maps: `https://www.google.com/maps/dir/?api=1`
 *
 * Example (London to Paris):
 * `?api=1&origin=London&destination=Paris&travelmode=transit`
 *
 * Google's documented Maps URLs format, opening public transport
 * directions between any two places. It has no date parameter.
 */
export type GoogleMapsDirectionsParams = {
  api: "1";
  origin: string;
  destination: string;
  travelmode: "transit";
};

export const googleMapsProvider = {
  id: "google-maps",
  label: "Google Maps",
  build(search: TrainSearch): string | undefined {
    if (!hasPlaces(search)) return undefined;
    const params: GoogleMapsDirectionsParams = {
      api: "1",
      origin: search.origin,
      destination: search.destination,
      travelmode: "transit",
    };
    const url = new URL("https://www.google.com/maps/dir/");
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    return url.toString();
  },
} as const;
