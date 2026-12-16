/**
 * Finds airport codes for place names typed into the flight search, from
 * the bundled OurAirports list and the hand-kept city codes. Pure: no
 * React, no network.
 */
import { METROS, type Metro } from "./metros";
import { PLACE_NAMES } from "./places";
import { editDistance, normalise, typoAllowance } from "./normalise";

/** One row of airports.json: code, name, city, ISO country, large, lat, lng, aliases. */
export type AirportTuple = [
  string,
  string,
  string,
  string,
  number,
  number,
  number,
  string[]?,
];

export type AirportData = { airports: AirportTuple[] };

export type Airport = {
  code: string;
  name: string;
  city: string;
  country: string;
  large: boolean;
  lat: number;
  lng: number;
  aliases: string[];
  /** Position in the data: bigger and busier airports come first. */
  rank: number;
};

/** Something the user can pick: a city's airports or one airport. */
export type AirportOption =
  | {
      kind: "metro";
      code: string;
      city: string;
      country: string;
      /** Member airport codes. */
      airports: string[];
    }
  | {
      kind: "airport";
      code: string;
      /** The airport's name without "Airport", e.g. "London Heathrow". */
      name: string;
      city: string;
      country: string;
    };

export type MatchResult = {
  /** A confident match, safe to fill in without asking. */
  pick?: AirportOption;
  /** Suggestions to choose from, best first. */
  options: AirportOption[];
};

export type AirportIndex = {
  airports: Airport[];
  byCode: Map<string, Airport>;
  metroByCode: Map<string, Metro>;
  /** Normalised metro city names and aliases. */
  metroByKey: Map<string, Metro[]>;
  /** Normalised city names and aliases. */
  byKey: Map<string, Airport[]>;
  /** Hand-kept names that mean one airport (places.ts). */
  preferred: Map<string, Airport>;
  /** Every key in byKey and metroByKey, for typo matching. */
  keys: string[];
  /** Normalised name words per airport code. */
  nameWords: Map<string, string[]>;
  /** Normalised country name or code → ISO code, per locale list. */
  countries: Map<string, Map<string, string>>;
  countryCodes: string[];
};

const MAX_OPTIONS = 8;

/** Words that say nothing about which airport is meant. */
const GENERIC_WORDS = new Set([
  "airport",
  "airports",
  "international",
  "intl",
  "regional",
  "the",
  "of",
  "flughafen",
  "aeropuerto",
  "aeroporto",
  "aeroport",
]);

/** Country names people commonly use that aren't the official ones. */
const COUNTRY_NICKNAMES: Record<string, string> = {
  uk: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  britain: "GB",
  "great britain": "GB",
  grossbritannien: "GB",
  usa: "US",
  us: "US",
  america: "US",
  "united states of america": "US",
  holland: "NL",
  uae: "AE",
};

/** "London Heathrow Airport" → "London Heathrow". */
export function shortAirportName(name: string): string {
  const short = name.replace(/\s+(International\s+)?Airport$/i, "").trim();
  return short || name;
}

function airportOption(airport: Airport): AirportOption {
  return {
    kind: "airport",
    code: airport.code,
    name: shortAirportName(airport.name),
    city: airport.city,
    country: airport.country,
  };
}

function metroOption(metro: Metro): AirportOption {
  return {
    kind: "metro",
    code: metro.code,
    city: metro.city,
    country: metro.country,
    airports: metro.airports,
  };
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) {
    if (!list.includes(value)) list.push(value);
  } else {
    map.set(key, [value]);
  }
}

/** Build the lookup tables once, after the data has loaded. */
export function buildIndex(data: AirportData): AirportIndex {
  const airports: Airport[] = data.airports.map(
    ([code, name, city, country, large, lat, lng, aliases], rank) => ({
      code,
      name,
      city,
      country,
      large: large === 1,
      lat,
      lng,
      aliases: aliases ?? [],
      rank,
    }),
  );
  const byCode = new Map(airports.map((a) => [a.code, a]));
  const byKey = new Map<string, Airport[]>();
  const nameWords = new Map<string, string[]>();
  for (const airport of airports) {
    for (const text of [airport.city, ...airport.aliases]) {
      const key = normalise(text);
      if (key) push(byKey, key, airport);
    }
    nameWords.set(airport.code, normalise(airport.name).split(" "));
  }
  const preferred = new Map<string, Airport>();
  for (const [code, names] of Object.entries(PLACE_NAMES)) {
    const airport = byCode.get(code);
    if (!airport) continue;
    for (const name of names) {
      const key = normalise(name);
      push(byKey, key, airport);
      preferred.set(key, airport);
    }
  }
  const metroByCode = new Map(METROS.map((m) => [m.code, m]));
  const metroByKey = new Map<string, Metro[]>();
  for (const metro of METROS) {
    for (const text of [metro.city, ...(metro.aliases ?? [])]) {
      const key = normalise(text);
      if (key) push(metroByKey, key, metro);
    }
  }
  const keys = [...new Set([...byKey.keys(), ...metroByKey.keys()])];
  const countryCodes = [...new Set(airports.map((a) => a.country))];
  return {
    airports,
    byCode,
    metroByCode,
    metroByKey,
    byKey,
    preferred,
    keys,
    nameWords,
    countries: new Map(),
    countryCodes,
  };
}

/** Normalised country names in English, German and `locale`, to ISO codes. */
function countryNames(index: AirportIndex, locale: string) {
  const cached = index.countries.get(locale);
  if (cached) return cached;
  const names = new Map<string, string>();
  for (const [nickname, code] of Object.entries(COUNTRY_NICKNAMES)) {
    names.set(normalise(nickname), code);
  }
  for (const lang of new Set(["en", "de", locale])) {
    let display: Intl.DisplayNames;
    try {
      display = new Intl.DisplayNames([lang], { type: "region" });
    } catch {
      continue;
    }
    for (const code of index.countryCodes) {
      let name: string | undefined;
      try {
        name = display.of(code);
      } catch {
        name = undefined;
      }
      if (name && name !== code) names.set(normalise(name), code);
    }
  }
  index.countries.set(locale, names);
  return names;
}

/**
 * Split "Lisbon, Portugal" into the place and its country. An unknown
 * suffix ("Portland, Oregon") is dropped without a country filter.
 */
export function splitCountry(
  index: AirportIndex,
  text: string,
  locale = "en",
): { place: string; country?: string } {
  const names = countryNames(index, locale);
  const parts = text.split(",");
  if (parts.length < 2) {
    // "Lisbon Portugal": a country name in the last one to three words.
    const words = text.trim().split(/\s+/);
    for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
      const country = names.get(normalise(words.slice(-n).join(" ")));
      if (country) {
        return { place: words.slice(0, -n).join(" "), country };
      }
    }
    return { place: text.trim() };
  }
  const place = parts[0].trim();
  const suffix = normalise(parts[parts.length - 1]);
  if (!suffix) return { place };
  const byName = names.get(suffix);
  if (byName) return { place, country: byName };
  const upper = suffix.toUpperCase();
  if (suffix.length === 2 && index.countryCodes.includes(upper)) {
    return { place, country: upper };
  }
  return { place };
}

const inCountry = (country: string | undefined) => (x: { country: string }) =>
  !country || x.country === country;

/** The metro and its airports, metro first. */
function metroOptions(index: AirportIndex, metro: Metro): AirportOption[] {
  return [
    metroOption(metro),
    ...metro.airports
      .map((code) => index.byCode.get(code))
      .filter((a): a is Airport => Boolean(a))
      .map(airportOption),
  ];
}

const byRank = (a: Airport, b: Airport) =>
  Number(b.large) - Number(a.large) || a.rank - b.rank;

/**
 * Find the airport code for a place name. Returns a pick when one answer
 * is clearly meant, and options to choose from either way.
 */
export function matchPlace(
  index: AirportIndex,
  text: string,
  locale = "en",
): MatchResult {
  const { place, country } = splitCountry(index, text, locale);
  const key = normalise(place);
  if (!key) return { options: [] };

  // 1. A city with several airports and a city code: all of them.
  const metros = index.metroByKey.get(key)?.filter(inCountry(country)) ?? [];
  if (metros.length === 1) {
    const options = metroOptions(index, metros[0]);
    return { pick: options[0], options };
  }

  // 2. A code typed as the place.
  if (/^[a-z]{3}$/.test(key)) {
    const code = key.toUpperCase();
    const metro = index.metroByCode.get(code);
    if (metro) {
      const options = metroOptions(index, metro);
      return { pick: options[0], options };
    }
    const airport = index.byCode.get(code);
    if (airport && inCountry(country)(airport)) {
      const option = airportOption(airport);
      return { pick: option, options: [option] };
    }
  }

  // 3. The city an airport serves; a hand-kept name decides ties.
  const inCity = (index.byKey.get(key) ?? []).filter(inCountry(country));
  if (inCity.length > 0) {
    const preferred = index.preferred.get(key);
    const sorted = [...inCity].sort(byRank);
    if (preferred && inCity.includes(preferred)) {
      const options = [
        preferred,
        ...sorted.filter((a) => a !== preferred),
      ]
        .slice(0, MAX_OPTIONS)
        .map(airportOption);
      return { pick: options[0], options };
    }
    const options = sorted.slice(0, MAX_OPTIONS).map(airportOption);
    const large = sorted.filter((a) => a.large);
    // One airport, or one big one among small ones elsewhere.
    if (sorted.length === 1 || large.length === 1) {
      const pick = airportOption(large[0] ?? sorted[0]);
      return { pick, options };
    }
    return { options };
  }

  // 4. Words of an airport's name. Names hold people and towns too
  // ("Cesária Évora"), so only "… Airport" with one large match is picked;
  // well-known names like Heathrow are in places.ts instead.
  const allWords = key.split(" ");
  const saysAirport = allWords.some((w) => GENERIC_WORDS.has(w));
  const words = allWords.filter((w) => !GENERIC_WORDS.has(w));
  if (words.length > 0) {
    const named = index.airports.filter(
      (airport) =>
        inCountry(country)(airport) &&
        words.every((w) => index.nameWords.get(airport.code)!.includes(w)),
    );
    if (named.length === 1 && named[0].large && saysAirport) {
      const option = airportOption(named[0]);
      return { pick: option, options: [option] };
    }
    if (named.length > 0) {
      return {
        options: named.sort(byRank).slice(0, MAX_OPTIONS).map(airportOption),
      };
    }
  }

  // 5. Close spellings: suggestions only, never filled in.
  return { options: fuzzyOptions(index, key, country) };
}

/** Options for keys that start with, or are a typo or two from, `key`. */
function fuzzyOptions(
  index: AirportIndex,
  key: string,
  country?: string,
): AirportOption[] {
  const allowance = typoAllowance(key.length);
  const scored: { key: string; score: number }[] = [];
  for (const candidate of index.keys) {
    if (key.length >= 3 && candidate.startsWith(key)) {
      scored.push({ key: candidate, score: 0.5 });
      continue;
    }
    if (allowance === 0) continue;
    const distance = editDistance(key, candidate, allowance);
    if (distance <= allowance) scored.push({ key: candidate, score: distance });
  }
  scored.sort((a, b) => a.score - b.score || a.key.length - b.key.length);

  const options: AirportOption[] = [];
  const seen = new Set<string>();
  const add = (option: AirportOption) => {
    if (seen.has(option.code) || options.length >= MAX_OPTIONS) return;
    seen.add(option.code);
    options.push(option);
  };
  for (const { key: hit } of scored) {
    for (const metro of index.metroByKey.get(hit) ?? []) {
      if (inCountry(country)(metro)) add(metroOption(metro));
    }
    const airports = (index.byKey.get(hit) ?? [])
      .filter(inCountry(country))
      .sort(byRank);
    for (const airport of airports) add(airportOption(airport));
    if (options.length >= MAX_OPTIONS) break;
  }
  return options;
}

/**
 * Airports and city codes for what's typed in a code box: codes starting
 * with it first, then cities and airport names.
 */
export function searchAirports(
  index: AirportIndex,
  query: string,
  limit = MAX_OPTIONS,
): AirportOption[] {
  const key = normalise(query);
  if (!key) return [];
  const options: AirportOption[] = [];
  const seen = new Set<string>();
  const add = (option: AirportOption) => {
    if (seen.has(option.code) || options.length >= limit) return;
    seen.add(option.code);
    options.push(option);
  };

  if (/^[a-z]{1,3}$/.test(key)) {
    const code = key.toUpperCase();
    const metro = index.metroByCode.get(code);
    if (metro) add(metroOption(metro));
    const exact = index.byCode.get(code);
    if (exact) add(airportOption(exact));
    for (const m of METROS) if (m.code.startsWith(code)) add(metroOption(m));
    for (const a of index.airports) {
      if (a.code.startsWith(code)) add(airportOption(a));
      if (options.length >= limit) break;
    }
  }
  if (key.length >= 2) {
    for (const metro of METROS) {
      if (normalise(metro.city).startsWith(key)) add(metroOption(metro));
    }
    for (const a of index.airports) {
      if (options.length >= limit) break;
      if (
        normalise(a.city).startsWith(key) ||
        index.nameWords.get(a.code)!.some((w) => w.startsWith(key))
      ) {
        add(airportOption(a));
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
  const metro = index.metroByCode.get(upper);
  if (metro) return metroOption(metro);
  const airport = index.byCode.get(upper);
  return airport ? airportOption(airport) : undefined;
}
