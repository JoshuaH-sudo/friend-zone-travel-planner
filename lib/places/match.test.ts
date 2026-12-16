import { describe, expect, test } from "bun:test";
import { cities, cityNamed } from "./fixtures";
import {
  cityLabel,
  cityLabels,
  isOwnPlace,
  matchOwnPlaces,
  searchCities,
  tierOf,
  withinOneEdit,
  type OwnPlace,
} from "./match";

const names = (input: string) =>
  searchCities(cities, input).map((m) => `${m.city.name} ${m.city.cc}`);

describe("tiers", () => {
  test("exact, prefix, word prefix, typo", () => {
    expect(tierOf(["lisbon"], "lisbon")).toBe(1);
    expect(tierOf(["lisbon"], "lis")).toBe(2);
    expect(tierOf(["new york city"], "york")).toBe(3);
    expect(tierOf(["lisbon"], "lisbn")).toBe(4);
    expect(tierOf(["lisbon"], "lisbn", false)).toBe(0);
    // Typos only from five letters.
    expect(tierOf(["rome"], "rme")).toBe(0);
  });

  test("withinOneEdit", () => {
    expect(withinOneEdit("lisbon", "lisbn")).toBe(true);
    expect(withinOneEdit("lisbon", "lisbom")).toBe(true);
    expect(withinOneEdit("lisbon", "lisborn")).toBe(true);
    expect(withinOneEdit("lisbon", "lsbn")).toBe(false);
  });
});

describe("searchCities", () => {
  test('"Par" lists Paris before Paraná', () => {
    const list = names("Par");
    expect(list[0]).toBe("Paris FR");
    expect(list.indexOf("Paris FR")).toBeLessThan(list.indexOf("Paraná AR"));
  });

  test("German name", () => {
    expect(names("Lissabon")[0]).toBe("Lisbon PT");
    expect(names("Mailand")[0]).toBe("Milan IT");
    expect(names("München")[0]).toBe("Munich DE");
  });

  test("accents ignored", () => {
    expect(names("Sao Paulo")[0]).toBe("São Paulo BR");
  });

  test("country suffix", () => {
    expect(names("Lisbon, Portugal")).toEqual(["Lisbon PT"]);
    const portland = names("Portland, United States");
    expect(portland.length).toBe(2);
    expect(portland.every((n) => n.endsWith(" US"))).toBe(true);
  });

  test("region suffix narrows", () => {
    expect(names("Portland, Maine")).toEqual(["Portland US"]);
    const [match] = searchCities(cities, "Portland, Maine");
    expect(match.city.admin1).toBe("ME");
  });

  test("typo is the lowest tier", () => {
    const [match] = searchCities(cities, "Lisbn");
    expect(match.city.name).toBe("Lisbon");
    expect(match.tier).toBe(4);
  });

  test("word prefix", () => {
    expect(names("York")).toContain("New York City US");
  });

  test("no match", () => {
    expect(names("Grandma's cabin")).toEqual([]);
  });

  test("at most 8", () => {
    expect(searchCities(cities, "P").length).toBeLessThanOrEqual(8);
  });
});

describe("labels", () => {
  test("English and German", () => {
    const lisbon = cityNamed("Lisbon");
    expect(cityLabel(lisbon, "en")).toBe("Lisbon, Portugal");
    expect(cityLabel(lisbon, "de")).toBe("Lissabon, Portugal");
  });

  test("region added only when labels clash", () => {
    const matches = searchCities(cities, "Portland, United States");
    expect(cityLabels(cities, matches, "en")).toEqual([
      "Portland, Oregon, United States",
      "Portland, Maine, United States",
    ]);
    expect(cityLabels(cities, searchCities(cities, "Lisbon"), "en")[0]).toBe(
      "Lisbon, Portugal",
    );
  });
});

describe("own places", () => {
  const own: OwnPlace[] = [
    { group: "board", label: "Lisbon" },
    { group: "board", label: "Sintra" },
    {
      group: "recent",
      label: "Porto, Portugal",
      place: { label: "Porto, Portugal", name: "Porto", cc: "PT", lat: 41.15, lng: -8.61 },
    },
  ];

  test("empty text lists them all", () => {
    expect(matchOwnPlaces(own, "")).toEqual(own);
  });

  test("filters by text", () => {
    expect(matchOwnPlaces(own, "lis").map((p) => p.label)).toEqual(["Lisbon"]);
    expect(matchOwnPlaces(own, "port").map((p) => p.label)).toEqual([
      "Porto, Portugal",
    ]);
  });

  test("a city that is already an own place", () => {
    expect(isOwnPlace(cityNamed("Lisbon"), own, "en")).toBe(true);
    expect(isOwnPlace(cityNamed("Porto"), own, "en")).toBe(true);
    expect(isOwnPlace(cityNamed("Faro"), own, "en")).toBe(false);
  });
});
