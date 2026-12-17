/**
 * Matching typed text against cities and the user's own places. Pure: no
 * React, no fetching, so it can be tested with `bun test`.
 */

import { countryName, normalise, parsePlaceInput, type PlaceQuery } from "./normalise";
import type { Admin1File, City, PlaceRef } from "./types";

/**
 * How closely a name matches: 1 exact, 2 the name starts with the query,
 * 3 a word in the name starts with it, 4 one typo away. 0 is no match.
 */
export type Tier = 0 | 1 | 2 | 3 | 4;

/** True when `a` and `b` differ by at most one insert, delete or change. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** The best tier of any of `keys` (already normalised) for `query`. */
export function tierOf(keys: string[], query: string, typos = true): Tier {
  if (!query) return 0;
  let best: Tier = 0;
  for (const key of keys) {
    if (key === query) return 1;
    if (key.startsWith(query)) best = 2;
    else if (best !== 2 && best !== 3 && query.length >= 3) {
      if (key.includes(` ${query}`)) best = 3;
      else if (typos && !best && query.length >= 5 && withinOneEdit(key, query)) {
        best = 4;
      }
    }
  }
  return best;
}

export type CityIndex = {
  cities: City[];
  /** Normalised names per city, same order as `cities`. */
  keys: string[][];
  admin1: Admin1File;
};

export function indexCities(cities: City[], admin1: Admin1File = {}): CityIndex {
  return {
    cities,
    keys: cities.map((city) => [...new Set(city.names.map(normalise))]),
    admin1,
  };
}

export function admin1Name(index: CityIndex, city: City): string | undefined {
  return index.admin1[`${city.cc}.${city.admin1}`];
}

export type CityMatch = { city: City; tier: Tier };

/**
 * Cities for the typed text, best match first, then by population. A
 * trailing ", Country" limits the results to that country; any other
 * suffix narrows them to matching regions when some match.
 */
export function searchCities(
  index: CityIndex,
  input: string | PlaceQuery,
  { limit = 8, typos = true }: { limit?: number; typos?: boolean } = {},
): CityMatch[] {
  const { query, country, region } =
    typeof input === "string" ? parsePlaceInput(input) : input;
  if (!query) return [];
  let matches: CityMatch[] = [];
  index.cities.forEach((city, i) => {
    if (country && city.cc !== country) return;
    const tier = tierOf(index.keys[i], query, typos);
    if (tier) matches.push({ city, tier });
  });
  if (region) {
    const inRegion = matches.filter(({ city }) => {
      const name = admin1Name(index, city);
      if (!name) return false;
      const key = normalise(name);
      return key.startsWith(region) || key.includes(` ${region}`);
    });
    if (inRegion.length) matches = inRegion;
  }
  matches.sort(
    (a, b) => a.tier - b.tier || b.city.population - a.city.population,
  );
  return matches.slice(0, limit);
}

/** The city's name in the app's language: German names where known. */
export function cityName(city: City, locale: string): string {
  return locale.startsWith("de") && city.de ? city.de : city.name;
}

/**
 * "Lisbon, Portugal", or "Portland, Maine, United States" when the region
 * is needed to tell it apart.
 */
export function cityLabel(
  city: City,
  locale: string,
  region?: string,
): string {
  const name = cityName(city, locale);
  const country = countryName(city.cc, locale);
  return region ? `${name}, ${region}, ${country}` : `${name}, ${country}`;
}

/**
 * Display labels for a list of matches. The region is added only where two
 * results would otherwise read the same.
 */
export function cityLabels(
  index: CityIndex,
  matches: CityMatch[],
  locale: string,
): string[] {
  const plain = matches.map(({ city }) => cityLabel(city, locale));
  return matches.map(({ city }, i) =>
    plain.indexOf(plain[i]) !== plain.lastIndexOf(plain[i])
      ? cityLabel(city, locale, admin1Name(index, city))
      : plain[i],
  );
}

export function toPlaceRef(city: City, label: string, locale: string): PlaceRef {
  return {
    label,
    name: cityName(city, locale),
    cc: city.cc,
    lat: city.lat,
    lng: city.lng,
  };
}

/** Where one of the user's own places comes from. */
export type OwnPlaceGroup = "board" | "stop" | "recent";

export type OwnPlace = {
  group: OwnPlaceGroup;
  /** What picking it puts in the field. */
  label: string;
  /** Coordinates, when known. */
  place?: PlaceRef;
};

/**
 * The user's own places matching the text, in their given order within
 * each tier (no typo matches). Empty text lists them all.
 */
export function matchOwnPlaces(places: OwnPlace[], input: string): OwnPlace[] {
  const query = normalise(input);
  if (!query) return places;
  return places
    .map((place, i) => ({
      place,
      i,
      tier: tierOf(
        [normalise(place.label), normalise(place.place?.name ?? "")].filter(
          Boolean,
        ),
        query,
        false,
      ),
    }))
    .filter((m) => m.tier)
    .sort((a, b) => a.tier - b.tier || a.i - b.i)
    .map((m) => m.place);
}

/** True when a city is the same place as one of the user's own places. */
export function isOwnPlace(city: City, own: OwnPlace[], locale: string): boolean {
  const names = new Set(city.names.map(normalise));
  names.add(normalise(cityName(city, locale)));
  return own.some((place) => {
    // A trip stop's country isn't known (""); match it on the name alone.
    if (place.place?.cc && place.place.cc !== city.cc) return false;
    const label = normalise(place.label.split(",")[0]);
    return names.has(label);
  });
}
