/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  accommodationProviderFields,
  accommodationProviders,
  buildAccommodationLinks,
  STAY_FIELDS,
  type AccommodationSearch,
  type StayField,
} from ".";

const base: AccommodationSearch = {
  destination: "Lisbon",
  checkIn: "2027-01-04",
  checkOut: "2027-01-08",
  adults: 2,
  childAges: [7],
  rooms: 1,
  priceMin: 20,
  priceMax: 200,
  currency: "EUR",
};

/** The base search with one form field changed. */
const changed: Record<StayField, AccommodationSearch> = {
  destination: { ...base, destination: "Porto" },
  dates: { ...base, checkIn: "2027-02-01", checkOut: "2027-02-03" },
  adults: { ...base, adults: 3 },
  children: { ...base, childAges: [7, 4] },
  rooms: { ...base, rooms: 2 },
  price: { ...base, priceMax: 150 },
};

const urls = (search: AccommodationSearch) =>
  Object.fromEntries(buildAccommodationLinks(search).map((l) => [l.id, l.url]));

describe("stay provider fields", () => {
  const before = urls(base);

  test("a provider's link changes with exactly the fields it lists", () => {
    for (const field of STAY_FIELDS) {
      const after = urls(changed[field]);
      for (const provider of accommodationProviders) {
        const listed = provider.fields.includes(field);
        expect({
          provider: provider.id,
          field,
          changes: after[provider.id] !== before[provider.id],
        }).toEqual({ provider: provider.id, field, changes: listed });
      }
    }
  });

  test("fields are listed in form order", () => {
    for (const provider of accommodationProviders) {
      const order = provider.fields.map((f) => STAY_FIELDS.indexOf(f));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  test("field lists by provider", () => {
    expect(accommodationProviderFields.google).toEqual([
      "destination",
      "dates",
    ]);
    expect(accommodationProviderFields.hotels).not.toContain("price");
    expect(accommodationProviderFields.vrbo).not.toContain("rooms");
    expect(accommodationProviderFields.airbnb).not.toContain("rooms");
    expect(accommodationProviderFields.booking).toEqual([...STAY_FIELDS]);
  });
});
