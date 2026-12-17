/**
 * The airport matcher against the real bundled data in
 * `public/data/places/`, for names the small fixtures don't hold.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  indexAirports,
  optionForCode,
  resolveAirport,
  searchAirports,
} from "./airports";
import { indexCities } from "./match";
import {
  decodeAirport,
  decodeCity,
  type AirportsFile,
  type CitiesFile,
} from "./types";

const dir = join(import.meta.dir, "../../public/data/places");
const read = <T>(file: string): T =>
  JSON.parse(readFileSync(join(dir, file), "utf8")) as T;

const airports = indexAirports(
  read<AirportsFile>("airports.v1.json").rows.map(decodeAirport),
);
const cities = indexCities(
  [
    ...read<CitiesFile>("cities-core.v1.json").rows,
    ...read<CitiesFile>("cities-rest.v1.json").rows,
  ].map(decodeCity),
  read("admin1.v1.json"),
);

const pick = (input: string) =>
  resolveAirport(input, { airports, cities }).pick?.code;

describe("picks", () => {
  test.each([
    ["Lisbon", "LIS"],
    ["Lisboa", "LIS"],
    ["Lissabon", "LIS"],
    ["Lisbon, Portugal", "LIS"],
    ["Lisboa, Portugal", "LIS"],
    ["Lisbon Portugal", "LIS"],
    ["Porto", "OPO"],
    ["Porto, PT", "OPO"],
    ["London", "LON"],
    ["London, UK", "LON"],
    ["London, Canada", "YXU"],
    ["London, Kanada", "YXU"],
    ["New York", "NYC"],
    ["NYC", "NYC"],
    ["Paris", "PAR"],
    ["Mailand", "MIL"],
    ["Rome", "ROM"],
    ["Tokyo", "TYO"],
    ["Wien", "VIE"],
    ["München", "MUC"],
    ["Venedig", "VCE"],
    ["Köln", "CGN"],
    ["Zürich", "ZRH"],
    ["Kapstadt", "CPT"],
    ["Mallorca", "PMI"],
    ["Algarve", "FAO"],
    ["Frankfurt", "FRA"],
    ["Berlin", "BER"],
    ["Edinburgh", "EDI"],
    ["Barcelona", "BCN"],
    ["Naples", "NAP"],
    ["Naples, USA", "APF"],
    ["Florence", "FLR"],
    ["Heathrow", "LHR"],
    ["Gatwick", "LGW"],
    ["Schiphol", "AMS"],
    ["Fiumicino airport", "FCO"],
    ["Sintra, Portugal", "LIS"],
    ["Potsdam", "BER"],
    ["Portland, Maine", "PWM"],
    ["lis", "LIS"],
    ["LON", "LON"],
  ])("%s → %s", (input, code) => {
    expect(pick(input)).toBe(code);
  });
});

describe("no pick", () => {
  test("towns of the same name and size are left to the user", () => {
    const result = resolveAirport("Portland", { airports, cities });
    expect(result.pick).toBeUndefined();
    expect(result.options.map((o) => o.code)).toEqual(
      expect.arrayContaining(["PDX", "PWM"]),
    );
  });

  test.each(["Lisbn", "Grandma's cabin", "Lx", ""])("%p", (input) => {
    expect(pick(input)).toBeUndefined();
  });

  test("a small town is only suggested, as its name may be elsewhere", () => {
    // Nazaré, Portugal is too small for the data; Nazaré, Brazil isn't.
    expect(pick("Nazaré")).toBeUndefined();
    const sintra = resolveAirport("Sintra", { airports, cities });
    expect(sintra.pick).toBeUndefined();
    expect(sintra.options.map((o) => o.code)).toContain("LIS");
  });

  test("gives the same answer every time", () => {
    expect(resolveAirport("London", { airports, cities })).toEqual(
      resolveAirport("London", { airports, cities }),
    );
  });
});

describe("searchAirports", () => {
  test("codes first, then cities and names", () => {
    expect(searchAirports(airports, "lon")[0].code).toBe("LON");
    expect(searchAirports(airports, "LIS")[0].code).toBe("LIS");
    expect(searchAirports(airports, "heath").map((o) => o.code)).toContain(
      "LHR",
    );
    expect(searchAirports(airports, "")).toEqual([]);
  });

  test("respects the limit", () => {
    expect(searchAirports(airports, "s", 5)).toHaveLength(5);
  });
});

describe("optionForCode", () => {
  test("labels city codes and airports", () => {
    expect(optionForCode(airports, "lon")).toMatchObject({
      kind: "city",
      code: "LON",
    });
    expect(optionForCode(airports, "LGW")).toMatchObject({
      kind: "airport",
      code: "LGW",
    });
    expect(optionForCode(airports, "XYZ")).toBeUndefined();
  });
});
