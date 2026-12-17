/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { airportCode, hasAirportCodes, toFlightSearch } from "./search";

describe("airportCode", () => {
  test("prefers the code field", () => {
    expect(airportCode("Lisbon", "lis")).toBe("LIS");
  });
  test("reads a bare or bracketed code from the place", () => {
    expect(airportCode("LHR", "")).toBe("LHR");
    expect(airportCode("Lisbon (LIS)", "")).toBe("LIS");
  });
  test("returns nothing for a plain place or a bad code", () => {
    expect(airportCode("Lisbon", "")).toBeUndefined();
    expect(airportCode("Lisbon", "LI")).toBeUndefined();
  });
  test("leaves three letters not in capitals to the place lookup", () => {
    expect(airportCode("lhr", "")).toBeUndefined();
    expect(airportCode("Aba", "")).toBeUndefined();
  });
});

describe("toFlightSearch", () => {
  const base = {
    origin: " London ",
    originCode: "lon",
    destination: "Lisbon",
    destinationCode: "",
    tripType: "return" as const,
    departDate: "2030-03-10",
    returnDate: "2030-03-14",
    adults: 2,
    children: 1,
    childAges: [7],
    cabin: "business",
    directOnly: true,
  };

  test("keeps the valid values", () => {
    const search = toFlightSearch(base);
    expect(search).toEqual({
      origin: "London",
      destination: "Lisbon",
      originCode: "LON",
      departDate: "2030-03-10",
      returnDate: "2030-03-14",
      tripType: "return",
      adults: 2,
      childAges: [7],
      cabin: "business",
      directOnly: true,
    });
    expect(hasAirportCodes(search)).toBe(false);
    expect(
      hasAirportCodes(toFlightSearch({ ...base, destinationCode: "LIS" })),
    ).toBe(true);
  });

  test("drops a return date on one-way trips and bad values", () => {
    const search = toFlightSearch({
      ...base,
      tripType: "oneWay",
      adults: NaN,
      cabin: "luxury",
      childAges: [NaN],
    });
    expect(search.returnDate).toBeUndefined();
    expect(search.adults).toBeUndefined();
    expect(search.cabin).toBe("economy");
    expect(search.childAges).toBeUndefined();
  });
});
