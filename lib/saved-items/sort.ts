/**
 * Sections, sort order, cheapest marks and the estimate for a trip's saved
 * items. Pure: prices are converted with the converter passed in.
 */
import type { SavedItemDocument, SavedItemKind } from "@/lib/rxdb-schema";
import { priceBreakdown } from "./price";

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
