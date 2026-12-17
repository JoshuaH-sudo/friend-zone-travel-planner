/**
 * Place data as stored in `public/data/places/*.v1.json` (rows of arrays,
 * see the design of `add-airport-and-destination-autocomplete`) and as
 * used at runtime once decoded.
 */

/** 1 = large airport, 2 = medium airport. */
export type AirportSize = 1 | 2;

/** `[iata, name, municipality, isoCountry, size, lat, lng]` */
export type AirportRow = [
  string,
  string,
  string,
  string,
  AirportSize,
  number,
  number,
];

/**
 * `[name, asciiName | 0, cc, admin1, population, lat, lng, alt?, de?]`
 * where `0` means the ASCII name equals the name, `population` is rounded
 * to two significant figures, `alt` lists other English and German names,
 * and `de` is the name to show in German when it differs ("Lissabon").
 */
export type CityRow =
  | [string, string | 0, string, string, number, number, number]
  | [string, string | 0, string, string, number, number, number, string[]]
  | [
      string,
      string | 0,
      string,
      string,
      number,
      number,
      number,
      string[],
      string,
    ];

export type AirportsFile = {
  source: { name: string; url: string; commit?: string; date: string };
  rows: AirportRow[];
};

export type CitiesFile = {
  source: { name: string; url: string; date: string };
  rows: CityRow[];
};

/** `"PT.14"` → `"Lisbon"` */
export type Admin1File = Record<string, string>;

export type Airport = {
  iata: string;
  name: string;
  municipality: string;
  cc: string;
  size: AirportSize;
  lat: number;
  lng: number;
};

export type City = {
  name: string;
  /** The German name, when it differs from `name`. */
  de?: string;
  /** Every name the city is matched on: name, ASCII name, alternates. */
  names: string[];
  cc: string;
  admin1: string;
  population: number;
  lat: number;
  lng: number;
};

/** A place the user picked, with enough to find airports near it. */
export type PlaceRef = {
  /** The text the field shows, e.g. "Lisbon, Portugal". */
  label: string;
  /** The bare name, e.g. "Lisbon". */
  name: string;
  /** ISO 3166-1 alpha-2 country code, e.g. "PT". */
  cc: string;
  lat: number;
  lng: number;
};

export function decodeAirport(row: AirportRow): Airport {
  const [iata, name, municipality, cc, size, lat, lng] = row;
  return { iata, name, municipality, cc, size, lat, lng };
}

export function decodeCity(row: CityRow): City {
  const [name, ascii, cc, admin1, population, lat, lng] = row;
  const alt = row.length > 7 ? (row[7] as string[]) : [];
  const de = row.length > 8 ? (row[8] as string) : undefined;
  const names = [name];
  if (ascii) names.push(ascii);
  if (de) names.push(de);
  names.push(...alt);
  return { name, de, names, cc, admin1, population, lat, lng };
}
