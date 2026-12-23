/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  buildFlightLinks,
  FLIGHT_FIELDS,
  flightProviderFields,
  flightProviders,
  type FlightField,
  type FlightSearch,
} from ".";

const base: FlightSearch = {
  origin: "London",
  destination: "Lisbon",
  originCode: "LON",
  destinationCode: "LIS",
  departDate: "2027-01-04",
  returnDate: "2027-01-08",
  tripType: "return",
  adults: 2,
  childAges: [7],
  cabin: "business",
  directOnly: false,
};

/** The base search with one form field changed. */
const changed: Record<FlightField, FlightSearch> = {
  tripType: { ...base, tripType: "oneWay", returnDate: undefined },
  cabin: { ...base, cabin: "first" },
  origin: { ...base, origin: "Paris", originCode: "PAR" },
  destination: { ...base, destination: "Porto", destinationCode: "OPO" },
  dates: { ...base, departDate: "2027-02-01", returnDate: "2027-02-03" },
  adults: { ...base, adults: 3 },
  children: { ...base, childAges: [7, 4] },
  directOnly: { ...base, directOnly: true },
};

const urls = (search: FlightSearch) =>
  Object.fromEntries(buildFlightLinks(search).map((l) => [l.id, l.url]));

describe("flight provider fields", () => {
  const before = urls(base);

  test("a provider's link changes with exactly the fields it lists", () => {
    for (const field of FLIGHT_FIELDS) {
      const after = urls(changed[field]);
      for (const provider of flightProviders) {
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
    for (const provider of flightProviders) {
      const order = provider.fields.map((f) => FLIGHT_FIELDS.indexOf(f));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  test("field lists by provider", () => {
    expect(flightProviderFields["google-flights"]).not.toContain("adults");
    expect(flightProviderFields["google-flights"]).not.toContain("children");
    expect(flightProviderFields["expedia-flights"]).not.toContain("directOnly");
    expect(flightProviderFields.skyscanner).toEqual([...FLIGHT_FIELDS]);
  });
});
