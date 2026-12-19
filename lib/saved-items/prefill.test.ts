import { describe, expect, test } from "bun:test";
import { isEmptyPrefill, prefillFromLink } from "./prefill";

describe("prefillFromLink", () => {
  test("a stay gives its destination, dates and the Stays tab", () => {
    expect(
      prefillFromLink({
        kind: "stay",
        destination: "Lisbon",
        checkIn: "2027-03-10",
        checkOut: "2027-03-14",
      }),
    ).toEqual({
      kind: "stays",
      destination: "Lisbon",
      dates: { checkIn: "2027-03-10", checkOut: "2027-03-14" },
    });
  });

  test("a stay with only a check-in sets only that side", () => {
    expect(prefillFromLink({ kind: "stay", checkIn: "2027-03-10" })).toEqual({
      kind: "stays",
      dates: { checkIn: "2027-03-10", checkOut: "" },
    });
  });

  test("a check-out not after check-in is dropped", () => {
    expect(
      prefillFromLink({
        kind: "stay",
        checkIn: "2027-03-14",
        checkOut: "2027-03-10",
      }).dates,
    ).toEqual({ checkIn: "2027-03-14", checkOut: "" });
  });

  test("the fallback destination is used only when the link has none", () => {
    expect(prefillFromLink({ kind: "stay" }, "Porto").destination).toBe(
      "Porto",
    );
    expect(
      prefillFromLink({ kind: "stay", destination: "Lisbon" }, "Porto")
        .destination,
    ).toBe("Lisbon");
  });

  test("a return flight gives places, codes, return trip and both days", () => {
    expect(
      prefillFromLink({
        kind: "flight",
        checkIn: "2027-03-10",
        checkOut: "2027-03-14",
        flight: {
          outbound: {
            fromPlace: "Potsdam",
            from: "BER",
            toPlace: "Lisbon",
            to: "LIS",
            depart: "2027-03-10T07:15",
          },
          return: { from: "LIS", to: "BER", depart: "2027-03-14T18:00" },
        },
      }),
    ).toEqual({
      kind: "flights",
      origin: "Potsdam",
      originCode: "BER",
      destination: "Lisbon",
      destinationCode: "LIS",
      tripType: "return",
      dates: { checkIn: "2027-03-10", checkOut: "2027-03-14" },
    });
  });

  test("a one-way flight leaves check-out empty, not its arrival", () => {
    expect(
      prefillFromLink({
        kind: "flight",
        checkIn: "2027-03-10",
        checkOut: "2027-03-11",
        flight: {
          outbound: {
            from: "BER",
            to: "LIS",
            depart: "2027-03-10T23:00",
            arrive: "2027-03-11T01:30",
          },
        },
      }),
    ).toEqual({
      kind: "flights",
      originCode: "BER",
      destinationCode: "LIS",
      tripType: "oneWay",
      dates: { checkIn: "2027-03-10", checkOut: "" },
    });
  });

  test("a flight without a To place falls back to the link's destination", () => {
    expect(
      prefillFromLink({
        kind: "flight",
        destination: "Lisbon",
        flight: { outbound: { to: "LIS" } },
      }).destination,
    ).toBe("Lisbon");
  });

  test("a train gives the Trains tab", () => {
    expect(
      prefillFromLink({ kind: "train", destination: "Vienna" }),
    ).toEqual({ kind: "trains", destination: "Vienna" });
  });

  test("an activity keeps the current tab", () => {
    expect(
      prefillFromLink({ kind: "activity", destination: "Rome" }),
    ).toEqual({ destination: "Rome" });
  });
});

describe("isEmptyPrefill", () => {
  test("a link with nothing to fill is empty", () => {
    expect(isEmptyPrefill(prefillFromLink({ kind: "link" }))).toBe(true);
    expect(isEmptyPrefill(prefillFromLink({ kind: "stay" }))).toBe(true);
  });

  test("any detail makes it not empty", () => {
    expect(
      isEmptyPrefill(prefillFromLink({ kind: "link", checkIn: "2027-03-10" })),
    ).toBe(false);
  });
});
