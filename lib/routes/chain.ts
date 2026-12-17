/**
 * Joining route parts into chains: the alternative routes through a board's
 * or trip's places. Pure.
 */
import type { RoutePart } from "./parts";

/** How many days after one part ends the next may start. */
export const FOLLOW_TOLERANCE_DAYS = 1;

/** At most this many chains are returned. */
export const MAX_ROUTES = 50;

/** The search stops after this many complete chains. */
const MAX_CHAINS_SEARCHED = 2000;

const day = (value: string) => value.slice(0, 10);

function dayNumber(value: string): number {
  const [y, m, d] = day(value).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

export const startOf = (part: RoutePart) =>
  part.type === "stay" ? part.from : part.depart;

export const endOf = (part: RoutePart) =>
  part.type === "stay" ? part.to : (part.arrive ?? part.depart);

export const startNodeOf = (part: RoutePart) =>
  part.type === "stay" ? part.at : part.from;

export const endNodeOf = (part: RoutePart) =>
  part.type === "stay" ? part.at : part.to;

/**
 * Whether `b` can come straight after `a`, by place and date only: `b`
 * starts where `a` ends (or both are stays, in any places), on the day `a`
 * ends or up to `FOLLOW_TOLERANCE_DAYS` later. Chaining adds more rules;
 * see `canAppend`.
 */
export function canFollow(a: RoutePart, b: RoutePart): boolean {
  const samePlace = endNodeOf(a) === startNodeOf(b);
  if (!samePlace && !(a.type === "stay" && b.type === "stay")) return false;
  const gap = dayNumber(startOf(b)) - dayNumber(endOf(a));
  return gap >= 0 && gap <= FOLLOW_TOLERANCE_DAYS;
}

/** The places a chain visits, in order, with consecutive repeats merged. */
export function nodesOf(chain: RoutePart[]): string[] {
  const nodes: string[] = [];
  const visit = (node: string) => {
    if (nodes[nodes.length - 1] !== node) nodes.push(node);
  };
  for (const part of chain) {
    visit(startNodeOf(part));
    visit(endNodeOf(part));
  }
  return nodes;
}

type Context = {
  /** Return leg key → outbound leg key, for items with both. */
  outboundOf: Map<string, string>;
  returnLeg: (key: string) => (RoutePart & { type: "journey" }) | undefined;
  journeys: RoutePart[];
};

/** Whether the chain is a round trip that is back at its first place. */
function isClosed(nodes: string[]): boolean {
  return nodes.length > 1 && nodes[nodes.length - 1] === nodes[0];
}

/**
 * Whether `next` may be added to the end of `chain` (whose places are
 * `nodes`): it follows the last part, visits no place twice except to end
 * where the chain began, and keeps a return flight's legs together.
 */
function canAppend(
  chain: RoutePart[],
  nodes: string[],
  keys: Set<string>,
  next: RoutePart,
  ctx: Context,
): boolean {
  if (keys.has(next.key)) return false;
  if (isClosed(nodes)) return false;
  const last = chain[chain.length - 1];
  if (!canFollow(last, next)) return false;

  if (last.type === "stay" && next.type === "stay") {
    // Two stays in one place are alternatives, not one visit.
    if (last.at === next.at) return false;
    // A gap with no journey only where no saved journey fills it.
    if (
      ctx.journeys.some(
        (journey) => canFollow(last, journey) && canFollow(journey, next),
      )
    ) {
      return false;
    }
  }

  // A return leg needs its outbound leg earlier in the chain.
  const outbound = ctx.outboundOf.get(next.key);
  if (outbound && !keys.has(outbound)) return false;

  // Once a return flight's outbound leg is taken, the way out of the
  // return's departure place must be that return leg: no other journey,
  // and no jump to a stay elsewhere.
  const here = endNodeOf(last);
  const leaves =
    next.type === "journey" ? next.from : next.at !== here ? here : undefined;
  if (leaves !== undefined) {
    for (const part of chain) {
      if (
        part.type === "journey" &&
        part.returnKey &&
        part.returnKey !== next.key &&
        !keys.has(part.returnKey)
      ) {
        const back = ctx.returnLeg(part.returnKey);
        if (back && back.from === leaves) return false;
      }
    }
  }

  const arrival = endNodeOf(next);
  if (arrival === nodes[nodes.length - 1]) return true;
  // Stays in a row may jump to another place (a gap with no journey).
  return !nodes.includes(arrival) || (arrival === nodes[0] && nodes.length > 1);
}

/** Whether a whole chain could have been built part by part. */
function isValid(chain: RoutePart[], ctx: Context): boolean {
  const keys = new Set([chain[0].key]);
  if (ctx.outboundOf.has(chain[0].key)) return false;
  for (let i = 1; i < chain.length; i++) {
    const head = chain.slice(0, i);
    if (!canAppend(head, nodesOf(head), keys, chain[i], ctx)) return false;
    keys.add(chain[i].key);
  }
  return true;
}

export type ChainsResult = {
  chains: RoutePart[][];
  /** The search stopped early, so there may be more chains. */
  capped: boolean;
};

/**
 * Every chain of parts that cannot be extended at either end, in no
 * particular order. The search is bounded; see `MAX_CHAINS_SEARCHED`.
 */
export function chainsOf(parts: RoutePart[]): ChainsResult {
  const byKey = new Map(parts.map((part) => [part.key, part]));
  const outboundOf = new Map<string, string>();
  for (const part of parts) {
    if (part.type === "journey" && part.returnKey && byKey.has(part.returnKey)) {
      outboundOf.set(part.returnKey, part.key);
    }
  }
  const ctx: Context = {
    outboundOf,
    returnLeg: (key) => {
      const part = byKey.get(key);
      return part?.type === "journey" ? part : undefined;
    },
    journeys: parts.filter((part) => part.type === "journey"),
  };

  const sorted = [...parts].sort((a, b) =>
    startOf(a) < startOf(b) ? -1 : startOf(a) > startOf(b) ? 1 : 0,
  );
  const chains: RoutePart[][] = [];
  let searched = 0;

  const extend = (chain: RoutePart[], nodes: string[], keys: Set<string>) => {
    if (searched >= MAX_CHAINS_SEARCHED) return;
    const nexts = sorted.filter((next) =>
      canAppend(chain, nodes, keys, next, ctx),
    );
    if (nexts.length === 0) {
      searched += 1;
      const extendable = sorted.some(
        (prev) => !keys.has(prev.key) && isValid([prev, ...chain], ctx),
      );
      if (!extendable) chains.push(chain);
      return;
    }
    for (const next of nexts) {
      const nextNodes = nodesOf([...chain, next]);
      extend([...chain, next], nextNodes, new Set([...keys, next.key]));
    }
  };

  for (const first of sorted) {
    if (outboundOf.has(first.key)) continue;
    extend([first], nodesOf([first]), new Set([first.key]));
  }
  return { chains, capped: searched >= MAX_CHAINS_SEARCHED };
}
