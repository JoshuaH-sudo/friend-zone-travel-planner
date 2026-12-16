/**
 * Cuts a small, real subset out of `public/data/places/` for tests: the
 * unit tests in `lib/places/` and the Cypress fixtures. Run after
 * `scripts/build-places.ts`:
 *
 *   bun scripts/build-place-fixtures.ts
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  Admin1File,
  AirportsFile,
  CitiesFile,
  CityRow,
} from "../lib/places/types";

const ROOT = join(import.meta.dir, "..");
const DATA = join(ROOT, "public", "data", "places");

const AIRPORTS = [
  // Lisbon, Porto, Faro and friends
  "LIS", "OPO", "FAO", "POA", "PXO",
  // London (and London, Ontario)
  "LHR", "LGW", "STN", "LTN", "LCY", "SEN", "YXU",
  // New York, Paris, Frankfurt, Munich, Milan, Rome, Berlin
  "JFK", "LGA", "EWR", "CDG", "ORY", "BVA", "FRA", "HHN", "MUC",
  "MXP", "LIN", "BGY", "FCO", "CIA", "BER",
  // São Paulo, Portland ×2, Toronto, Tokyo
  "GRU", "CGH", "VCP", "PDX", "PWM", "YYZ", "YTZ", "HND", "NRT",
];

const CITIES = [
  "Lisbon", "Sintra", "Porto", "Faro", "Porto Alegre", "London", "Paris",
  "Paraná", "Parma", "Paramaribo", "New York City", "Newark",
  "Frankfurt am Main", "Munich", "Milan", "Rome", "Berlin", "São Paulo",
  "Portland", "Toronto", "Tokyo", "Lisburn",
];

const airports = (await Bun.file(join(DATA, "airports.v1.json")).json()) as AirportsFile;
const core = (await Bun.file(join(DATA, "cities-core.v1.json")).json()) as CitiesFile;
const rest = (await Bun.file(join(DATA, "cities-rest.v1.json")).json()) as CitiesFile;
const admin1 = (await Bun.file(join(DATA, "admin1.v1.json")).json()) as Admin1File;

const pick = (rows: CityRow[]) => rows.filter((r) => CITIES.includes(r[0]));
const airportRows = airports.rows.filter((r) => AIRPORTS.includes(r[0]));
const coreRows = pick(core.rows);
const restRows = pick(rest.rows);
const used = new Set([...coreRows, ...restRows].map((r) => `${r[2]}.${r[3]}`));
const admin1Rows = Object.fromEntries(
  Object.entries(admin1).filter(([code]) => used.has(code)),
);

for (const code of AIRPORTS) {
  if (!airportRows.some((r) => r[0] === code)) console.warn(`missing airport ${code}`);
}
for (const name of CITIES) {
  if (![...coreRows, ...restRows].some((r) => r[0] === name)) {
    console.warn(`missing city ${name}`);
  }
}

const files = {
  "airports.v1.json": { ...airports, rows: airportRows },
  "cities-core.v1.json": { ...core, rows: coreRows },
  "cities-rest.v1.json": { ...rest, rows: restRows },
  "admin1.v1.json": admin1Rows,
};

for (const dir of [
  join(ROOT, "lib", "places", "fixtures"),
  join(ROOT, "cypress", "fixtures", "places"),
]) {
  mkdirSync(dir, { recursive: true });
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(join(dir, name), `${JSON.stringify(data, null, 1)}\n`);
  }
}
console.log(
  `${airportRows.length} airports, ${coreRows.length + restRows.length} cities`,
);
