/**
 * IATA metropolitan ("city") codes for cities with several airports, kept
 * by hand. Flight providers accept these in place of an airport code and
 * search every member airport. Codes that are also an airport's own code
 * (IST, BKK, SHA, OSL, HOU…) are left out: they can't tell "all airports"
 * from "this airport".
 *
 * `names` are matched against what the user types (English, German and
 * common local spellings). `airports` are checked against the airport data
 * by `scripts/build-places.ts`.
 */
export type CityCode = {
  /** English name, shown as "<name> – all airports (<code>)". */
  name: string;
  /** Every name that means this city, including `name`. */
  names: string[];
  /** ISO 3166-1 alpha-2 country code. */
  cc: string;
  /** Member airports, busiest first. */
  airports: string[];
};

export const CITY_CODES: Record<string, CityCode> = {
  LON: {
    name: "London",
    names: ["London", "Londres"],
    cc: "GB",
    airports: ["LHR", "LGW", "STN", "LTN", "LCY", "SEN"],
  },
  NYC: {
    name: "New York",
    names: ["New York", "New York City", "NYC"],
    cc: "US",
    airports: ["JFK", "EWR", "LGA"],
  },
  PAR: {
    name: "Paris",
    names: ["Paris"],
    cc: "FR",
    airports: ["CDG", "ORY", "BVA"],
  },
  TYO: {
    name: "Tokyo",
    names: ["Tokyo", "Tokio"],
    cc: "JP",
    airports: ["HND", "NRT"],
  },
  MIL: {
    name: "Milan",
    names: ["Milan", "Mailand", "Milano"],
    cc: "IT",
    airports: ["MXP", "LIN", "BGY"],
  },
  ROM: {
    name: "Rome",
    names: ["Rome", "Rom", "Roma"],
    cc: "IT",
    airports: ["FCO", "CIA"],
  },
  WAS: {
    name: "Washington",
    names: ["Washington", "Washington, D.C.", "Washington DC"],
    cc: "US",
    airports: ["IAD", "DCA", "BWI"],
  },
  CHI: {
    name: "Chicago",
    names: ["Chicago"],
    cc: "US",
    airports: ["ORD", "MDW"],
  },
  STO: {
    name: "Stockholm",
    names: ["Stockholm"],
    cc: "SE",
    airports: ["ARN", "BMA", "NYO"],
  },
  OSA: {
    name: "Osaka",
    names: ["Osaka"],
    cc: "JP",
    airports: ["KIX", "ITM", "UKB"],
  },
  SEL: {
    name: "Seoul",
    names: ["Seoul", "Söul"],
    cc: "KR",
    airports: ["ICN", "GMP"],
  },
  BJS: {
    name: "Beijing",
    names: ["Beijing", "Peking"],
    cc: "CN",
    airports: ["PEK", "PKX"],
  },
  SAO: {
    name: "São Paulo",
    names: ["São Paulo", "Sao Paulo"],
    cc: "BR",
    airports: ["GRU", "CGH", "VCP"],
  },
  BUE: {
    name: "Buenos Aires",
    names: ["Buenos Aires"],
    cc: "AR",
    airports: ["EZE", "AEP"],
  },
  MOW: {
    name: "Moscow",
    names: ["Moscow", "Moskau", "Moskva"],
    cc: "RU",
    airports: ["SVO", "DME", "VKO"],
  },
  YTO: {
    name: "Toronto",
    names: ["Toronto"],
    cc: "CA",
    airports: ["YYZ", "YTZ"],
  },
  RIO: {
    name: "Rio de Janeiro",
    names: ["Rio de Janeiro", "Rio"],
    cc: "BR",
    airports: ["GIG", "SDU"],
  },
  JKT: {
    name: "Jakarta",
    names: ["Jakarta", "Djakarta"],
    cc: "ID",
    airports: ["CGK", "HLP"],
  },
  REK: {
    name: "Reykjavík",
    names: ["Reykjavík", "Reykjavik"],
    cc: "IS",
    airports: ["KEF", "RKV"],
  },
  SPK: {
    name: "Sapporo",
    names: ["Sapporo"],
    cc: "JP",
    airports: ["CTS", "OKD"],
  },
};

/** The city code an airport belongs to, if any. */
export const CITY_CODE_OF_AIRPORT: Record<string, string> = Object.fromEntries(
  Object.entries(CITY_CODES).flatMap(([code, city]) =>
    city.airports.map((iata) => [iata, code]),
  ),
);
