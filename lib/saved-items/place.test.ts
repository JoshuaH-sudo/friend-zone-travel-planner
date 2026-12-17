import { describe, expect, test } from "bun:test";
import {
  boardPlaceNamed,
  flightPlaceId,
  placeIdsOf,
  samePlace,
  totalsPlaceIdOf,
} from "./place";

const places = [
  { id: "ber", name: "Berlin" },
  { id: "tyo", name: "Tokyo" },
  { id: "lis", name: "Lisbon" },
];

describe("samePlace", () => {
  test("ignores case, accents and the country after a comma", () => {
    expect(samePlace("Tokyo", "tokyo")).toBe(true);
    expect(samePlace("Tokyo", "Tokyo, Japan")).toBe(true);
    expect(samePlace("Zürich", "Zurich")).toBe(true);
    expect(samePlace("Tokyo", "Kyoto")).toBe(false);
    expect(samePlace("", "Tokyo")).toBe(false);
  });

  test("ignores an airport code in brackets", () => {
    expect(samePlace("Lisbon", "Lisbon (LIS)")).toBe(true);
    expect(samePlace("Lisbon (LIS)", "Lisbon, Portugal")).toBe(true);
  });

  test("finds the board place", () => {
    expect(boardPlaceNamed(places, "Tokyo, Japan")?.id).toBe("tyo");
    expect(boardPlaceNamed(places, " ")).toBeUndefined();
  });
});

describe("placeIdsOf", () => {
  test("a flight is filed under its own place and both ends", () => {
    expect(
      placeIdsOf(
        {
          kind: "flight",
          placeId: "lis",
          flight: {
            outbound: { fromPlace: "Berlin", toPlace: "Tokyo, Japan" },
          },
        },
        places,
      ),
    ).toEqual(["ber", "tyo", "lis"]);
  });

  test("ends that aren't board places are left out", () => {
    expect(
      placeIdsOf(
        {
          kind: "flight",
          flight: { outbound: { fromPlace: "Paris", toPlace: "Tokyo" } },
        },
        places,
      ),
    ).toEqual(["tyo"]);
  });

  test("a flight whose place was chosen by hand is only under it", () => {
    const flight = { outbound: { fromPlace: "Berlin", toPlace: "Tokyo" } };
    expect(
      placeIdsOf(
        { kind: "flight", placeId: "lis", placePinned: true, flight },
        places,
      ),
    ).toEqual(["lis"]);
    expect(
      placeIdsOf({ kind: "flight", placePinned: true, flight }, places),
    ).toEqual([]);
    expect(
      totalsPlaceIdOf(
        { kind: "flight", placeId: "lis", placePinned: true, flight },
        places,
      ),
    ).toBe("lis");
  });

  test("an end matches a place by its saved airport code", () => {
    const coded = [
      { id: "ber", name: "Berlin BER", airportCode: "BER" },
      ...places.slice(1),
    ];
    const flight = {
      outbound: { fromPlace: "Berlin", from: "BER", toPlace: "Lisbon (LIS)" },
    };
    expect(placeIdsOf({ kind: "flight", flight }, coded)).toEqual([
      "ber",
      "lis",
    ]);
    expect(
      flightPlaceId({ outbound: { toPlace: "Somewhere", to: "BER" } }, coded),
    ).toBe("ber");
  });

  test("other items are only under their own place", () => {
    expect(placeIdsOf({ kind: "stay", placeId: "lis" }, places)).toEqual([
      "lis",
    ]);
    expect(placeIdsOf({ kind: "stay", placeId: "gone" }, places)).toEqual([]);
  });

  test("a flight belongs to the place it goes to", () => {
    expect(
      flightPlaceId({ outbound: { toPlace: "Tokyo, Japan" } }, places),
    ).toBe("tyo");
    expect(flightPlaceId(undefined, places)).toBeUndefined();
  });
});

describe("totalsPlaceIdOf", () => {
  test("a flight counts for where it goes, else its own place", () => {
    const flight = { outbound: { fromPlace: "Berlin", toPlace: "Tokyo" } };
    expect(
      totalsPlaceIdOf({ kind: "flight", placeId: "ber", flight }, places),
    ).toBe("tyo");
    expect(
      totalsPlaceIdOf(
        {
          kind: "flight",
          placeId: "lis",
          flight: { outbound: { toPlace: "Paris" } },
        },
        places,
      ),
    ).toBe("lis");
    expect(totalsPlaceIdOf({ kind: "stay", placeId: "lis" }, places)).toBe(
      "lis",
    );
  });
});
