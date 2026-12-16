/**
 * Loads the bundled place data from `public/data/places/` on demand. Each
 * file is fetched once per page; a failed fetch is tried again next time.
 */

import { indexAirports, type AirportIndex } from "./airports";
import { indexCities, type CityIndex } from "./match";
import {
  decodeAirport,
  decodeCity,
  type Admin1File,
  type AirportsFile,
  type CitiesFile,
  type City,
} from "./types";

export const PLACES_DATA_PATH = "/data/places";

async function fetchJson<T>(file: string): Promise<T> {
  const res = await fetch(`${PLACES_DATA_PATH}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Cache a promise, forgetting it when it fails so it can be retried. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | undefined;
  return () => {
    promise ??= load().catch((error: unknown) => {
      promise = undefined;
      throw error;
    });
    return promise;
  };
}

export const loadAirports = once<AirportIndex>(async () => {
  const file = await fetchJson<AirportsFile>("airports.v1.json");
  return indexAirports(file.rows.map(decodeAirport));
});

const loadAdmin1 = once(() => fetchJson<Admin1File>("admin1.v1.json"));

const loadCoreRows = once(async (): Promise<City[]> => {
  const file = await fetchJson<CitiesFile>("cities-core.v1.json");
  return file.rows.map(decodeCity);
});

/** Cities of 100,000 or more, with region names. */
export const loadCoreCities = once<CityIndex>(async () => {
  const [cities, admin1] = await Promise.all([loadCoreRows(), loadAdmin1()]);
  return indexCities(cities, admin1);
});

/** Every bundled city, biggest first. */
export const loadAllCities = once<CityIndex>(async () => {
  const [core, admin1, rest] = await Promise.all([
    loadCoreRows(),
    loadAdmin1(),
    fetchJson<CitiesFile>("cities-rest.v1.json"),
  ]);
  return indexCities([...core, ...rest.rows.map(decodeCity)], admin1);
});
