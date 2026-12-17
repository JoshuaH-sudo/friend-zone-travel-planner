/**
 * Turning a place into an IATA airport or city code. A code is only
 * "picked" when the match is confident; otherwise the matching airports
 * are offered as options. Pure, see the design §4.
 */

import { airportCode } from "@/lib/flight-links/search";
import { AIRPORT_NAMES } from "./airport-names";
import { CITY_CODES, CITY_CODE_OF_AIRPORT } from "./city-codes";
import { distanceKm } from "./geo";
import { searchCities, withinOneEdit, type CityIndex } from "./match";
import { countryCode, normalise, parsePlaceInput } from "./normalise";
import type { Airport, PlaceRef } from "./types";

/** Search radius around a picked place, by airport size. */
export const NEAR_KM = { large: 100, medium: 60 } as const;
/** How far to look for suggestions when nothing is near. */
export const FALLBACK_KM = 250;
/**
 * A typed city name is only taken to mean the biggest city of that name
 * when the next one is under this share of its population (Naples, Italy
 * over Naples, Florida; but Portland, Oregon vs Portland, Maine is asked).
 */
export const DOMINANT_CITY_RATIO = 0.1;
/**
 * Typed text only fills a code from a city this big, unless it also names
 * the country or region ("Sintra, Portugal"). Smaller towns share names
 * across countries (Nazaré, Portugal is too small for the data, so
 * "Nazaré" would find Nazaré, Brazil), so their airports are only offered.
 * A town picked from the suggestions has coordinates and fills exactly.
 */
export const TYPED_CITY_MIN_POPULATION = 100_000;
/** Most options a code picker shows. */
export const MAX_OPTIONS = 8;

/** Words that say "the airport" without saying which one. */
const AIRPORT_WORDS = new Set([
  "airport",
  "airports",
  "international",
  "intl",
  "flughafen",
  "aeropuerto",
  "aeroporto",
  "aeroport",
]);

/** Normalised hand-kept name → airport code (`airport-names.ts`). */
const NAMED_AIRPORT = new Map<string, string>(
  Object.entries(AIRPORT_NAMES).flatMap(([code, names]) =>
    names.map((name) => [normalise(name), code] as [string, string]),
  ),
);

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
      .replace(
        /\s+(International|Intl\.?|Regional|Domestic)?\s*(Airport|Airfield|Aerodrome|Air Base)$/i,
        "",
      )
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
function withCityCodes(
  airports: Airport[],
  distances?: number[],
): AirportOption[] {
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
  // One large airport among small ones (Sintra: LIS over Cascais).
  const large = near.filter((n) => n.airport.size === 1);
  if (large.length === 1) {
    return { pick: airportOption(large[0].airport, large[0].km), options };
  }
  return { options };
}

/**
 * "Lisbon Portugal": the text split before a country named in its last one
 * to three words, or undefined when it doesn't end in a country.
 */
function splitTrailingCountry(
  text: string,
): { text: string; country: string } | undefined {
  const words = text.trim().split(/\s+/);
  for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
    const country = countryCode(words.slice(-n).join(" "));
    if (country) return { text: words.slice(0, -n).join(" "), country };
  }
  return undefined;
}

/**
 * The airport or city code for what the user typed (and picked, when
 * `place` is set). Rules, in order:
 * 1. a known code typed as the place ("LIS", "Lisbon (LIS)");
 * 2. a picked place: the nearest airports (`resolveNear`);
 * 3. free text: a city code's name, then airports by municipality or name,
 *    then the best exactly-named city's nearest airports;
 * 4. three letters not in capitals ("lis") that named no place: a code.
 *    So "Aba" is the city in Nigeria, not Abakan's ABA.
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
  const typed = codeResolution(airportCode(text, ""), airports);
  if (typed) return typed;

  // 2. A picked place with coordinates.
  if (place) return resolveNear(place, airports);

  // 3. Free text, then 4. a bare code not in capitals.
  const found = resolvePlaceText(text, airports, cities);
  if (found.pick || !/^[A-Za-z]{3}$/.test(text)) return found;
  return codeResolution(text.toUpperCase(), airports) ?? found;
}

/** The resolution for a known airport or city code, if it is one. */
function codeResolution(
  code: string | undefined,
  airports: AirportIndex,
): AirportResolution | undefined {
  if (!code) return undefined;
  if (CITY_CODES[code]) return cityCodeResolution(code, airports);
  const airport = airports.byCode.get(code);
  if (!airport) return undefined;
  const option = airportOption(airport);
  return { pick: option, options: [option] };
}

/** Free text typed as a place (rule 3 of `resolveAirport`). */
function resolvePlaceText(
  text: string,
  airports: AirportIndex,
  cities: CityIndex | undefined,
): AirportResolution {
  const { query, country, region } = parsePlaceInput(text);
  if (!query) return NONE;
  const found = resolveFreeText(query, country, airports, cities, region);
  if (found.pick || found.options.length || country || text.includes(",")) {
    return found;
  }
  // "Lisbon Portugal", without a comma: only when the whole text found
  // nothing, so "New Jersey" isn't read as "New" in Jersey.
  const split = splitTrailingCountry(text);
  if (!split) return found;
  const head = normalise(split.text);
  return head ? resolveFreeText(head, split.country, airports, cities) : found;
}

/** The airports of a city code, as options with the city code first. */
function cityCodeResolution(
  code: string,
  airports: AirportIndex,
): AirportResolution {
  const members = CITY_CODES[code].airports
    .map((iata) => airports.byCode.get(iata))
    .filter((a): a is Airport => Boolean(a));
  return { pick: cityOption(code), options: withCityCodes(members) };
}

/**
 * Free text, already normalised, in order: a city code's name; a
 * hand-kept name; an airport named outright ("Fiumicino airport"); the
 * clearly biggest city of that name, by its nearest airports; airports by
 * municipality or name; a prefix, which only suggests.
 */
function resolveFreeText(
  query: string,
  country: string | undefined,
  airports: AirportIndex,
  cities: CityIndex | undefined,
  /** A ", Maine"-style hint that isn't a country. */
  region?: string,
): AirportResolution {
  for (const [code, city] of Object.entries(CITY_CODES)) {
    if (country && city.cc !== country) continue;
    if (city.names.some((name) => normalise(name) === query)) {
      return cityCodeResolution(code, airports);
    }
  }

  const namedCode = NAMED_AIRPORT.get(query);
  const namedAirport = namedCode ? airports.byCode.get(namedCode) : undefined;
  if (namedAirport && (!country || namedAirport.cc === country)) {
    const option = airportOption(namedAirport);
    return { pick: option, options: [option] };
  }

  const words = query.split(" ");
  const saysAirport = words.some((w) => AIRPORT_WORDS.has(w));
  const bare = words.filter((w) => !AIRPORT_WORDS.has(w)).join(" ");
  if (!bare) return NONE;

  // Airports: an exact municipality, else an exact run of words in the
  // name ("Heathrow"), is confident; a prefix only suggests.
  const inTown: Airport[] = [];
  const named: Airport[] = [];
  const partial: Airport[] = [];
  airports.airports.forEach((airport, i) => {
    if (country && airport.cc !== country) return;
    const muni = airports.municipality[i];
    const name = airports.name[i];
    if (muni === bare) inTown.push(airport);
    else if (` ${name} `.includes(` ${bare} `)) named.push(airport);
    else if (
      bare.length >= 3 &&
      (muni.startsWith(bare) ||
        name.startsWith(bare) ||
        muni.includes(` ${bare}`) ||
        name.includes(` ${bare}`))
    ) {
      partial.push(airport);
    }
  });
  const bySize = (a: Airport, b: Airport) =>
    a.size - b.size || a.iata.localeCompare(b.iata);
  const fromList = (list: Airport[]): AirportResolution => {
    list.sort(bySize);
    const options = withCityCodes(list).slice(0, MAX_OPTIONS);
    if (list.length === 1) return { pick: options[0], options };
    const shared = sharedCityCode(list);
    if (shared) return { pick: cityOption(shared), options };
    return { options };
  };

  // "Fiumicino airport" means the airport, not the town around it.
  if (saysAirport && named.length) return fromList(named);

  // The clearly biggest city of that name, by its nearest airports, so
  // "Wien" is Vienna and "Naples" is Naples, Italy.
  if (cities && !saysAirport) {
    const exact = searchCities(
      cities,
      { query: bare, country, region },
      { limit: 2, typos: false },
    ).filter((m) => m.tier === 1);
    const [best, next] = exact;
    if (
      best &&
      (!next ||
        next.city.population < best.city.population * DOMINANT_CITY_RATIO)
    ) {
      const near = resolveNear(best.city, airports);
      const sure =
        best.city.population >= TYPED_CITY_MIN_POPULATION ||
        Boolean(country || region);
      if (!sure) {
        // Not sure enough to fill: offer, after any airport in a town of
        // exactly that name.
        if (!inTown.length && !named.length && near.options.length) {
          return { options: near.options };
        }
      } else if (near.pick || near.options.length) {
        return near;
      }
    }
  }

  if (inTown.length) return fromList(inTown);
  if (named.length) return fromList(named);
  if (partial.length) {
    partial.sort(bySize);
    return { options: withCityCodes(partial).slice(0, MAX_OPTIONS) };
  }
  return typoSuggestions(bare, country, airports, cities);
}

/**
 * One typo away ("Lisbn"): the airports of the closest town or city, as
 * suggestions only. Never filled in. Only for 5 or more letters.
 */
function typoSuggestions(
  query: string,
  country: string | undefined,
  airports: AirportIndex,
  cities: CityIndex | undefined,
): AirportResolution {
  if (query.length < 5) return NONE;
  const inTown = airports.airports.filter(
    (airport, i) =>
      (!country || airport.cc === country) &&
      withinOneEdit(airports.municipality[i], query),
  );
  if (inTown.length) {
    inTown.sort((a, b) => a.size - b.size || a.iata.localeCompare(b.iata));
    return { options: withCityCodes(inTown).slice(0, MAX_OPTIONS) };
  }
  if (cities) {
    const [best] = searchCities(cities, { query, country }, { limit: 1 });
    if (best?.tier === 4) {
      return { options: resolveNear(best.city, airports).options };
    }
  }
  return NONE;
}

/**
 * Airports and city codes for what's typed in a code box: codes starting
 * with it first, then cities and airport names.
 */
export function searchAirports(
  index: AirportIndex,
  input: string,
  limit = MAX_OPTIONS,
): AirportOption[] {
  const key = normalise(input);
  if (!key) return [];
  const options: AirportOption[] = [];
  const seen = new Set<string>();
  const add = (option: AirportOption) => {
    if (seen.has(option.code) || options.length >= limit) return;
    seen.add(option.code);
    options.push(option);
  };
  const cityCodes = Object.keys(CITY_CODES);

  if (/^[a-z]{1,3}$/.test(key)) {
    const code = key.toUpperCase();
    if (CITY_CODES[code]) add(cityOption(code));
    const exact = index.byCode.get(code);
    if (exact) add(airportOption(exact));
    for (const c of cityCodes) if (c.startsWith(code)) add(cityOption(c));
    for (const a of index.airports) {
      if (options.length >= limit) break;
      if (a.iata.startsWith(code)) add(airportOption(a));
    }
  }
  if (key.length >= 2) {
    for (const c of cityCodes) {
      if (CITY_CODES[c].names.some((n) => normalise(n).startsWith(key))) {
        add(cityOption(c));
      }
    }
    // Large airports first, so "lon" lists Heathrow before small fields.
    const bySize = index.airports
      .map((airport, i) => ({ airport, i }))
      .sort((a, b) => a.airport.size - b.airport.size);
    for (const { airport, i } of bySize) {
      if (options.length >= limit) break;
      if (
        index.municipality[i].startsWith(key) ||
        index.name[i].split(" ").some((w) => w.startsWith(key))
      ) {
        add(airportOption(airport));
      }
    }
  }
  return options;
}

/** The city code or airport for a code, to label a code the user typed. */
export function optionForCode(
  index: AirportIndex,
  code: string,
): AirportOption | undefined {
  const upper = code.trim().toUpperCase();
  if (CITY_CODES[upper]) return cityOption(upper);
  const airport = index.byCode.get(upper);
  return airport ? airportOption(airport) : undefined;
}
