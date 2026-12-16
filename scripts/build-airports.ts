/// <reference types="bun" />
/**
 * Turns an OurAirports airports CSV (https://ourairports.com/data/, public
 * domain) into the compact airport list the flight search bundles.
 *
 *   bun scripts/build-airports.ts path/to/airports.csv
 *
 * Keeps large and medium airports with an IATA code and scheduled service.
 * Writes lib/airports/airports.json, which is committed; the CSV is not.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { METROS } from "../lib/airports/metros";

const OUT = join(import.meta.dir, "..", "lib", "airports", "airports.json");
const MAX_ALIASES = 3;

/** Split RFC 4180 CSV text into rows of fields. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** "London, Essex", "Paris (Orly)", "Stockholm / Västerås" → the first place. */
function cleanCity(municipality: string): string {
  return municipality.split(/[,(/]/)[0].trim();
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function main() {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: bun scripts/build-airports.ts <airports.csv>");
    process.exit(1);
  }
  const [header, ...rows] = parseCsv(readFileSync(path, "utf8"));
  const col = (name: string) => {
    const index = header.indexOf(name);
    if (index < 0) throw new Error(`Column "${name}" missing from the CSV`);
    return index;
  };
  const c = {
    type: col("type"),
    name: col("name"),
    lat: col("latitude_deg"),
    lng: col("longitude_deg"),
    country: col("iso_country"),
    city: col("municipality"),
    scheduled: col("scheduled_service"),
    iata: col("iata_code"),
    keywords: col("keywords"),
  };
  const scoreCol = header.indexOf("score");

  type Row = {
    code: string;
    name: string;
    city: string;
    country: string;
    large: 0 | 1;
    lat: number;
    lng: number;
    aliases: string[];
    score: number;
    keywordCodes: string[];
  };
  const kept: Row[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.length < header.length) continue;
    const type = r[c.type];
    const code = r[c.iata].trim().toUpperCase();
    const scheduled = r[c.scheduled].trim().toLowerCase();
    if (type !== "large_airport" && type !== "medium_airport") continue;
    if (!/^[A-Z]{3}$/.test(code)) continue;
    if (scheduled !== "1" && scheduled !== "yes") continue;
    if (seen.has(code)) continue;
    seen.add(code);

    const city = cleanCity(r[c.city]);
    const keywords = r[c.keywords]
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const keywordCodes = keywords.filter(
      (k) => /^[A-Z]{3}$/.test(k) && k !== code,
    );
    const aliases: string[] = [];
    for (const k of keywords) {
      if (aliases.length >= MAX_ALIASES) break;
      if (k.length < 4 || k.length > 40) continue;
      if (/^[A-Z0-9]{3,4}$/.test(k) || /\d/.test(k)) continue;
      // Names in the Latin script only: the app is in English and German.
      if (!/^[\p{Script=Latin} .'’-]+$/u.test(k)) continue;
      if (fold(k) === fold(city) || fold(k) === fold(r[c.name])) continue;
      if (aliases.some((a) => fold(a) === fold(k))) continue;
      aliases.push(k);
    }
    kept.push({
      code,
      name: r[c.name].trim(),
      city,
      country: r[c.country].trim(),
      large: type === "large_airport" ? 1 : 0,
      lat: Math.round(Number(r[c.lat]) * 100) / 100,
      lng: Math.round(Number(r[c.lng]) * 100) / 100,
      aliases,
      score: scoreCol >= 0 ? Number(r[scoreCol]) || 0 : 0,
      keywordCodes,
    });
  }

  // Biggest and busiest first, so ties in matching go to them.
  kept.sort(
    (a, b) =>
      b.large - a.large || b.score - a.score || a.code.localeCompare(b.code),
  );

  const tuples = kept.map((a) => {
    const tuple: (string | number | string[])[] = [
      a.code,
      a.name,
      a.city,
      a.country,
      a.large,
      a.lat,
      a.lng,
    ];
    if (a.aliases.length) tuple.push(a.aliases);
    return JSON.stringify(tuple);
  });
  const generated = new Date().toISOString().slice(0, 10);
  const json =
    `{"source":"OurAirports (public domain), https://ourairports.com/data/",` +
    `"generated":"${generated}",\n"airports":[\n` +
    tuples.join(",\n") +
    "\n]}\n";
  writeFileSync(OUT, json);
  console.log(
    `Wrote ${kept.length} airports (${kept.filter((a) => a.large).length} large), ${(json.length / 1024).toFixed(0)} KB → ${OUT}`,
  );

  // Compare the city codes in the data's keywords with the hand-kept list.
  const fromKeywords = new Map<string, string[]>();
  for (const a of kept) {
    for (const k of a.keywordCodes) {
      fromKeywords.set(k, [...(fromKeywords.get(k) ?? []), a.code]);
    }
  }
  const known = new Map(METROS.map((m) => [m.code, m]));
  for (const [code, members] of fromKeywords) {
    if (members.length < 2) continue;
    const metro = known.get(code);
    if (!metro) {
      console.log(`  Not in metros.ts: ${code} (${members.join(" ")})`);
    } else {
      const missing = members.filter((m) => !metro.airports.includes(m));
      if (missing.length) {
        console.log(`  ${code}: data also lists ${missing.join(" ")}`);
      }
    }
  }
  for (const metro of METROS) {
    const absent = metro.airports.filter((m) => !seen.has(m));
    if (absent.length) {
      console.warn(`  ${metro.code}: ${absent.join(" ")} not in the data`);
    }
  }
}

main();
