/**
 * What a saved link can put back into the travel search form: the
 * details it kept when it was saved. Pure; never reads the link's URL.
 */
import type { FlightDetails, SavedItemKind } from "@/lib/rxdb-schema";

/** The search form's tabs. */
export type PrefillTab = "stays" | "flights" | "trains";

/** Form fields to set; an unset field keeps its current value. */
export type SearchPrefill = {
  kind?: PrefillTab;
  destination?: string;
  origin?: string;
  originCode?: string;
  destinationCode?: string;
  tripType?: "return" | "oneWay";
  /** "YYYY-MM-DD", "" for a side the link does not have. */
  dates?: { checkIn: string; checkOut: string };
};

/** The parts of a saved link a prefill is made from. */
export type PrefillSource = {
  kind: SavedItemKind;
  destination?: string;
  checkIn?: string;
  checkOut?: string;
  flight?: FlightDetails;
};

const TABS: Partial<Record<SavedItemKind, PrefillTab>> = {
  stay: "stays",
  flight: "flights",
  train: "trains",
};

const DAY = /^\d{4}-\d{2}-\d{2}/;

/** The day of a date or date-time, or "" when there is none. */
const day = (value?: string) => (value && DAY.test(value) ? value.slice(0, 10) : "");

const text = (value?: string) => value?.trim() || undefined;

/** An airport code as the form takes it, or undefined when blank. */
const code = (value?: string) => text(value)?.toUpperCase();

/**
 * The form values a saved link holds. A flight gives its outbound places
 * and airports, a return trip when it has a return leg, and the outbound
 * and return departure days as its dates. `fallbackDestination` is used
 * when the link has no destination, e.g. the board place it is filed under.
 */
export function prefillFromLink(
  link: PrefillSource,
  fallbackDestination?: string,
): SearchPrefill {
  const prefill: SearchPrefill = { kind: TABS[link.kind] };
  const flight = link.kind === "flight" ? link.flight : undefined;

  let checkIn = day(link.checkIn);
  let checkOut = day(link.checkOut);
  if (flight) {
    const outbound = flight.outbound;
    prefill.origin = text(outbound.fromPlace);
    prefill.originCode = code(outbound.from);
    prefill.destinationCode = code(outbound.to);
    prefill.destination = text(outbound.toPlace);
    prefill.tripType = flight.return ? "return" : "oneWay";
    // A one-way flight's check-out is its arrival, not a return date.
    checkIn = day(outbound.depart) || checkIn;
    checkOut = flight.return ? day(flight.return.depart) : "";
  }
  prefill.destination ??=
    text(link.destination) ?? text(fallbackDestination);

  // A check-out on or before check-in is not a range the form can take.
  if (checkIn && checkOut && checkOut <= checkIn) checkOut = "";
  if (checkIn || checkOut) prefill.dates = { checkIn, checkOut };

  for (const key of Object.keys(prefill) as (keyof SearchPrefill)[]) {
    if (prefill[key] === undefined) delete prefill[key];
  }
  return prefill;
}

/** Whether a prefill has anything for the form besides the tab. */
export function isEmptyPrefill(prefill: SearchPrefill): boolean {
  return Object.keys(prefill).every((key) => key === "kind");
}
