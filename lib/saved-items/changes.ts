/**
 * The rules for turning edited values into changes to a saved item, shared
 * by the edit form and the board panel's in-place fields. Pure; never
 * fetches anything.
 */
import type {
  BoardPlace,
  FlightDetails,
  SavedItemDocument,
  SavedItemKind,
  SavedItemPriceBasis,
} from "@/lib/rxdb-schema";
import { flightDates, flightDraft, flightFromDraft } from "./flight";
import { flightPlaceId } from "./place";

/** The fields an edit changes; undefined clears a field. */
export type SavedItemChanges = Pick<
  SavedItemDocument,
  | "kind"
  | "name"
  | "notes"
  | "price"
  | "currency"
  | "priceBasis"
  | "startDate"
  | "endDate"
  | "boardId"
  | "placeId"
  | "placePinned"
  | "flight"
>;

/** The kinds a link can be; notes stay notes. */
export const LINK_KINDS: Exclude<SavedItemKind, "note">[] = [
  "stay",
  "flight",
  "train",
  "activity",
  "link",
];

/** Price bases offered for a kind: per night for stays, else per person. */
export function basesFor(kind: SavedItemKind): SavedItemPriceBasis[] {
  return kind === "stay" ? ["night", "total"] : ["person", "total"];
}

/** `basis` when the kind offers it, else the kind's first basis. */
export function basisFor<B extends SavedItemPriceBasis | undefined>(
  kind: SavedItemKind,
  basis: B,
): B | SavedItemPriceBasis {
  return basis && !basesFor(kind).includes(basis) ? basesFor(kind)[0] : basis;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Dates in the shape the kind's pickers use. */
export function datesFor(kind: SavedItemKind, start: string, end: string) {
  if (kind === "flight" || kind === "train") {
    const withTime = (v: string) => (DATE_ONLY.test(v) ? `${v}T12:00` : v);
    return { start: start && withTime(start), end: end && withTime(end) };
  }
  if (kind === "activity") return { start: start.slice(0, 10), end: "" };
  if (kind === "stay") {
    return { start: start.slice(0, 10), end: end.slice(0, 10) };
  }
  return { start: "", end: "" };
}

/** Trimmed text, or undefined when blank. */
export const text = (value: string) => value.trim() || undefined;

/**
 * A typed price rounded to cents, with its currency and basis; no price
 * (blank, negative or not a number) clears all three.
 */
export function priceChanges(
  amount: string,
  currency: string,
  basis: SavedItemPriceBasis,
  defaultCurrency: string,
): Pick<SavedItemChanges, "price" | "currency" | "priceBasis"> {
  const number = amount.trim() ? Number(amount) : NaN;
  const price =
    Number.isFinite(number) && number >= 0
      ? Math.round(number * 100) / 100
      : undefined;
  return {
    price,
    currency: price !== undefined ? currency || defaultCurrency : undefined,
    priceBasis: price !== undefined ? basis : undefined,
  };
}

/**
 * Start and end for a kind other than a flight: a stay's check-out has to
 * be after check-in, a train's arrival after departure; activities have no
 * end.
 */
export function dateChanges(
  kind: SavedItemKind,
  start: string,
  end: string,
): Pick<SavedItemChanges, "startDate" | "endDate"> {
  const after = end && (!start || end > start) ? end : undefined;
  return {
    startDate: text(start),
    endDate: kind === "activity" ? undefined : after,
  };
}

/**
 * A flight with its dates from the legs. With no place chosen, it goes
 * under the board place it flies to.
 */
export function flightChanges(
  flight: FlightDetails | undefined,
  item: Pick<SavedItemDocument, "placeId" | "placePinned">,
  places: BoardPlace[] | undefined,
): Pick<SavedItemChanges, "flight" | "startDate" | "endDate" | "placeId"> {
  const dates = flightDates(flight);
  const changes: Pick<
    SavedItemChanges,
    "flight" | "startDate" | "endDate" | "placeId"
  > = { flight, startDate: dates.start, endDate: dates.end };
  if (places && !item.placeId && !item.placePinned) {
    changes.placeId = flightPlaceId(flight, places);
  }
  return changes;
}

/**
 * Changes for switching an item to another kind: dates are converted to the
 * new kind's shape, the price basis kept when the kind offers it, and a
 * new flight starts from the old dates (or the flight is dropped).
 */
export function kindChanges(
  item: Pick<
    SavedItemDocument,
    "kind" | "startDate" | "endDate" | "priceBasis" | "placeId" | "placePinned"
  >,
  kind: Exclude<SavedItemKind, "note">,
  timezone: string,
  places?: BoardPlace[],
): Partial<SavedItemChanges> {
  const dates = datesFor(kind, item.startDate ?? "", item.endDate ?? "");
  const priceBasis = basisFor(kind, item.priceBasis);
  if (kind === "flight") {
    // As in the edit form, the flight starts from the dates in the old
    // kind's shape: a stay's check-out becomes the return flight.
    const old = datesFor(item.kind, item.startDate ?? "", item.endDate ?? "");
    const flight = flightFromDraft(
      flightDraft(undefined, timezone, { start: old.start, end: old.end }),
    );
    return { kind, priceBasis, ...flightChanges(flight, item, places) };
  }
  return { kind, priceBasis, flight: undefined, ...dateChanges(kind, dates.start, dates.end) };
}
