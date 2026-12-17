/**
 * Sections, sort order, cheapest marks and the estimate for a trip's saved
 * items. Pure: prices are converted with the converter passed in.
 */
import type {
  BoardDocument,
  BoardPlace,
  SavedItemDocument,
  SavedItemKind,
} from "@/lib/rxdb-schema";
import { priceBreakdown } from "./price";
import { totalsPlaceIdOf } from "./place";

/** Section order on the Research tab. */
export const KIND_ORDER: SavedItemKind[] = [
  "stay",
  "flight",
  "train",
  "activity",
  "link",
  "note",
];

export type ToDefault = (amount: number, currency: string) => number;

type Item = Pick<
  SavedItemDocument,
  | "id"
  | "kind"
  | "status"
  | "price"
  | "currency"
  | "priceBasis"
  | "startDate"
  | "endDate"
  | "createdAt"
>;

/**
 * The item's price for the whole stay or journey, in its own currency: the
 * total when it can be worked out, otherwise the price as entered.
 */
export function totalOf(item: Item, travellers = 1): number | undefined {
  if (item.kind === "note" || item.price === undefined || !item.currency) {
    return undefined;
  }
  const { total } = priceBreakdown(
    {
      price: item.price,
      priceBasis: item.priceBasis,
      checkIn: item.startDate,
      checkOut: item.endDate,
    },
    travellers,
  );
  return total ?? item.price;
}

/** The item's total in the user's currency, or undefined when unpriced. */
export function convertedTotalOf(item: Item, toDefault: ToDefault) {
  const total = totalOf(item);
  return total === undefined ? undefined : toDefault(total, item.currency!);
}

/** Whole cents, so rounding noise doesn't break ties. */
const cents = (amount: number) => Math.round(amount * 100);

export type Section<T extends Item> = {
  kind: SavedItemKind;
  items: Array<{ item: T; amount?: number; cheapest: boolean }>;
};

/**
 * Non-empty sections in `KIND_ORDER`. Items are sorted cheapest first by
 * their total in the user's currency; unpriced items come last in the order
 * they were added. In a section with two or more priced items that are not
 * booked, the cheapest of those (ties included) are marked.
 */
export function sectionsOf<T extends Item>(
  items: T[],
  toDefault: ToDefault,
): Section<T>[] {
  return KIND_ORDER.flatMap((kind) => {
    const rows = items
      .filter((item) => item.kind === kind)
      .map((item) => ({ item, amount: convertedTotalOf(item, toDefault) }))
      .sort((a, b) => {
        if (a.amount !== undefined && b.amount !== undefined) {
          const diff = cents(a.amount) - cents(b.amount);
          if (diff !== 0) return diff;
        } else if (a.amount !== undefined || b.amount !== undefined) {
          return a.amount === undefined ? 1 : -1;
        }
        return a.item.createdAt - b.item.createdAt || a.item.id.localeCompare(b.item.id);
      });
    if (rows.length === 0) return [];

    const candidates = rows
      .filter((r) => r.amount !== undefined && r.item.status !== "booked")
      .map((r) => cents(r.amount!));
    const best = candidates.length >= 2 ? Math.min(...candidates) : undefined;

    return [
      {
        kind,
        items: rows.map((r) => ({
          ...r,
          cheapest:
            best !== undefined &&
            r.item.status !== "booked" &&
            r.amount !== undefined &&
            cents(r.amount) === best,
        })),
      },
    ];
  });
}

export type Estimate = {
  /** For the whole group, in the user's currency. */
  total: number;
  perPerson: number;
  /** The items the total is made of. */
  ids: string[];
};

/**
 * For each kind, the cheapest shortlisted item, plus every booked item, in
 * the user's currency. Unpriced items and notes are left out.
 */
export function estimateOf(
  items: Item[],
  toDefault: ToDefault,
  travellers = 1,
): Estimate {
  const ids: string[] = [];
  let total = 0;
  for (const kind of KIND_ORDER) {
    let cheapest: { id: string; amount: number } | undefined;
    for (const item of items) {
      if (item.kind !== kind) continue;
      const amount = convertedTotalOf(item, toDefault);
      if (amount === undefined) continue;
      if (item.status === "booked") {
        ids.push(item.id);
        total += amount;
      } else if (
        item.status === "shortlisted" &&
        (!cheapest || cents(amount) < cents(cheapest.amount))
      ) {
        cheapest = { id: item.id, amount };
      }
    }
    if (cheapest) {
      ids.push(cheapest.id);
      total += cheapest.amount;
    }
  }
  return { total, perPerson: total / Math.max(1, travellers), ids };
}

// ---------------------------------------------------------------------------
// Places on a board
// ---------------------------------------------------------------------------

type BoardDetails = Pick<BoardDocument, "travellers">;

export type PlaceSummary = {
  /** Cheapest way there and back, per person, in the user's currency. */
  flights?: {
    there: number;
    back: number;
    total: number;
    /** No way to tell there from back: the cheapest one way, twice. */
    oneWayTwice: boolean;
  };
  /** Cheapest stay per night for the whole group. */
  stayPerNight?: number;
  /** Shortlisted and booked activities, per person. */
  activities?: number;
  /** Estimate per person, when any part is known. */
  estimate?: number;
  /**
   * What the stay part needs but doesn't have: check-in and check-out dates
   * on the stays, or travellers on the board.
   */
  missing: ("dates" | "travellers")[];
  count: number;
};

const isChosen = (item: Item) =>
  item.status === "shortlisted" || item.status === "booked";

/** Chosen items when any of them are priced, all priced items otherwise. */
function preferred<T extends { item: Item }>(rows: T[]): T[] {
  const chosen = rows.filter((r) => isChosen(r.item));
  return chosen.length > 0 ? chosen : rows;
}

/** Price per person, in the user's currency. */
function perPersonOf(item: Item, toDefault: ToDefault, travellers: number) {
  if (item.price === undefined || !item.currency) return undefined;
  const amount = toDefault(item.price, item.currency);
  return item.priceBasis === "total" ? amount / travellers : amount;
}

/** A stay's price per night, in the user's currency. */
function perNightOf(item: Item, toDefault: ToDefault) {
  if (item.price === undefined || !item.currency) return undefined;
  const { perNight } = priceBreakdown({
    price: item.price,
    priceBasis: item.priceBasis,
    checkIn: item.startDate,
    checkOut: item.endDate,
  });
  return perNight === undefined ? undefined : toDefault(perNight, item.currency);
}

/**
 * A stay's price for the whole group over its own check-in to check-out
 * nights, in the user's currency.
 */
function stayTotalOf(item: Item, toDefault: ToDefault, travellers: number) {
  if (item.price === undefined || !item.currency) return undefined;
  const { total } = priceBreakdown(
    {
      price: item.price,
      priceBasis: item.priceBasis,
      checkIn: item.startDate,
      checkOut: item.endDate,
    },
    travellers,
  );
  return total === undefined ? undefined : toDefault(total, item.currency);
}

const min = (values: number[]) =>
  values.length ? Math.min(...values) : undefined;

/**
 * Cheapest there and back from priced flights and trains. Dated ones are
 * split at the longest gap between departures: those before it go there,
 * the rest come back. Undated ones could be either. When nothing can be
 * split (one journey, or all on one day) the cheapest is taken twice.
 */
function journeysOf(rows: Array<{ item: Item; amount: number }>) {
  if (rows.length === 0) return undefined;
  const dated = rows
    .filter((r) => r.item.startDate)
    .sort((a, b) => a.item.startDate!.localeCompare(b.item.startDate!));
  const undated = rows.filter((r) => !r.item.startDate);
  const days = new Set(dated.map((r) => r.item.startDate!.slice(0, 10)));

  if (days.size >= 2) {
    const time = (r: { item: Item }) => new Date(r.item.startDate!).getTime();
    let split = 1;
    let widest = -Infinity;
    for (let i = 1; i < dated.length; i++) {
      const gap = time(dated[i]) - time(dated[i - 1]);
      if (gap > widest) {
        widest = gap;
        split = i;
      }
    }
    const there = min([...dated.slice(0, split), ...undated].map((r) => r.amount))!;
    const back = min([...dated.slice(split), ...undated].map((r) => r.amount))!;
    return { there, back, total: there + back, oneWayTwice: false };
  }
  const cheapest = min(rows.map((r) => r.amount))!;
  return {
    there: cheapest,
    back: cheapest,
    total: cheapest * 2,
    oneWayTwice: true,
  };
}

/**
 * Figures for one place on a board, per person in the user's currency:
 * cheapest journey there and back, plus the cheapest stay for its own
 * check-in to check-out nights split between the board's travellers, plus
 * every shortlisted or booked activity. Journeys and stays use shortlisted
 * or booked items when the place has any priced ones, and all priced items
 * otherwise. Stays without dates, or a board without travellers, leave the
 * stay part out.
 */
export function placeSummaryOf(
  items: Item[],
  board: BoardDetails,
  toDefault: ToDefault,
): PlaceSummary {
  const travellers = board.travellers ?? 1;

  const journeys = items
    .filter((i) => i.kind === "flight" || i.kind === "train")
    .map((item) => ({ item, amount: perPersonOf(item, toDefault, travellers) }))
    .filter((r): r is { item: Item; amount: number } => r.amount !== undefined);
  const flights = journeysOf(preferred(journeys));

  const stays = items
    .filter((i) => i.kind === "stay")
    .map((item) => ({ item, amount: perNightOf(item, toDefault) }))
    .filter((r): r is { item: Item; amount: number } => r.amount !== undefined);
  const stayPerNight = min(preferred(stays).map((r) => r.amount));
  const stayTotals = items
    .filter((i) => i.kind === "stay")
    .map((item) => ({ item, amount: stayTotalOf(item, toDefault, travellers) }))
    .filter((r): r is { item: Item; amount: number } => r.amount !== undefined);
  const stayTotal = min(preferred(stayTotals).map((r) => r.amount));

  const chosenActivities = items
    .filter((i) => i.kind === "activity" && isChosen(i))
    .map((i) => perPersonOf(i, toDefault, travellers))
    .filter((a): a is number => a !== undefined);
  const activities = chosenActivities.length
    ? chosenActivities.reduce((a, b) => a + b, 0)
    : undefined;

  const missing: PlaceSummary["missing"] = [];
  if (stayPerNight !== undefined || stayTotal !== undefined) {
    if (stayTotal === undefined) missing.push("dates");
    if (!board.travellers) missing.push("travellers");
  }
  const stayPart =
    stayTotal !== undefined && missing.length === 0
      ? stayTotal / board.travellers!
      : undefined;

  const parts = [flights?.total, stayPart, activities].filter(
    (p): p is number => p !== undefined,
  );
  return {
    flights,
    stayPerNight,
    activities,
    estimate: parts.length ? parts.reduce((a, b) => a + b, 0) : undefined,
    missing,
    count: items.length,
  };
}

export type PlaceComparison = {
  place: BoardPlace;
  summary: PlaceSummary;
  /** Lowest estimate, ties included; only with two or more estimates. */
  cheapest: boolean;
};

/** One summary per place, in place order, with the cheapest marked. */
export function compareOf(
  board: BoardDetails & Pick<BoardDocument, "places">,
  items: Array<Item & Pick<SavedItemDocument, "placeId" | "flight">>,
  toDefault: ToDefault,
): PlaceComparison[] {
  const rows = board.places.map((place) => ({
    place,
    summary: placeSummaryOf(
      // A flight counts for the place it goes to.
      items.filter((i) => totalsPlaceIdOf(i, board.places) === place.id),
      board,
      toDefault,
    ),
  }));
  const estimates = rows
    .map((r) => r.summary.estimate)
    .filter((e): e is number => e !== undefined)
    .map(cents);
  const best = estimates.length >= 2 ? Math.min(...estimates) : undefined;
  return rows.map((r) => ({
    ...r,
    cheapest:
      best !== undefined &&
      r.summary.estimate !== undefined &&
      cents(r.summary.estimate) === best,
  }));
}
