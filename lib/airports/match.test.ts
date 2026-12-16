/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import data from "./airports.json";
import {
  buildIndex,
  matchPlace,
  optionForCode,
  searchAirports,
  shortAirportName,
  splitCountry,
  type AirportData,
} from "./match";
import { editDistance, normalise } from "./normalise";

const index = buildIndex(data as unknown as AirportData);
const pick = (text: string, locale = "en") =>
  matchPlace(index, text, locale).pick?.code;
const codes = (text: string) =>
  matchPlace(index, text).options.map((o) => o.code);

describe("normalise", () => {
  test("ignores case, accents and punctuation", () => {
    expect(normalise("  São Paulo ")).toBe("sao paulo");
    expect(normalise("St. John's")).toBe("st john s");
    expect(normalise("Düsseldorf")).toBe("dusseldorf");
    expect(normalise("Straße")).toBe("strasse");
  });
});

describe("editDistance", () => {
  test("counts edits and swaps", () => {
    expect(editDistance("lisbn", "lisbon", 2)).toBe(1);
    expect(editDistance("lsibon", "lisbon", 2)).toBe(1);
    expect(editDistance("abc", "abc", 0)).toBe(0);
    expect(editDistance("lisbon", "london", 1)).toBe(2);
  });
});

describe("matchPlace", () => {
  test("a city with one airport", () => {
    expect(pick("Lisbon")).toBe("LIS");
    expect(pick("lisbon")).toBe("LIS");
    expect(pick("Porto")).toBe("OPO");
  });

  test("local names from the data", () => {
    expect(pick("Lisboa")).toBe("LIS");
  });

  test("drops a country suffix in English or German", () => {
    expect(pick("Lisbon, Portugal")).toBe("LIS");
    expect(pick("Lisboa, Portugal", "de")).toBe("LIS");
    expect(pick("Porto, PT")).toBe("OPO");
  });

  test("a city with several airports picks its city code", () => {
    const result = matchPlace(index, "London");
    expect(result.pick?.code).toBe("LON");
    expect(result.options.map((o) => o.code)).toEqual([
      "LON",
      "LHR",
      "LGW",
      "STN",
      "LTN",
      "LCY",
      "SEN",
    ]);
    expect(pick("New York")).toBe("NYC");
    expect(pick("NYC")).toBe("NYC");
    expect(pick("Paris")).toBe("PAR");
    expect(pick("Mailand", "de")).toBe("MIL");
  });

  test("a country picks between cities of the same name", () => {
    expect(pick("London, Canada")).toBe("YXU");
    expect(pick("London, Kanada", "de")).toBe("YXU");
    expect(pick("London, UK")).toBe("LON");
  });

  test("hand-kept names, in English and German", () => {
    expect(pick("Wien", "de")).toBe("VIE");
    expect(pick("München", "de")).toBe("MUC");
    expect(pick("Venedig", "de")).toBe("VCE");
    expect(pick("Lissabon", "de")).toBe("LIS");
    expect(pick("Mallorca")).toBe("PMI");
    expect(pick("Frankfurt")).toBe("FRA");
  });

  test("a hand-kept name wins over a town of the same name", () => {
    expect(pick("Barcelona")).toBe("BCN");
    expect(pick("Naples")).toBe("NAP");
    expect(pick("Florence")).toBe("FLR");
    expect(pick("Naples, USA")).toBe("APF");
  });

  test("a country without a comma", () => {
    expect(pick("Lisbon Portugal")).toBe("LIS");
    expect(pick("New York")).toBe("NYC");
  });

  test("towns of the same name in one country are left to the user", () => {
    const result = matchPlace(index, "Portland");
    expect(result.pick).toBeUndefined();
    expect(result.options.map((o) => o.code).sort()).toEqual(["PDX", "PWM"]);
  });

  test("an exact city, not one that starts the same", () => {
    expect(codes("Porto")).toEqual(["OPO"]);
  });

  test("an airport's own name", () => {
    expect(pick("Heathrow")).toBe("LHR");
    expect(pick("Gatwick")).toBe("LGW");
    expect(pick("Schiphol")).toBe("AMS");
    expect(pick("Fiumicino airport")).toBe("FCO");
  });

  test("a word in an airport's name only suggests", () => {
    // Évora, Portugal is not Cesária Évora airport in Cape Verde.
    const result = matchPlace(index, "Évora");
    expect(result.pick).toBeUndefined();
    expect(result.options.map((o) => o.code)).toEqual(["VXE"]);
  });

  test("a code typed as the place", () => {
    expect(pick("lis")).toBe("LIS");
    expect(pick("LON")).toBe("LON");
  });

  test("a typo suggests but doesn't pick", () => {
    const result = matchPlace(index, "Lisbn");
    expect(result.pick).toBeUndefined();
    expect(result.options[0]?.code).toBe("LIS");
  });

  test("a town without an airport finds nothing", () => {
    expect(matchPlace(index, "Sintra")).toEqual({ options: [] });
    expect(matchPlace(index, "")).toEqual({ options: [] });
  });

  test("short text isn't matched by typos", () => {
    expect(matchPlace(index, "Lx").options).toEqual([]);
  });

  test("gives the same answer every time", () => {
    expect(matchPlace(index, "London")).toEqual(matchPlace(index, "London"));
  });
});

describe("splitCountry", () => {
  test("keeps unknown suffixes out of the country", () => {
    expect(splitCountry(index, "Portland, Oregon")).toEqual({
      place: "Portland",
    });
    expect(splitCountry(index, "Lisbon, Portugal")).toEqual({
      place: "Lisbon",
      country: "PT",
    });
  });
});

describe("searchAirports", () => {
  test("codes first, then cities and names", () => {
    const results = searchAirports(index, "lon");
    expect(results[0].code).toBe("LON");
    expect(searchAirports(index, "LIS")[0].code).toBe("LIS");
    expect(searchAirports(index, "heath").map((o) => o.code)).toContain("LHR");
    expect(searchAirports(index, "")).toEqual([]);
  });

  test("respects the limit", () => {
    expect(searchAirports(index, "s", 5)).toHaveLength(5);
  });
});

describe("shortAirportName", () => {
  test("drops the Airport suffix", () => {
    expect(shortAirportName("London Heathrow Airport")).toBe("London Heathrow");
    expect(
      shortAirportName("John F. Kennedy International Airport"),
    ).toBe("John F. Kennedy");
    expect(shortAirportName("Airport")).toBe("Airport");
  });
});

describe("optionForCode", () => {
  test("labels city codes and airports", () => {
    expect(optionForCode(index, "lon")?.kind).toBe("metro");
    expect(optionForCode(index, "LGW")).toMatchObject({
      kind: "airport",
      name: "London Gatwick",
      city: "London",
    });
    expect(optionForCode(index, "ZZZ")).toBeUndefined();
  });
});
