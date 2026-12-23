/**
 * Routes for the Routes view: the booked itinerary and
 * the alternative routes worked out from saved items, with their costs.
 * Pure; prices are converted with the converter passed in.
 */
import type {
  BoardPlace,
  SavedItemDocument,
} from "@/lib/rxdb-schema";
import { totalOf, type ToDefault } from "@/lib/saved-items/sort";
import { placeOf, samePlace } from "@/lib/saved-items/place";
import { chainsOf, endOf, MAX_ROUTES, nodesOf, startOf } from "./chain";
import {
  partsOf,
  START_NODE_ID,
  type JourneyMode,
  type RouteNode,
  type RoutePart,
} from "./parts";

export type RouteKind = "booked" | "derived";

/** A line between two consecutive places of a route. */
export type RouteSegment = {
  from: string;
  to: string;
  /** The journey's mode; none for a gap with no journey saved. */
  mode?: JourneyMode;
};

/** One item a route is made of, ready to list. */
export type RouteStep = {
  /** Saved item, accommodation or transport id. */
  id: string;
  icon: JourneyMode | "stay";
  name?: string;
  start?: string;
  end?: string;
  /** Node ids. */
  from?: string;
  to?: string;
  at?: string;
};

export type Route = {
  /** Stable id: "booked", or the joined part keys. */
  key: string;
  kind: RouteKind;
  /** Places visited, in order (node ids). */
  nodes: string[];
  segments: RouteSegment[];
  steps: RouteStep[];
  start?: string;
  end?: string;
  /** Total for the group in the user's currency; undefined when unpriced. */
  cost?: number;
  /** Some item has no price, so the cost is a lower bound. */
  costIsMinimum: boolean;
  cheapest: boolean;
  /** The user's favourite route on this board or trip. */
  favourite?: boolean;
};

type Item = Pick<
  SavedItemDocument,
  | "id"
  | "kind"
  | "status"
  | "name"
  | "platform"
  | "url"
  | "placeId"
  | "price"
  | "currency"
  | "priceBasis"
  | "startDate"
  | "endDate"
  | "flight"
  | "createdAt"
>;

/** The nodes of a board: the start (when set) and its places in order. */
export function boardNodes(
  places: BoardPlace[],
  start?: { name: string; airportCode?: string },
): RouteNode[] {
  const nodes: RouteNode[] = places.map(({ id, name, airportCode }) => ({
    id,
    name,
    airportCode,
  }));
  return start?.name.trim()
    ? [{ id: START_NODE_ID, ...start }, ...nodes]
    : nodes;
}

function segmentsOf(chain: RoutePart[]): RouteSegment[] {
  const segments: RouteSegment[] = [];
  let current: string | undefined;
  for (const part of chain) {
    if (part.type === "journey") {
      if (current !== undefined && current !== part.from) {
        segments.push({ from: current, to: part.from });
      }
      segments.push({ from: part.from, to: part.to, mode: part.mode });
      current = part.to;
    } else {
      if (current !== undefined && current !== part.at) {
        segments.push({ from: current, to: part.at });
      }
      current = part.at;
    }
  }
  return segments;
}

/**
 * The group total of each distinct item, converted. A return flight's two
 * legs are one item, so it counts once.
 */
function costOf(
  itemIds: string[],
  byId: Map<string, Item>,
  toDefault: ToDefault,
  travellers: number,
): Pick<Route, "cost" | "costIsMinimum"> {
  let cost: number | undefined;
  let costIsMinimum = false;
  for (const id of new Set(itemIds)) {
    const item = byId.get(id);
    const total = item && totalOf(item, travellers);
    if (!item || total === undefined) {
      costIsMinimum = true;
      continue;
    }
    cost = (cost ?? 0) + toDefault(total, item.currency!);
  }
  return { cost, costIsMinimum: cost !== undefined && costIsMinimum };
}

function routeOf(
  chain: RoutePart[],
  byId: Map<string, Item>,
  toDefault: ToDefault,
  travellers: number,
): Route {
  const steps: RouteStep[] = chain.map((part) => {
    const item = byId.get(part.itemId)!;
    return part.type === "stay"
      ? { id: part.itemId, icon: "stay", name: item.name, start: part.from, end: part.to, at: part.at }
      : {
          id: part.itemId,
          icon: part.mode,
          name: item.name,
          start: part.depart,
          end: part.arrive,
          from: part.from,
          to: part.to,
        };
  });
  return {
    key: chain.map((part) => part.key).join("|"),
    kind: "derived",
    nodes: nodesOf(chain),
    segments: segmentsOf(chain),
    steps,
    start: startOf(chain[0]),
    end: endOf(chain[chain.length - 1]),
    ...costOf(chain.map((part) => part.itemId), byId, toDefault, travellers),
    cheapest: false,
  };
}

/** Whole cents, so rounding noise doesn't break ties. */
const cents = (amount: number) => Math.round(amount * 100);

/** Marks the cheapest routes (ties included) when two or more have a cost. */
export function markCheapest(routes: Route[]): Route[] {
  const priced = routes.filter((route) => route.cost !== undefined);
  if (priced.length < 2) return routes;
  const min = Math.min(...priced.map((route) => cents(route.cost!)));
  return routes.map((route) =>
    route.cost !== undefined && cents(route.cost) === min
      ? { ...route, cheapest: true }
      : route,
  );
}

/**
 * Marks the route with `key` as the favourite, keeping the order so route
 * colours stay put. Unchanged when no route has that key.
 */
export function withFavourite(routes: Route[], key: string | undefined): Route[] {
  const index = key ? routes.findIndex((route) => route.key === key) : -1;
  if (index < 0) return routes;
  return routes.map((route, i) => (i === index ? { ...route, favourite: true } : route));
}

/** The favourite first, then the rest in their order. */
export function favouriteFirst(routes: Route[]): Route[] {
  const index = routes.findIndex((route) => route.favourite);
  if (index <= 0) return routes;
  return [routes[index], ...routes.slice(0, index), ...routes.slice(index + 1)];
}

/** Most places first, then cheapest (unpriced last), then earliest. */
function compareRoutes(a: Route, b: Route): number {
  if (a.nodes.length !== b.nodes.length) return b.nodes.length - a.nodes.length;
  if (a.cost !== undefined && b.cost !== undefined && cents(a.cost) !== cents(b.cost)) {
    return a.cost - b.cost;
  }
  if ((a.cost === undefined) !== (b.cost === undefined)) {
    return a.cost === undefined ? 1 : -1;
  }
  return (a.start ?? "").localeCompare(b.start ?? "");
}

export type DerivedRoutes = {
  routes: Route[];
  /** Routes found in all, which may be more than are returned. */
  total: number;
  /** The search stopped early, so `total` is a lower bound. */
  capped: boolean;
  /** Flights and trains not on any route (item ids). */
  unrouted: string[];
};

/**
 * The alternative routes through `nodes` made from `items`, best first,
 * at most `MAX_ROUTES`.
 */
export function derivedRoutes<T extends Item>(
  items: T[],
  nodes: RouteNode[],
  {
    toDefault,
    travellers = 1,
    placeIdOf,
  }: {
    toDefault: ToDefault;
    travellers?: number;
    placeIdOf?: (item: T) => string | undefined;
  },
): DerivedRoutes {
  const { parts, unrouted } = partsOf(items, nodes, placeIdOf);
  const { chains, capped } = chainsOf(parts);
  const byId = new Map<string, Item>(items.map((item) => [item.id, item]));
  const routes = chains
    .map((chain) => routeOf(chain, byId, toDefault, travellers))
    .sort(compareRoutes);
  return {
    routes: routes.slice(0, MAX_ROUTES),
    total: routes.length,
    capped,
    unrouted,
  };
}

/**
 * The place an item on a trip belongs to: its board place's stop (by
 * name), else the stop its link or name mentions.
 */
export function tripPlaceIdOf(
  stops: RouteNode[],
  boardPlaceName: (placeId: string) => string | undefined,
) {
  return (item: Pick<Item, "placeId" | "url" | "name">) => {
    const name = item.placeId ? boardPlaceName(item.placeId) : undefined;
    const byName = name
      ? stops.find((stop) => stop.id !== START_NODE_ID && samePlace(stop.name, name))
      : undefined;
    return byName?.id ?? placeOf(item, stops.filter((s) => s.id !== START_NODE_ID));
  };
}

/** A trip's booked accommodation, as far as routes need it. */
export type BookedStay = {
  id: string;
  name: string;
  price: number;
  currency: string;
  checkIn: string;
  checkOut: string;
};

/** A trip's booked transport, as far as routes need it. */
export type BookedJourney = {
  id: string;
  name: string;
  type: JourneyMode;
  price: number;
  currency: string;
  departureDateTime: string;
  arrivalDateTime?: string;
};

/**
 * The booked itinerary: the trip's stops that have bookings, in the order
 * of their first booking, each reached by its booked transport (from the
 * stop before it, or the start), with its booked accommodations. Undefined
 * when nothing is booked.
 */
export function bookedRoute(
  nodes: RouteNode[],
  accommodationsByStop: Record<string, BookedStay[]>,
  transportsByStop: Record<string, BookedJourney[]>,
  toDefault: ToDefault,
): Route | undefined {
  const hasStart = nodes[0]?.id === START_NODE_ID;
  const firstDate = (stopId: string) =>
    [
      ...(accommodationsByStop[stopId] ?? []).map((a) => a.checkIn),
      ...(transportsByStop[stopId] ?? []).map((t) => t.departureDateTime),
    ]
      .filter(Boolean)
      .sort()[0];
  const stops = (hasStart ? nodes.slice(1) : nodes)
    .map((node, index) => ({ node, index, date: firstDate(node.id) }))
    .filter((stop) => stop.date !== undefined)
    // By first booking; the stop order breaks ties.
    .sort((a, b) => a.date!.localeCompare(b.date!) || a.index - b.index)
    .map((stop) => stop.node);
  const steps: RouteStep[] = [];
  const segments: RouteSegment[] = [];
  const visited: string[] = [];
  let cost: number | undefined;
  const add = (price: number, currency: string) => {
    cost = (cost ?? 0) + toDefault(price, currency);
  };

  stops.forEach((stop, index) => {
    const transports = [...(transportsByStop[stop.id] ?? [])].sort((a, b) =>
      a.departureDateTime.localeCompare(b.departureDateTime),
    );
    const previous = index > 0 ? stops[index - 1].id : hasStart ? START_NODE_ID : undefined;
    if (previous !== undefined) {
      if (visited.length === 0) visited.push(previous);
      segments.push({ from: previous, to: stop.id, mode: transports[0]?.type });
    }
    visited.push(stop.id);
    for (const transport of transports) {
      add(transport.price, transport.currency);
      steps.push({
        id: transport.id,
        icon: transport.type,
        name: transport.name,
        start: transport.departureDateTime,
        end: transport.arrivalDateTime,
        from: previous,
        to: stop.id,
      });
    }
    const stays = [...(accommodationsByStop[stop.id] ?? [])].sort((a, b) =>
      a.checkIn.localeCompare(b.checkIn),
    );
    for (const stay of stays) {
      add(stay.price, stay.currency);
      steps.push({
        id: stay.id,
        icon: "stay",
        name: stay.name,
        start: stay.checkIn,
        end: stay.checkOut,
        at: stop.id,
      });
    }
  });
  if (steps.length === 0) return undefined;
  const dates = steps.flatMap((step) => [step.start, step.end]).filter(Boolean) as string[];
  dates.sort();
  return {
    key: "booked",
    kind: "booked",
    nodes: visited,
    segments,
    steps,
    start: dates[0],
    end: dates[dates.length - 1],
    cost,
    costIsMinimum: false,
    cheapest: false,
  };
}
