import { describe, expect, test } from "bun:test";
import { countryCode, normalise, parsePlaceInput } from "./normalise";

describe("normalise", () => {
  test.each([
    ["São Paulo", "sao paulo"],
    ["  Köln ", "koln"],
    ["Straße", "strasse"],
    ["Frankfurt-Hahn", "frankfurt hahn"],
    ["Washington, D.C.", "washington d c"],
    ["REYKJAVÍK", "reykjavik"],
  ])("%s → %s", (input, expected) => {
    expect(normalise(input)).toBe(expected);
  });
});

describe("countryCode", () => {
  test.each([
    ["Portugal", "PT"],
    ["Deutschland", "DE"],
    ["Germany", "DE"],
    ["United States", "US"],
    ["Vereinigte Staaten", "US"],
    ["USA", "US"],
    ["UK", "GB"],
    ["Brasilien", "BR"],
  ])("%s → %s", (name, code) => {
    expect(countryCode(name)).toBe(code);
  });

  test("not a country", () => {
    expect(countryCode("Maine")).toBeUndefined();
  });
});

describe("parsePlaceInput", () => {
  test("country suffix becomes a filter", () => {
    expect(parsePlaceInput("Lisbon, Portugal")).toEqual({
      query: "lisbon",
      country: "PT",
    });
    expect(parsePlaceInput("Lissabon, Portugal")).toEqual({
      query: "lissabon",
      country: "PT",
    });
  });

  test("other suffix becomes a region hint", () => {
    expect(parsePlaceInput("Portland, Maine")).toEqual({
      query: "portland",
      region: "maine",
    });
  });

  test("no comma", () => {
    expect(parsePlaceInput("São Paulo")).toEqual({ query: "sao paulo" });
  });

  test("trailing comma while typing", () => {
    expect(parsePlaceInput("Lisbon,")).toEqual({ query: "lisbon" });
  });
});
