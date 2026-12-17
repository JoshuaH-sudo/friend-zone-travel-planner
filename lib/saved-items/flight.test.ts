import { describe, expect, test } from "bun:test";
import {
  cleanFlight,
  durationParts,
  flightDates,
  flightDraft,
  flightFromDraft,
  flightFromSearch,
  legMinutes,
  zonedTimeToUtc,
} from "./flight";

describe("zonedTimeToUtc", () => {
  test("reads a wall time in its own zone", () => {
    expect(zonedTimeToUtc("2027-01-15T12:00", "Europe/Berlin")).toBe(
      Date.UTC(2027, 0, 15, 11, 0),
    );
    expect(zonedTimeToUtc("2027-07-15T12:00", "Europe/Berlin")).toBe(
      Date.UTC(2027, 6, 15, 10, 0),
    );
  });

  test("needs a time and a known zone", () => {
    expect(zonedTimeToUtc("2027-01-15", "Europe/Berlin")).toBeUndefined();
    expect(zonedTimeToUtc("2027-01-15T12:00", "Mars/Olympus")).toBeUndefined();
  });
});

describe("legMinutes", () => {
  test("London to New York counts the time zones", () => {
    expect(
      legMinutes({
        depart: "2027-03-10T10:00",
        departZone: "Europe/London",
        arrive: "2027-03-10T13:00",
        arriveZone: "America/New_York",
      }),
    ).toBe(8 * 60);
  });

  test("an overnight flight east lands the next day", () => {
    expect(
      legMinutes({
        depart: "2027-03-10T22:15",
        departZone: "Europe/Berlin",
        arrive: "2027-03-11T15:30",
        arriveZone: "Asia/Tokyo",
      }),
    ).toBe(9 * 60 + 15);
  });

  test("is undefined without both times and zones", () => {
    expect(legMinutes({ depart: "2027-03-10T10:00", departZone: "UTC" })).toBe(
      undefined,
    );
    expect(
      legMinutes({
        depart: "2027-03-10",
        departZone: "UTC",
        arrive: "2027-03-10T13:00",
        arriveZone: "UTC",
      }),
    ).toBeUndefined();
  });

  test("is negative when arrival is before departure", () => {
    expect(
      legMinutes({
        depart: "2027-03-10T10:00",
        departZone: "UTC",
        arrive: "2027-03-10T09:00",
        arriveZone: "UTC",
      }),
    ).toBe(-60);
  });
});

test("durationParts pads the minutes", () => {
  expect(durationParts(495)).toEqual({ hours: 8, minutes: "15" });
  expect(durationParts(65)).toEqual({ hours: 1, minutes: "05" });
});

describe("cleanFlight", () => {
  test("drops bad values and empty legs", () => {
    expect(
      cleanFlight({
        outbound: {
          depart: "2027-03-10T10:00",
          departZone: "Nowhere/Town",
          stops: 1.5,
        },
        return: { departZone: "UTC" },
      }),
    ).toEqual({ outbound: { depart: "2027-03-10T10:00" } });
    expect(cleanFlight({ outbound: {} })).toBeUndefined();
    expect(cleanFlight("nope")).toBeUndefined();
  });

  test("keeps direct flights", () => {
    expect(cleanFlight({ outbound: { stops: 0 } })).toEqual({
      outbound: { stops: 0 },
    });
  });
});

describe("flightDates", () => {
  test("one way runs from departure to arrival", () => {
    expect(
      flightDates({
        outbound: { depart: "2027-03-10T10:00", arrive: "2027-03-10T13:00" },
      }),
    ).toEqual({ start: "2027-03-10T10:00", end: "2027-03-10T13:00" });
  });

  test("a round trip runs from departure to the return's departure", () => {
    expect(
      flightDates({
        outbound: { depart: "2027-03-10T10:00", arrive: "2027-03-10T13:00" },
        return: { depart: "2027-03-17T18:00" },
      }),
    ).toEqual({ start: "2027-03-10T10:00", end: "2027-03-17T18:00" });
  });
});

describe("flight drafts", () => {
  test("start from the saved dates, with a return for an end date", () => {
    const draft = flightDraft(undefined, "Europe/Berlin", {
      start: "2027-03-10",
      end: "2027-03-17",
    });
    expect(draft.hasReturn).toBe(true);
    expect(draft.outbound.depart).toBe("2027-03-10");
    expect(draft.return.depart).toBe("2027-03-17");
    expect(draft.outbound.departZone).toBe("Europe/Berlin");
  });

  test("an end with a time is the outbound's arrival", () => {
    const draft = flightDraft(undefined, "UTC", {
      start: "2027-03-10T10:00",
      end: "2027-03-10T13:00",
    });
    expect(draft.hasReturn).toBe(false);
    expect(draft.outbound.arrive).toBe("2027-03-10T13:00");
  });

  test("a return defaults to the outbound's zones, swapped", () => {
    const draft = flightDraft(
      {
        outbound: {
          departZone: "Europe/London",
          arriveZone: "Asia/Tokyo",
          stops: 0,
        },
      },
      "UTC",
    );
    expect(draft.return.departZone).toBe("Asia/Tokyo");
    expect(draft.return.arriveZone).toBe("Europe/London");
  });

  test("round-trip through the form", () => {
    const flight = {
      outbound: {
        depart: "2027-03-10T10:00",
        departZone: "Europe/London",
        arrive: "2027-03-10T13:00",
        arriveZone: "America/New_York",
        stops: 0,
      },
      return: {
        depart: "2027-03-17T18:00",
        departZone: "America/New_York",
        arrive: "2027-03-18T06:30",
        arriveZone: "Europe/London",
        stops: 1,
      },
    };
    expect(flightFromDraft(flightDraft(flight, "UTC"))).toEqual(flight);
    expect(
      flightFromDraft({ ...flightDraft(flight, "UTC"), hasReturn: false }),
    ).toEqual({ outbound: flight.outbound });
  });

  test("a blank form saves no flight", () => {
    expect(flightFromDraft(flightDraft(undefined, "UTC"))).toBeUndefined();
  });
});

describe("airports", () => {
  test("are kept as upper-case codes; bad ones are dropped", () => {
    expect(cleanFlight({ outbound: { from: "lhr", to: "JFKX" } })).toEqual({
      outbound: { from: "LHR" },
    });
  });

  test("a round-trip search flies back the other way on its dates", () => {
    expect(
      flightFromSearch(
        {
          origin: "London",
          originCode: "LHR",
          destination: " Lisbon ",
          destinationCode: "lis",
          roundTrip: true,
        },
        { checkIn: "2027-06-10", checkOut: "2027-06-17" },
      ),
    ).toEqual({
      outbound: {
        fromPlace: "London",
        from: "LHR",
        toPlace: "Lisbon",
        to: "LIS",
        depart: "2027-06-10",
      },
      return: {
        fromPlace: "Lisbon",
        from: "LIS",
        toPlace: "London",
        to: "LHR",
        depart: "2027-06-17",
      },
    });
  });

  test("a place without an airport is kept", () => {
    expect(
      flightFromSearch({ destination: "Óbidos", roundTrip: false }),
    ).toEqual({ outbound: { toPlace: "Óbidos" } });
  });

  test("a one-way search has no return", () => {
    expect(
      flightFromSearch({ destinationCode: "LIS", roundTrip: false }, {}),
    ).toEqual({ outbound: { to: "LIS" } });
  });

  test("a search with nothing gives no flight", () => {
    expect(flightFromSearch({ roundTrip: true })).toBeUndefined();
  });

  test("survive the form", () => {
    const flight = { outbound: { from: "LHR", to: "LIS" } };
    // The form's default zones are kept with the airports.
    expect(flightFromDraft(flightDraft(flight, "UTC"))).toEqual({
      outbound: { ...flight.outbound, departZone: "UTC", arriveZone: "UTC" },
    });
  });
});
