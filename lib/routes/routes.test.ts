import { describe, expect, test } from "bun:test";
import type { SavedItemDocument } from "@/lib/rxdb-schema";
import { partsOf } from "./parts";
import { chainsOf } from "./chain";
import {
  boardNodes,
  bookedRoute,
  derivedRoutes,
  favouriteFirst,
  markCheapest,
  withFavourite,
  type Route,
} from "./routes";

const places = [
  { id: "lis", name: "Lisbon", airportCode: "LIS" },
  { id: "opo", name: "Porto" },
];
const nodes = boardNodes(places, { name: "Berlin", airportCode: "BER" });
const identity = (amount: number) => amount;

let n = 0;
function item(fields: Partial<SavedItemDocument>): SavedItemDocument {
  n += 1;
  return {
    id: fields.id ?? `item${n}`,
    kind: "link",
    status: "idea",
    createdAt: n,
    updatedAt: n,
    ...fields,
  } as SavedItemDocument;
}

const stay = (id: string, placeId: string, startDate: string, endDate: string, price?: number) =>
  item({ id, kind: "stay", placeId, startDate, endDate, price, currency: price ? "EUR" : undefined, priceBasis: "total" });

const flight = (
  id: string,
  from: string,
  to: string,
  depart: string,
  back?: { from: string; to: string; depart: string },
) =>
  item({
    id,
    kind: "flight",
    startDate: depart,
    flight: {
      outbound: { fromPlace: from, toPlace: to, depart },
      return: back && { fromPlace: back.from, toPlace: back.to, depart: back.depart },
    },
  });

const keysOf = (routes: Route[]) => routes.map((route) => route.nodes.join(">")).sort();

describe("partsOf", () => {
  test("a flight with a return gives two journey parts", () => {
    const { parts, unrouted } = partsOf(
      [flight("f", "Berlin", "Lisbon", "2027-05-01", { from: "Porto", to: "Berlin", depart: "2027-05-07" })],
      nodes,
    );
    expect(unrouted).toEqual([]);
    expect(parts.map((p) => p.type === "journey" && `${p.from}>${p.to}`)).toEqual([
      "start>lis",
      "opo>start",
    ]);
  });

  test("an unknown end is not on a route", () => {
    const { parts, unrouted } = partsOf([flight("f", "Berlin", "Madrid", "2027-05-01")], nodes);
    expect(parts).toEqual([]);
    expect(unrouted).toEqual(["f"]);
  });

  test("matches flight ends by airport code", () => {
    const { parts } = partsOf(
      [item({ id: "f", kind: "flight", flight: { outbound: { from: "BER", to: "LIS", depart: "2027-05-01" } } })],
      nodes,
    );
    expect(parts).toHaveLength(1);
  });

  test("a stay without dates is no part; a train without ends is unrouted", () => {
    const { parts, unrouted } = partsOf(
      [item({ id: "s", kind: "stay", placeId: "lis" }), item({ id: "t", kind: "train", startDate: "2027-05-04" })],
      nodes,
    );
    expect(parts).toEqual([]);
    expect(unrouted).toEqual(["t"]);
  });
});

describe("derivedRoutes", () => {
  test("two journeys between the same places give two routes", () => {
    const train = item({
      id: "train",
      kind: "train",
      flight: { outbound: { fromPlace: "Lisbon", toPlace: "Porto", depart: "2027-05-04" } },
    });
    const { routes } = derivedRoutes(
      [
        stay("s1", "lis", "2027-05-01", "2027-05-04"),
        stay("s2", "opo", "2027-05-04", "2027-05-07"),
        train,
        flight("fly", "Lisbon", "Porto", "2027-05-04T09:00"),
      ],
      nodes,
      { toDefault: identity },
    );
    expect(routes).toHaveLength(2);
    expect(routes.map((r) => r.steps.map((s) => s.id).join(",")).sort()).toEqual([
      "s1,fly,s2",
      "s1,train,s2",
    ]);
    expect(routes[0].segments.every((s) => s.mode)).toBe(true);
  });

  test("stays on different dates give routes in different orders, with dashed gaps", () => {
    const { routes } = derivedRoutes(
      [
        stay("a1", "lis", "2027-05-01", "2027-05-04"),
        stay("a2", "opo", "2027-05-04", "2027-05-07"),
        stay("b1", "opo", "2027-05-01", "2027-05-04"),
        stay("b2", "lis", "2027-05-04", "2027-05-07"),
      ],
      nodes,
      { toDefault: identity },
    );
    expect(keysOf(routes)).toEqual(["lis>opo", "opo>lis"]);
    expect(routes.every((r) => r.segments.length === 1 && !r.segments[0].mode)).toBe(true);
  });

  test("dates that do not join give separate routes", () => {
    const { routes } = derivedRoutes(
      [flight("f", "Berlin", "Lisbon", "2027-05-01"), stay("s", "lis", "2027-05-10", "2027-05-12")],
      nodes,
      { toDefault: identity },
    );
    expect(routes).toHaveLength(2);
  });

  test("allows a day between parts", () => {
    const { routes } = derivedRoutes(
      [flight("f", "Berlin", "Lisbon", "2027-05-01T23:00"), stay("s", "lis", "2027-05-02", "2027-05-05")],
      nodes,
      { toDefault: identity },
    );
    expect(routes).toHaveLength(1);
    expect(routes[0].nodes).toEqual(["start", "lis"]);
  });

  test("a round trip ends where it began and a return flight's legs stay together", () => {
    const { routes } = derivedRoutes(
      [
        flight("rt", "Berlin", "Lisbon", "2027-05-01", { from: "Porto", to: "Berlin", depart: "2027-05-07" }),
        stay("s1", "lis", "2027-05-01", "2027-05-04"),
        stay("s2", "opo", "2027-05-04", "2027-05-07"),
        flight("other", "Porto", "Berlin", "2027-05-07"),
      ],
      nodes,
      { toDefault: identity },
    );
    // With the outbound leg, home is the return leg; without it, the
    // stays can still go home on the other flight.
    expect(routes.map((r) => r.steps.map((s) => s.id).join(","))).toEqual([
      "rt,s1,s2,rt",
      "s1,s2,other",
    ]);
    expect(routes[0].nodes).toEqual(["start", "lis", "opo", "start"]);
  });

  test("does not leave a return flight's departure place another way", () => {
    const { routes } = derivedRoutes(
      [
        flight("rt", "Berlin", "Lisbon", "2027-05-01", { from: "Porto", to: "Berlin", depart: "2027-05-07" }),
        stay("s1", "lis", "2027-05-01", "2027-05-04"),
        stay("s2", "opo", "2027-05-04", "2027-05-07"),
        stay("s3", "sev", "2027-05-07", "2027-05-09"),
      ],
      boardNodes([...places, { id: "sev", name: "Seville" }], { name: "Berlin" }),
      { toDefault: identity },
    );
    const withOutbound = routes.filter((r) => r.steps[0].id === "rt");
    expect(withOutbound.map((r) => r.steps.map((s) => s.id).join(","))).toEqual([
      "rt,s1,s2,rt",
    ]);
  });

  test("files journeys under a place that has the start's name", () => {
    const home = boardNodes(places, { name: "Lisbon" });
    const { parts } = partsOf([flight("f", "Porto", "Lisbon", "2027-05-04")], home);
    expect(parts[0].type === "journey" && parts[0].to).toBe("lis");
  });

  test("a return leg is never used without its outbound leg", () => {
    const { parts } = partsOf(
      [flight("rt", "Berlin", "Lisbon", "2027-05-01", { from: "Porto", to: "Berlin", depart: "2027-05-07" })],
      nodes,
    );
    const { chains } = chainsOf(parts);
    expect(chains.map((c) => c.map((p) => p.key))).toEqual([["rt:0"]]);
  });

  test("does not visit a place twice, except to end where it began", () => {
    const { routes } = derivedRoutes(
      [
        stay("s1", "lis", "2027-05-01", "2027-05-04"),
        stay("s2", "opo", "2027-05-04", "2027-05-07"),
        stay("s3", "lis", "2027-05-07", "2027-05-09"),
        stay("s4", "opo", "2027-05-09", "2027-05-11"),
      ],
      nodes,
      { toDefault: identity },
    );
    expect(keysOf(routes)).toEqual(["lis>opo>lis", "opo>lis>opo"]);
  });

  test("two stays in one place are alternatives, not one visit", () => {
    const { routes } = derivedRoutes(
      [stay("a", "lis", "2027-05-01", "2027-05-04"), stay("b", "lis", "2027-05-04", "2027-05-07")],
      nodes,
      { toDefault: identity },
    );
    expect(routes.map((r) => r.steps.map((s) => s.id).join(",")).sort()).toEqual(["a", "b"]);
  });

  test("costs a route for the group, counting a return flight once", () => {
    const rt = flight("rt", "Berlin", "Lisbon", "2027-05-01", { from: "Porto", to: "Berlin", depart: "2027-05-05" });
    rt.price = 180;
    rt.currency = "EUR";
    rt.priceBasis = "person";
    const train = item({
      id: "train",
      kind: "train",
      price: 40,
      currency: "EUR",
      priceBasis: "total",
      flight: { outbound: { fromPlace: "Lisbon", toPlace: "Porto", depart: "2027-05-04" } },
    });
    const { routes } = derivedRoutes(
      [rt, stay("s1", "lis", "2027-05-01", "2027-05-04", 300), train],
      nodes,
      { toDefault: identity, travellers: 2 },
    );
    expect(routes[0].steps.map((s) => s.id)).toEqual(["rt", "s1", "train", "rt"]);
    expect(routes[0].cost).toBe(700);
    expect(routes[0].costIsMinimum).toBe(false);
  });

  test("an unpriced item makes the cost a lower bound", () => {
    const { routes } = derivedRoutes(
      [stay("a", "lis", "2027-05-01", "2027-05-04", 100), stay("b", "opo", "2027-05-04", "2027-05-06")],
      nodes,
      { toDefault: identity },
    );
    expect(routes[0].cost).toBe(100);
    expect(routes[0].costIsMinimum).toBe(true);
  });
});

describe("fixed routes and marks", () => {
  test("the favourite is marked and listed first, keeping other marks", () => {
    const route = (key: string, cost?: number) =>
      ({ key, cost, cheapest: false }) as Route;
    const marked = markCheapest([route("a", 9), route("b", 5), route("c", 7)]);
    const result = withFavourite(marked, "c");
    // Marking keeps the order, so route colours don't move.
    expect(result.map((r) => r.key)).toEqual(["a", "b", "c"]);
    expect(result.map((r) => !!r.favourite)).toEqual([false, false, true]);
    expect(result.find((r) => r.key === "b")!.cheapest).toBe(true);
    expect(favouriteFirst(result).map((r) => r.key)).toEqual(["c", "a", "b"]);
  });

  test("an unknown or missing favourite leaves the list as it is", () => {
    const routes = [{ key: "a" }, { key: "b" }] as Route[];
    expect(withFavourite(routes, "gone")).toBe(routes);
    expect(withFavourite(routes, undefined)).toBe(routes);
  });

  test("marks the cheapest, ties included, only with two priced routes", () => {
    const route = (key: string, cost?: number) =>
      ({ key, cost, cheapest: false }) as Route;
    expect(markCheapest([route("a", 5), route("b")]).some((r) => r.cheapest)).toBe(false);
    expect(
      markCheapest([route("a", 5), route("b", 5), route("c", 9)]).map((r) => r.cheapest),
    ).toEqual([true, true, false]);
  });

  test("the booked route follows the stops with their bookings", () => {
    const stops = [
      { id: "start", name: "Berlin" },
      { id: "a", name: "Lisbon" },
      { id: "b", name: "Porto" },
    ];
    const route = bookedRoute(
      stops,
      { a: [{ id: "acc", name: "Flat", price: 300, currency: "EUR", checkIn: "2027-05-01", checkOut: "2027-05-04" }] },
      { b: [{ id: "tr", name: "Train", type: "train", price: 40, currency: "EUR", departureDateTime: "2027-05-04T10:00" }] },
      identity,
    )!;
    expect(route.nodes).toEqual(["start", "a", "b"]);
    expect(route.segments.map((s) => s.mode)).toEqual([undefined, "train"]);
    expect(route.cost).toBe(340);
    expect(bookedRoute(stops, {}, {}, identity)).toBeUndefined();
  });

  test("the booked route follows the booking dates and skips stops with none", () => {
    const stops = [
      { id: "b", name: "Porto" },
      { id: "c", name: "Seville" },
      { id: "a", name: "Lisbon" },
    ];
    const stay = (id: string, checkIn: string) => ({
      id, name: id, price: 1, currency: "EUR", checkIn, checkOut: checkIn,
    });
    const route = bookedRoute(
      stops,
      { a: [stay("x", "2027-05-01")], b: [stay("y", "2027-05-04")] },
      {},
      identity,
    )!;
    expect(route.nodes).toEqual(["a", "b"]);
  });
});
