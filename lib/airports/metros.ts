/**
 * IATA city (metropolitan area) codes, which OurAirports doesn't have.
 * Flight sites search every airport of the city with them, e.g. LON for
 * Heathrow, Gatwick, Stansted, Luton, London City and Southend.
 *
 * Hand-kept: `bun run build:airports` prints codes found in the data's
 * keywords that differ from this list. Codes that are also an airport's
 * own code (BKK, OSL, SHA…) are left out: the airport covers them.
 */
export type Metro = {
  /** The IATA city code. */
  code: string;
  /** The English city name. */
  city: string;
  /** ISO 3166-1 alpha-2. */
  country: string;
  /** Other names people type, including German ones. */
  aliases?: string[];
  /** Member airport codes, busiest first. */
  airports: string[];
};

export const METROS: Metro[] = [
  {
    code: "LON",
    city: "London",
    country: "GB",
    aliases: ["Londres", "Londra"],
    airports: ["LHR", "LGW", "STN", "LTN", "LCY", "SEN"],
  },
  {
    code: "NYC",
    city: "New York",
    country: "US",
    aliases: ["New York City", "NYC", "Manhattan"],
    airports: ["JFK", "EWR", "LGA"],
  },
  {
    code: "PAR",
    city: "Paris",
    country: "FR",
    airports: ["CDG", "ORY", "BVA"],
  },
  {
    code: "MIL",
    city: "Milan",
    country: "IT",
    aliases: ["Milano", "Mailand"],
    airports: ["MXP", "LIN", "BGY"],
  },
  {
    code: "ROM",
    city: "Rome",
    country: "IT",
    aliases: ["Roma", "Rom"],
    airports: ["FCO", "CIA"],
  },
  {
    code: "TYO",
    city: "Tokyo",
    country: "JP",
    aliases: ["Tokio"],
    airports: ["HND", "NRT"],
  },
  {
    code: "WAS",
    city: "Washington",
    country: "US",
    aliases: ["Washington DC", "Washington D.C."],
    airports: ["IAD", "DCA", "BWI"],
  },
  {
    code: "CHI",
    city: "Chicago",
    country: "US",
    airports: ["ORD", "MDW"],
  },
  {
    code: "STO",
    city: "Stockholm",
    country: "SE",
    airports: ["ARN", "BMA", "NYO", "VST"],
  },
  {
    code: "OSA",
    city: "Osaka",
    country: "JP",
    airports: ["KIX", "ITM", "UKB"],
  },
  {
    code: "SEL",
    city: "Seoul",
    country: "KR",
    aliases: ["Seoel"],
    airports: ["ICN", "GMP"],
  },
  {
    code: "BJS",
    city: "Beijing",
    country: "CN",
    aliases: ["Peking"],
    airports: ["PEK", "PKX"],
  },
  {
    code: "SAO",
    city: "São Paulo",
    country: "BR",
    airports: ["GRU", "CGH", "VCP"],
  },
  {
    code: "BUE",
    city: "Buenos Aires",
    country: "AR",
    airports: ["EZE", "AEP"],
  },
  {
    code: "MOW",
    city: "Moscow",
    country: "RU",
    aliases: ["Moskau", "Moskva"],
    airports: ["SVO", "DME", "VKO", "ZIA"],
  },
  {
    code: "YTO",
    city: "Toronto",
    country: "CA",
    airports: ["YYZ", "YTZ", "YHM"],
  },
  {
    code: "YMQ",
    city: "Montreal",
    country: "CA",
    aliases: ["Montréal"],
    airports: ["YUL", "YMX"],
  },
  {
    code: "REK",
    city: "Reykjavik",
    country: "IS",
    aliases: ["Reykjavík"],
    airports: ["KEF", "RKV"],
  },
  {
    code: "BUH",
    city: "Bucharest",
    country: "RO",
    aliases: ["Bukarest", "București"],
    airports: ["OTP", "BBU"],
  },
  {
    code: "RIO",
    city: "Rio de Janeiro",
    country: "BR",
    aliases: ["Rio"],
    airports: ["GIG", "SDU"],
  },
  {
    code: "JKT",
    city: "Jakarta",
    country: "ID",
    airports: ["CGK", "HLP"],
  },
];
