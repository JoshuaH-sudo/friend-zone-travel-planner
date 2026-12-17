import { expect, test } from "bun:test";
import {
  addRecentPlace,
  getRecentPlaces,
  MAX_RECENT_PLACES,
  RECENT_PLACES_KEY,
} from "./recent";
import type { PlaceRef } from "./types";

function memoryStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(RECENT_PLACES_KEY, initial);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const place = (name: string): PlaceRef => ({
  label: `${name}, Portugal`,
  name,
  cc: "PT",
  lat: 38,
  lng: -9,
});

test("newest first, no duplicates", () => {
  const store = memoryStorage();
  addRecentPlace(place("Lisbon"), store);
  addRecentPlace(place("Porto"), store);
  addRecentPlace(place("Lisbon"), store);
  expect(getRecentPlaces(store).map((p) => p.name)).toEqual(["Lisbon", "Porto"]);
});

test("keeps at most 8", () => {
  const store = memoryStorage();
  for (let i = 0; i < 12; i++) addRecentPlace(place(`Town ${i}`), store);
  const recent = getRecentPlaces(store);
  expect(recent.length).toBe(MAX_RECENT_PLACES);
  expect(recent[0].name).toBe("Town 11");
});

test("broken storage reads as empty", () => {
  expect(getRecentPlaces(memoryStorage("{not json"))).toEqual([]);
  expect(getRecentPlaces(memoryStorage('[{"label":1}]'))).toEqual([]);
  expect(getRecentPlaces(undefined)).toEqual([]);
});

test("a storage that throws is ignored", () => {
  const store = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("denied");
    },
  };
  expect(getRecentPlaces(store)).toEqual([]);
  expect(addRecentPlace(place("Lisbon"), store).length).toBe(1);
});
