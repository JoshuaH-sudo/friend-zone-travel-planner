/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { hasPlaces, placeSlug, toTrainSearch, trainPlace } from "./search";

describe("trainPlace", () => {
  test("trims and drops a trailing airport code", () => {
    expect(trainPlace("  Lisbon (LIS) ")).toBe("Lisbon");
    expect(trainPlace("Berlin")).toBe("Berlin");
  });
  test("keeps other brackets and returns nothing for blank text", () => {
    expect(trainPlace("Frankfurt (Main)")).toBe("Frankfurt (Main)");
    expect(trainPlace("   ")).toBeUndefined();
  });
});

describe("placeSlug", () => {
  test("lower case, no accents, hyphens", () => {
    expect(placeSlug("Frankfurt am Main")).toBe("frankfurt-am-main");
    expect(placeSlug("Zürich")).toBe("zurich");
    expect(placeSlug("São Paulo")).toBe("sao-paulo");
    expect(placeSlug("Wrocław Główny")).toBe("wroclaw-glowny");
    expect(placeSlug("København")).toBe("copenhagen");
  });
  test("uses the English name route pages use", () => {
    expect(placeSlug("München")).toBe("munich");
    expect(placeSlug("Wien, Österreich")).toBe("vienna");
    expect(placeSlug("Köln")).toBe("cologne");
  });
  test("drops a country after a comma", () => {
    expect(placeSlug("Lisbon, Portugal")).toBe("lisbon");
  });
});

describe("toTrainSearch", () => {
  const base = {
    origin: " Berlin ",
    destination: "München",
    tripType: "return" as const,
    departDate: "2030-03-10",
    returnDate: "2030-03-14",
    adults: 2,
    children: 1,
    childAges: [7],
    railClass: "first",
  };

  test("keeps the valid values", () => {
    const search = toTrainSearch(base);
    expect(search).toEqual({
      origin: "Berlin",
      destination: "München",
      departDate: "2030-03-10",
      returnDate: "2030-03-14",
      tripType: "return",
      adults: 2,
      childAges: [7],
      railClass: "first",
    });
    expect(hasPlaces(search)).toBe(true);
  });

  test("drops a return date on one-way trips, and bad values", () => {
    const search = toTrainSearch({
      ...base,
      destination: " ",
      tripType: "oneWay",
      adults: NaN,
      railClass: "luxury",
      childAges: [NaN],
    });
    expect(search.destination).toBeUndefined();
    expect(search.returnDate).toBeUndefined();
    expect(search.adults).toBeUndefined();
    expect(search.railClass).toBe("second");
    expect(search.childAges).toBeUndefined();
    expect(hasPlaces(search)).toBe(false);
  });

  test("keeps direct trains only when ticked", () => {
    expect(toTrainSearch({ ...base, directOnly: true }).directOnly).toBe(true);
    expect(toTrainSearch({ ...base, directOnly: false }).directOnly).toBeUndefined();
  });

  test("drops a return date that isn't after departure", () => {
    expect(
      toTrainSearch({ ...base, returnDate: "2030-03-10" }).returnDate,
    ).toBeUndefined();
    expect(
      toTrainSearch({ ...base, departDate: "2030-02-31" }).departDate,
    ).toBeUndefined();
  });
});
