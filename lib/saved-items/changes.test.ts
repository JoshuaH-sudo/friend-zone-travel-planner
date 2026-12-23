import { describe, expect, test } from "bun:test";
import {
  basisFor,
  dateChanges,
  flightChanges,
  kindChanges,
  priceChanges,
} from "./changes";

const places = [
  { id: "lis", name: "Lisbon" },
  { id: "opo", name: "Porto" },
];

describe("priceChanges", () => {
  test("rounds to cents and keeps currency and basis", () => {
    expect(priceChanges("120.456", "EUR", "night", "USD")).toEqual({
      price: 120.46,
      currency: "EUR",
      priceBasis: "night",
    });
  });

  test("falls back to the default currency", () => {
    expect(priceChanges("10", "", "total", "USD").currency).toBe("USD");
  });

  test.each(["", "  ", "-5", "abc"])("%p clears price, currency and basis", (amount) => {
    expect(priceChanges(amount, "EUR", "night", "USD")).toEqual({
      price: undefined,
      currency: undefined,
      priceBasis: undefined,
    });
  });
});

describe("dateChanges", () => {
  test("keeps an end after the start", () => {
    expect(dateChanges("stay", "2027-03-10", "2027-03-14")).toEqual({
      startDate: "2027-03-10",
      endDate: "2027-03-14",
    });
  });

  test("drops an end not after the start", () => {
    expect(dateChanges("stay", "2027-03-14", "2027-03-10").endDate).toBeUndefined();
    expect(dateChanges("stay", "2027-03-14", "2027-03-14").endDate).toBeUndefined();
  });

  test("activities have no end", () => {
    expect(dateChanges("activity", "2027-03-10", "2027-03-14")).toEqual({
      startDate: "2027-03-10",
      endDate: undefined,
    });
  });
});

describe("flightChanges", () => {
  const flight = {
    outbound: {
      fromPlace: "Berlin",
      toPlace: "Lisbon",
      depart: "2027-03-10T07:00",
      arrive: "2027-03-10T10:00",
    },
  };

  test("takes its dates from the legs", () => {
    const changes = flightChanges(flight, {}, undefined);
    expect(changes.startDate).toBe("2027-03-10T07:00");
    expect(changes.endDate).toBe("2027-03-10T10:00");
    expect("placeId" in changes).toBe(false);
  });

  test("goes under the place it flies to when no place is chosen", () => {
    expect(flightChanges(flight, {}, places).placeId).toBe("lis");
  });

  test("keeps a chosen place", () => {
    expect("placeId" in flightChanges(flight, { placeId: "opo" }, places)).toBe(false);
    expect("placeId" in flightChanges(flight, { placePinned: true }, places)).toBe(false);
  });
});

describe("kindChanges", () => {
  test("stay → flight starts a flight from the stay's dates", () => {
    const changes = kindChanges(
      { kind: "stay", startDate: "2027-03-10", endDate: "2027-03-14", priceBasis: "night" },
      "flight",
      "Europe/Berlin",
    );
    expect(changes.kind).toBe("flight");
    expect(changes.priceBasis).toBe("person");
    expect(changes.flight?.outbound.depart).toBe("2027-03-10");
    // As in the edit form, a stay's check-out becomes the return flight.
    expect(changes.flight?.outbound.arrive).toBeUndefined();
    expect(changes.flight?.return?.depart).toBe("2027-03-14");
    expect(changes.startDate).toBe("2027-03-10");
    expect(changes.endDate).toBe("2027-03-14");
  });

  test("flight → stay drops the flight and keeps the days", () => {
    const changes = kindChanges(
      {
        kind: "flight",
        startDate: "2027-03-10T07:00",
        endDate: "2027-03-14T18:00",
        priceBasis: "total",
      },
      "stay",
      "Europe/Berlin",
    );
    expect(changes).toEqual({
      kind: "stay",
      priceBasis: "total",
      flight: undefined,
      startDate: "2027-03-10",
      endDate: "2027-03-14",
    });
  });

  test("→ link clears the dates", () => {
    const changes = kindChanges(
      { kind: "activity", startDate: "2027-03-10" },
      "link",
      "Europe/Berlin",
    );
    expect(changes.startDate).toBeUndefined();
    expect(changes.endDate).toBeUndefined();
  });
});

describe("basisFor", () => {
  test("keeps a basis the kind offers, else takes the kind's first", () => {
    expect(basisFor("flight", "total")).toBe("total");
    expect(basisFor("flight", "night")).toBe("person");
    expect(basisFor("stay", undefined)).toBeUndefined();
  });
});
