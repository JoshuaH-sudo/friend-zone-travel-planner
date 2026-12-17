/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { toExpediaFlightParams } from "./expedia";

describe("toExpediaFlightParams", () => {
  test("keeps commas in place names out of the leg's fields", () => {
    const params = toExpediaFlightParams({
      tripType: "oneWay",
      cabin: "economy",
      directOnly: false,
      origin: "Potsdam, Germany",
      destination: "Lisbon",
      departDate: "2027-01-04",
    });
    expect(params.leg1).toBe(
      "from:Potsdam,to:Lisbon,departure:01/04/2027TANYT",
    );
  });
});
