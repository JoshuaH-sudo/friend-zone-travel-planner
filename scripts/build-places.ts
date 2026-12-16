/**
 * Builds the bundled place data in `public/data/places/` from OurAirports
 * (public domain) and GeoNames (CC BY 4.0). Run by hand, then commit the
 * output:
 *
 *   bun scripts/build-places.ts [--refresh] [--min-population=25000]
 *
 * Downloads are kept in `.cache/places/` (gitignored); `--refresh` fetches
 * them again. Needs `unzip` on the PATH. See the design of the OpenSpec
 * change `add-airport-and-destination-autocomplete` for the formats.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CITY_CODES } from "../lib/places/city-codes";
import type {
  Admin1File,
  AirportRow,
  AirportsFile,
  CitiesFile,
  CityRow,
} from "../lib/places/types";

const ROOT = join(import.meta.dir, "..");
const CACHE = join(ROOT, ".cache", "places");
const OUT = join(ROOT, "public", "data", "places");

const AIRPORTS_URL =
  "https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv";
const AIRPORTS_COMMIT_URL =
  "https://api.github.com/repos/davidmegginson/ourairports-data/commits/main";
const GEONAMES = "https://download.geonames.org/export/dump";

/** Cities at or above this population go in the core file. */
const CORE_POPULATION = 100_000;
/** Most alternate names kept per city, after de-duplication. */
const MAX_ALT_NAMES = 4;
/** Gzipped city total above which a higher cut-off is suggested. */
const CITY_BUDGET_GZ = 550 * 1024;

const args = new Set(process.argv.slice(2));
const refresh = args.has("--refresh");
const minPopulationArg = [...args].find((a) => a.startsWith("--min-population="));
const minPopulation = minPopulationArg
  ? Number(minPopulationArg.split("=")[1])
  : 25_000;

const today = new Date().toISOString().slice(0, 10);

async function download(url: string, file: string): Promise<string> {
  const path = join(CACHE, file);
  if (!refresh && existsSync(path)) return path;
  console.log(`Downloading ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  await Bun.write(path, res);
  return path;
}

/** Lines of one file inside a zip, streamed through `unzip -p`. */
async function* zipLines(zip: string, entry: string): AsyncGenerator<string> {
  const proc = Bun.spawn(["unzip", "-p", zip, entry], { stdout: "pipe" });
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of proc.stdout) {
    rest += decoder.decode(chunk, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    yield* lines;
  }
  if (rest) yield rest;
  const code = await proc.exited;
  if (code !== 0) throw new Error(`unzip ${zip} ${entry} exited with ${code}`);
}

/** RFC 4180 CSV, enough for OurAirports (quoted fields, doubled quotes). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Two decimals: about 1 km, plenty for finding the nearest airport. */
const round = (n: number) => Math.round(n * 100) / 100;

/** Population to 2 significant figures: it only orders results. */
const roughly = (n: number) => {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / step) * step;
};

function sizeOf(json: string) {
  const raw = Buffer.byteLength(json);
  const gz = Bun.gzipSync(Buffer.from(json)).byteLength;
  return { raw, gz };
}

const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;

function write(file: string, data: unknown) {
  const json = JSON.stringify(data);
  writeFileSync(join(OUT, file), json);
  const { raw, gz } = sizeOf(json);
  console.log(`  ${file}: ${kb(raw)} raw, ${kb(gz)} gzipped`);
  return gz;
}

async function airportsCommit(): Promise<string | undefined> {
  try {
    const res = await fetch(AIRPORTS_COMMIT_URL, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (res.ok) return ((await res.json()) as { sha?: string }).sha;
  } catch {
    // Fall through to git.
  }
  try {
    // The API is rate-limited without a token; git needs none.
    const proc = Bun.spawnSync([
      "git",
      "ls-remote",
      "https://github.com/davidmegginson/ourairports-data",
      "refs/heads/main",
    ]);
    const sha = proc.stdout.toString().split("\t")[0].trim();
    return proc.exitCode === 0 && /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
}

async function buildAirports(): Promise<{ file: AirportsFile; codes: Set<string> }> {
  const csvPath = await download(AIRPORTS_URL, "airports.csv");
  const [header, ...rows] = parseCsv(await Bun.file(csvPath).text());
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`airports.csv has no ${name} column`);
    return i;
  };
  const type = col("type");
  const name = col("name");
  const lat = col("latitude_deg");
  const lng = col("longitude_deg");
  const country = col("iso_country");
  const municipality = col("municipality");
  const scheduled = col("scheduled_service");
  const iata = col("iata_code");

  const seen = new Set<string>();
  const out: AirportRow[] = [];
  for (const row of rows) {
    const size =
      row[type] === "large_airport" ? 1 : row[type] === "medium_airport" ? 2 : 0;
    const code = (row[iata] ?? "").trim().toUpperCase();
    if (!size || row[scheduled] !== "yes" || !/^[A-Z]{3}$/.test(code)) continue;
    if (seen.has(code)) continue;
    seen.add(code);
    out.push([
      code,
      row[name].trim(),
      row[municipality].trim(),
      row[country].trim(),
      size,
      round(Number(row[lat])),
      round(Number(row[lng])),
    ]);
  }
  out.sort((a, b) => a[0].localeCompare(b[0]));
  return {
    file: {
      source: {
        name: "OurAirports",
        url: "https://ourairports.com/data/",
        commit: await airportsCommit(),
        date: today,
      },
      rows: out,
    },
    codes: seen,
  };
}

type RawCity = {
  id: number;
  name: string;
  ascii: string;
  cc: string;
  admin1: string;
  population: number;
  lat: number;
  lng: number;
};

async function readCities(): Promise<RawCity[]> {
  const zip = await download(`${GEONAMES}/cities15000.zip`, "cities15000.zip");
  const cities: RawCity[] = [];
  for await (const line of zipLines(zip, "cities15000.txt")) {
    if (!line) continue;
    const f = line.split("\t");
    const population = Number(f[14]);
    if (!(population >= minPopulation)) continue;
    // Feature class P only (populated places); skip historical ones.
    if (f[6] !== "P" || f[7] === "PPLH" || f[7] === "PPLQ") continue;
    cities.push({
      id: Number(f[0]),
      name: f[1],
      ascii: f[2],
      cc: f[8],
      admin1: f[10],
      population,
      lat: round(Number(f[4])),
      lng: round(Number(f[5])),
    });
  }
  return cities;
}

type AltNames = { names: string[]; de?: string };

/**
 * English and German alternate names for the given cities, plus the German
 * name to show (the preferred German name, or the only one).
 */
async function readAltNames(ids: Set<number>): Promise<Map<number, AltNames>> {
  const zip = await download(
    `${GEONAMES}/alternateNamesV2.zip`,
    "alternateNamesV2.zip",
  );
  type Alt = { name: string; lang: string; preferred: boolean };
  const names = new Map<number, Alt[]>();
  for await (const line of zipLines(zip, "alternateNamesV2.txt")) {
    // id, geonameid, isolanguage, name, isPreferred, isShort, isColloquial,
    // isHistoric, from, to
    const tab1 = line.indexOf("\t");
    const tab2 = line.indexOf("\t", tab1 + 1);
    const id = Number(line.slice(tab1 + 1, tab2));
    if (!ids.has(id)) continue;
    const f = line.split("\t");
    if (f[2] !== "en" && f[2] !== "de") continue;
    if (f[5] === "1" || f[6] === "1" || f[7] === "1") continue;
    const name = f[3].trim();
    if (!name || name.length > 60) continue;
    const list = names.get(id) ?? [];
    list.push({ name, lang: f[2], preferred: f[4] === "1" });
    names.set(id, list);
  }
  const out = new Map<number, AltNames>();
  for (const [id, list] of names) {
    const german = list.filter((n) => n.lang === "de");
    const de =
      german.find((n) => n.preferred)?.name ??
      (new Set(german.map((n) => n.name)).size === 1 ? german[0].name : undefined);
    // Preferred names first, so they survive the cap.
    list.sort((a, b) => Number(b.preferred) - Number(a.preferred));
    out.set(id, { names: list.map((n) => n.name), de });
  }
  return out;
}

async function readAdmin1(): Promise<Admin1File> {
  const path = await download(
    `${GEONAMES}/admin1CodesASCII.txt`,
    "admin1CodesASCII.txt",
  );
  const out: Admin1File = {};
  for (const line of (await Bun.file(path).text()).split("\n")) {
    const [code, name] = line.split("\t");
    if (code && name) out[code] = name;
  }
  return out;
}

function cityRow(city: RawCity, alt: AltNames | undefined): CityRow {
  const known = new Set([city.name.toLowerCase(), city.ascii.toLowerCase()]);
  // The German name is stored on its own, so it isn't repeated in `alt`.
  const de = alt?.de && !known.has(alt.de.toLowerCase()) ? alt.de : undefined;
  if (de) known.add(de.toLowerCase());
  const extra: string[] = [];
  for (const name of alt?.names ?? []) {
    const key = name.toLowerCase();
    if (known.has(key)) continue;
    known.add(key);
    extra.push(name);
    if (extra.length >= MAX_ALT_NAMES) break;
  }
  const base: [string, string | 0, string, string, number, number, number] = [
    city.name,
    city.ascii === city.name ? 0 : city.ascii,
    city.cc,
    city.admin1,
    roughly(city.population),
    city.lat,
    city.lng,
  ];
  if (de) return [...base, extra, de];
  return extra.length ? [...base, extra] : base;
}

async function main() {
  mkdirSync(CACHE, { recursive: true });
  mkdirSync(OUT, { recursive: true });

  console.log("Airports");
  const { file: airports, codes } = await buildAirports();
  console.log(`  ${airports.rows.length} airports`);
  write("airports.v1.json", airports);

  let warnings = 0;
  for (const [code, city] of Object.entries(CITY_CODES)) {
    for (const iata of city.airports) {
      if (!codes.has(iata)) {
        warnings++;
        console.warn(`  warning: ${code} member ${iata} is not in the airport data`);
      }
    }
  }

  console.log("Cities");
  const cities = await readCities();
  cities.sort((a, b) => b.population - a.population);
  const alt = await readAltNames(new Set(cities.map((c) => c.id)));
  const rows = cities.map((c) => cityRow(c, alt.get(c.id)));
  const core = rows.filter((r) => r[4] >= CORE_POPULATION);
  const rest = rows.filter((r) => r[4] < CORE_POPULATION);
  const source = {
    name: "GeoNames",
    url: "https://www.geonames.org/",
    date: today,
  };
  console.log(
    `  ${core.length} core cities (≥ ${CORE_POPULATION}), ${rest.length} more (≥ ${minPopulation})`,
  );
  const cityGz =
    write("cities-core.v1.json", { source, rows: core } satisfies CitiesFile) +
    write("cities-rest.v1.json", { source, rows: rest } satisfies CitiesFile);
  if (cityGz > CITY_BUDGET_GZ) {
    console.warn(
      `  warning: cities are ${kb(cityGz)} gzipped, over ${kb(CITY_BUDGET_GZ)}; try --min-population=25000`,
    );
  }

  const usedAdmin1 = new Set(cities.map((c) => `${c.cc}.${c.admin1}`));
  const admin1 = Object.fromEntries(
    Object.entries(await readAdmin1()).filter(([code]) => usedAdmin1.has(code)),
  );
  write("admin1.v1.json", admin1);

  writeFileSync(
    join(OUT, "NOTICE.md"),
    `# Place data

Generated by \`scripts/build-places.ts\` on ${today}. Do not edit by hand.

## Airports: OurAirports

- Source: https://ourairports.com/data/ via the GitHub mirror https://github.com/davidmegginson/ourairports-data${airports.source.commit ? ` (commit ${airports.source.commit})` : ""}
- Licence: public domain (thanks to OurAirports and its contributors).
- Filtered to large and medium airports with an IATA code and scheduled service.

## Cities: GeoNames

- Source: https://www.geonames.org/ (\`cities15000\`, \`admin1CodesASCII\`, \`alternateNamesV2\`)
- Licence: Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Changes: filtered to populated places with at least ${minPopulation} inhabitants, split at ${CORE_POPULATION}; only English and German alternate names kept (at most ${MAX_ALT_NAMES} per city, plus a German display name); populations rounded to 2 significant figures; coordinates rounded to 2 decimals.
`,
  );

  console.log(warnings ? `Done with ${warnings} warning(s).` : "Done.");
}

await main();
