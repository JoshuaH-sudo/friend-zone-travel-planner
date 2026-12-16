/**
 * Turning a place into an IATA airport or city code. A code is only
 * "picked" when the match is confident; otherwise the matching airports
 * are offered as options. Pure, see the design §4.
 */

import { airportCode } from "@/lib/flight-links/search";
import { CITY_CODES, CITY_CODE_OF_AIRPORT } from "./city-codes";
import { distanceKm } from "./geo";
import { searchCities, type CityIndex } from "./match";
import { normalise, parsePlaceInput } from "./normalise";
import type { Airport, PlaceRef } from "./types";

/** Search radius around a picked place, by airport size. */
export const NEAR_KM = { large: 100, medium: 60 } as const;
/** How far to look for suggestions when nothing is near. */
export const FALLBACK_KM = 250;

export type AirportIndex = {
  airports: Airport[];
  byCode: Map<string, Airport>;
  /** Normalised municipality (before any comma), per airport. */
  municipality: string[];
  /** Normalised airport name, per airport. */
  name: string[];
};

export function indexAirports(airports: Airport[]): AirportIndex {
  return {
    airports,
    byCode: new Map(airports.map((a) => [a.iata, a])),
    municipality: airports.map((a) => normalise(a.municipality.split(",")[0])),
    name: airports.map((a) => normalise(a.name)),
  };
}

export type AirportOption =
  | { kind: "city"; code: string; name: string; cc: string }
  | {
      kind: "airport";
      code: string;
      name: string;
      municipality: string;
      cc: string;
      distanceKm?: number;
    };

export type AirportResolution = {
  /** The code to fill in, only when the match is confident. */
  pick?: AirportOption;
  /** What the code picker offers, best first. */
  options: AirportOption[];
};

const NONE: AirportResolution = { options: [] };

/** "London Heathrow Airport" → "London Heathrow". */
export function shortAirportName(name: string): string {
  return (
    name
      .replace(/\s+(International|Intl\.?|Regional|Domestic)?\s*(Airport|Airfield|Aerodrome|Air Base)$/i, "")
      .trim() || name
  );
}

export function cityOption(code: string): AirportOption {
  const city = CITY_CODES[code];
  return { kind: "city", code, name: city.name, cc: city.cc };
}

export function airportOption(
  airport: Airport,
  distance?: number,
): AirportOption {
  return {
    kind: "airport",
    code: airport.iata,
    name: shortAirportName(airport.name),
    municipality: airport.municipality.split(",")[0],
    cc: airport.cc,
    ...(distance === undefined ? {} : { distanceKm: Math.round(distance) }),
  };
}

/** City-code options for any code two or more of `airports` share, then the airports. */
function withCityCodes(airports: Airport[], distances?: number[]): AirportOption[] {
  const counts = new Map<string, number>();
  for (const a of airports) {
    const code = CITY_CODE_OF_AIRPORT[a.iata];
    if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  const cities = [...counts]
    .filter(([, n]) => n >= 2)
    .map(([code]) => cityOption(code));
  return [
    ...cities,
    ...airports.map((a, i) => airportOption(a, distances?.[i])),
  ];
}

/** The one city code that two or more of `airports` share, if exactly one. */
function sharedCityCode(airports: Airport[]): string | undefined {
  const codes = new Set<string>();
  const counts = new Map<string, number>();
  for (const a of airports) {
    const code = CITY_CODE_OF_AIRPORT[a.iata];
    if (!code) continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
    if ((counts.get(code) ?? 0) >= 2) codes.add(code);
  }
  return codes.size === 1 ? [...codes][0] : undefined;
}

/** Airports near a picked place: large within 100 km, medium within 60 km. */
export function resolveNear(
  place: { lat: number; lng: number },
  index: AirportIndex,
): AirportResolution {
  const all = index.airports
    .map((airport) => ({ airport, km: distanceKm(place, airport) }))
    .sort((a, b) => a.km - b.km);
  const near = all.filter(
    ({ airport, km }) =>
      km <= (airport.size === 1 ? NEAR_KM.large : NEAR_KM.medium),
  );
  if (near.length === 0) {
    const fallback = all.filter(({ km }) => km <= FALLBACK_KM).slice(0, 3);
    return {
      options: fallback.map(({ airport, km }) => airportOption(airport, km)),
    };
  }
  const airports = near.map((n) => n.airport);
  const options = withCityCodes(
    airports,
    near.map((n) => n.km),
  ).slice(0, 8);
  const shared = sharedCityCode(airports);
  if (shared) return { pick: cityOption(shared), options };
  const [first, second] = near;
  if (
    near.length === 1 ||
    (first.airport.size === 1 && second.km > 2 * first.km)
  ) {
    return { pick: airportOption(first.airport, first.km), options };
  }
  return { options };
}

/**
 * The airport or city code for what the user typed (and picked, when
 * `place` is set). Rules, in order:
 * 1. a known code typed as the place ("lis", "Lisbon (LIS)");
 * 2. a picked place: the nearest airports (`resolveNear`);
 * 3. free text: a city code's name, then airports by municipality or name,
 *    then the best exactly-named city's nearest airports.
 */
export function resolveAirport(
  input: string,
  {
    place,
    airports,
    cities,
  }: { place?: PlaceRef; airports: AirportIndex; cities?: CityIndex },
): AirportResolution {
  const text = input.trim();
  if (!text) return NONE;

  // 1. A code typed as the place.
  const typed = airportCode(text, "");
  if (typed) {
    if (CITY_CODES[typed]) {
      const city = CITY_CODES[typed];
      const members = city.airports
        .map((code) => airports.byCode.get(code))
        .filter((a): a is Airport => Boolean(a));
      return { pick: cityOption(typed), options: withCityCodes(members) };
    }
    const airport = airports.byCode.get(typed);
    if (airport) {
      const option = airportOption(airport);
      return { pick: option, options: [option] };
    }
  }

  // 2. A picked place with coordinates.
  if (place) return resolveNear(place, airports);

  // 3. Free text.
  const { query, country } = parsePlaceInput(text);
  if (!query) return NONE;

  for (const [code, city] of Object.entries(CITY_CODES)) {
    if (country && city.cc !== country) continue;
    if (city.names.some((name) => normalise(name) === query)) {
      const members = city.airports
        .map((iata) => airports.byCode.get(iata))
        .filter((a): a is Airport => Boolean(a));
      return { pick: cityOption(code), options: withCityCodes(members) };
    }
  }

  // Airports: an exact municipality, else an exact run of words in the
  // name ("Heathrow"), is confident; a prefix only suggests. Municipality
  // wins, so "Porto" isn't confused with "Porto Alegre" airport.
  const inTown: Airport[] = [];
  const named: Airport[] = [];
  const partial: Airport[] = [];
  airports.airports.forEach((airport, i) => {
    if (country && airport.cc !== country) return;
    const muni = airports.municipality[i];
    const name = airports.name[i];
    if (muni === query) inTown.push(airport);
    else if (` ${name} `.includes(` ${query} `)) named.push(airport);
    else if (
      query.length >= 3 &&
      (muni.startsWith(query) ||
        name.startsWith(query) ||
        muni.includes(` ${query}`) ||
        name.includes(` ${query}`))
    ) {
      partial.push(airport);
    }
  });
  const bySize = (a: Airport, b: Airport) =>
    a.size - b.size || a.iata.localeCompare(b.iata);

  const exact = inTown.length ? inTown : named;
  if (exact.length) {
    exact.sort(bySize);
    const options = withCityCodes(exact).slice(0, 8);
    if (exact.length === 1) return { pick: options[0], options };
    const shared = sharedCityCode(exact);
    if (shared) return { pick: cityOption(shared), options };
    return { options };
  }

  // A city with exactly this name: its nearest airports.
  if (cities) {
    const [best] = searchCities(cities, { query, country }, { limit: 1, typos: false });
    if (best?.tier === 1) {
      const near = resolveNear(best.city, airports);
      if (near.pick || near.options.length) return near;
    }
  }

  if (partial.length) {
    partial.sort(bySize);
    return { options: withCityCodes(partial).slice(0, 8) };
  }
  return NONE;
}
