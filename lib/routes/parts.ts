/**
 * Route parts: the journeys and stays that routes are made of, built from a
 * board's or trip's saved items. Pure; never fetches anything.
 */
import type { SavedItemDocument } from "@/lib/rxdb-schema";
import { samePlace } from "@/lib/saved-items/place";

/** A place a route can visit: a board place, a trip stop, or the start. */
export type RouteNode = {
  id: string;
  name: string;
  /** Airport or city code, e.g. "LIS" or "LON". */
  airportCode?: string;
};

/** Id of the start node (board origin, home airport or trip start). */
export const START_NODE_ID = "start";

export type JourneyMode = "flight" | "train" | "bus" | "car";

export type JourneyPart = {
  type: "journey";
  /** Unique per part: `<itemId>:<legIndex>`. */
  key: string;
  itemId: string;
  /** 0 for the outbound leg (or a one-way journey), 1 for a return leg. */
  legIndex: 0 | 1;
  /** Set on an outbound leg whose item also has a return leg part. */
  returnKey?: string;
  mode: JourneyMode;
  /** Node ids. */
  from: string;
  to: string;
  /** "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM". */
  depart: string;
  arrive?: string;
};

export type StayPart = {
  type: "stay";
  key: string;
  itemId: string;
  /** Node id. */
  at: string;
  /** Check-in and check-out. */
  from: string;
  to: string;
};

export type RoutePart = JourneyPart | StayPart;

type Item = Pick<
  SavedItemDocument,
  "id" | "kind" | "placeId" | "startDate" | "endDate" | "flight"
>;

/** Whether `node` is the place named `name` or with airport code `code`. */
function isNode(node: RouteNode, name?: string, code?: string): boolean {
  if (name && samePlace(node.name, name)) return true;
  return Boolean(
    code &&
    node.airportCode &&
    node.airportCode.toUpperCase() === code.toUpperCase(),
  );
}

/**
 * The node a journey end is, by name first and then by code. A place is
 * preferred to the start, so a board that starts from one of its own places
 * files journeys under the place, where its stays are.
 */
export function nodeOf(
  nodes: RouteNode[],
  name?: string,
  code?: string,
): RouteNode | undefined {
  const ordered = [
    ...nodes.filter((node) => node.id !== START_NODE_ID),
    ...nodes.filter((node) => node.id === START_NODE_ID),
  ];
  return (
    ordered.find((node) => isNode(node, name, undefined)) ??
    ordered.find((node) => isNode(node, undefined, code))
  );
}

export type PartsResult = {
  parts: RoutePart[];
  /** Flights and trains that give no journey part, in the order given. */
  unrouted: string[];
};

/**
 * The parts of the given items:
 * - each leg of a flight with details whose two ends are known nodes and
 *   which has a departure date is a journey;
 * - each stay with a node (its `placeId`, or `placeIdOf(item)`) and both
 *   dates is a stay;
 * - flights and trains that give no journey are listed as unrouted.
 * Activities, links and notes are ignored.
 */
export function partsOf<T extends Item>(
  items: T[],
  nodes: RouteNode[],
  placeIdOf: (item: T) => string | undefined = (item) => item.placeId,
): PartsResult {
  const ids = new Set(nodes.map((node) => node.id));
  const parts: RoutePart[] = [];
  const unrouted: string[] = [];

  for (const item of items) {
    if (item.kind === "stay") {
      const at = placeIdOf(item);
      if (at && ids.has(at) && item.startDate && item.endDate) {
        const from = item.startDate.slice(0, 10);
        const to = item.endDate.slice(0, 10);
        if (to > from) {
          parts.push({ type: "stay", key: `${item.id}:0`, itemId: item.id, at, from, to });
        }
      }
      continue;
    }
    if (item.kind !== "flight" && item.kind !== "train") continue;

    const legs = [item.flight?.outbound, item.flight?.return];
    const journeys: JourneyPart[] = [];
    legs.forEach((leg, index) => {
      if (!leg) return;
      const from = nodeOf(nodes, leg.fromPlace, leg.from);
      const to = nodeOf(nodes, leg.toPlace, leg.to);
      // A leg's own departure, else the item's dates (start for the
      // outbound, end for the return).
      const depart =
        leg.depart ?? (index === 0 ? item.startDate : item.endDate);
      if (!from || !to || from.id === to.id || !depart) return;
      journeys.push({
        type: "journey",
        key: `${item.id}:${index}`,
        itemId: item.id,
        legIndex: index as 0 | 1,
        mode: item.kind === "train" ? "train" : "flight",
        from: from.id,
        to: to.id,
        depart,
        arrive: leg.arrive,
      });
    });
    if (journeys.length === 0) {
      unrouted.push(item.id);
      continue;
    }
    const [outbound, back] = journeys;
    if (outbound.legIndex === 0 && back?.legIndex === 1) {
      outbound.returnKey = back.key;
    }
    parts.push(...journeys);
  }
  return { parts, unrouted };
}
