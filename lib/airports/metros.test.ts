/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import data from "./airports.json";
import { METROS } from "./metros";
import { PLACE_NAMES } from "./places";
import type { AirportData } from "./match";

const codes = new Set((data as unknown as AirportData).airports.map(([code]) => code));

describe("METROS", () => {
  test("every member airport is in the data", () => {
    for (const metro of METROS) {
      for (const airport of metro.airports) {
        expect(`${metro.code}:${airport}:${codes.has(airport)}`).toBe(
          `${metro.code}:${airport}:true`,
        );
      }
    }
  });

  test("city codes are unique and not an airport's code", () => {
    const seen = new Set<string>();
    for (const metro of METROS) {
      expect(seen.has(metro.code)).toBe(false);
      seen.add(metro.code);
      expect(codes.has(metro.code)).toBe(false);
      expect(metro.airports.length).toBeGreaterThan(1);
    }
  });
});

describe("PLACE_NAMES", () => {
  test("every airport is in the data", () => {
    for (const code of Object.keys(PLACE_NAMES)) {
      expect(`${code}:${codes.has(code)}`).toBe(`${code}:true`);
    }
  });
});
