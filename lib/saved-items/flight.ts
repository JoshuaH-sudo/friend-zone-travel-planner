/**
 * Flight details on a saved link: departure and arrival times in their own
 * time zones, stops, and the duration worked out from them. Pure; never
 * fetches anything.
 */
import type { FlightDetails, FlightLeg } from "@/lib/rxdb-schema";

export type { FlightDetails, FlightLeg };

/** The most stops the form offers; stored counts go up to the schema's 9. */
export const STOP_CHOICES = [0, 1, 2, 3] as const;

const DATE_OR_DATETIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
/** An IATA airport or city code, e.g. "LHR" or "LON". */
const AIRPORT = /^[A-Z]{3}$/;

/** `value` as an airport code ("lhr " -> "LHR"), or undefined. */
export function airportCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.trim().toUpperCase();
  return AIRPORT.test(code) ? code : undefined;
}

/** Whether `zone` is an IANA time zone this browser knows. */
export function isTimeZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone || zone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Minutes `zone` is ahead of UTC at the instant `utcMs`. */
function offsetMinutes(utcMs: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return Math.round((asUtc - utcMs) / 60_000);
}

/**
 * The instant a wall-clock time ("YYYY-MM-DDTHH:MM") in `zone` stands for,
 * in ms since the epoch; undefined for a date without a time or a bad zone.
 */
export function zonedTimeToUtc(
  local: string,
  zone: string,
): number | undefined {
  if (!DATETIME.test(local) || !isTimeZone(zone)) return undefined;
  const [date, time] = local.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  // The offset at the wall time read as UTC can differ from the one at the
  // real instant near a DST change; a second pass settles it.
  const first = wall - offsetMinutes(wall, zone) * 60_000;
  return wall - offsetMinutes(first, zone) * 60_000;
}

/**
 * Minutes from departure to arrival, each read in its own time zone.
 * Undefined unless both times and zones are set; negative when the
 * arrival is before the departure (the times or zones are wrong).
 */
export function legMinutes(leg: FlightLeg): number | undefined {
  if (!leg.depart || !leg.arrive || !leg.departZone || !leg.arriveZone) {
    return undefined;
  }
  const depart = zonedTimeToUtc(leg.depart, leg.departZone);
  const arrive = zonedTimeToUtc(leg.arrive, leg.arriveZone);
  if (depart === undefined || arrive === undefined) return undefined;
  return Math.round((arrive - depart) / 60_000);
}

/** 495 -> { hours: 8, minutes: "15" }, for "8h 15m". */
export function durationParts(minutes: number) {
  return {
    hours: Math.floor(minutes / 60),
    minutes: String(minutes % 60).padStart(2, "0"),
  };
}

/** A leg as kept: bad values left out, undefined when nothing is left. */
function cleanLeg(value: unknown): FlightLeg | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const time = (x: unknown) =>
    typeof x === "string" && DATE_OR_DATETIME.test(x) ? x : undefined;
  const place = (x: unknown) =>
    typeof x === "string" && x.trim() ? x.trim().slice(0, 100) : undefined;
  const leg: FlightLeg = {
    fromPlace: place(v.fromPlace),
    toPlace: place(v.toPlace),
    from: airportCode(v.from),
    to: airportCode(v.to),
    depart: time(v.depart),
    departZone: isTimeZone(v.departZone) ? v.departZone : undefined,
    arrive: time(v.arrive),
    arriveZone: isTimeZone(v.arriveZone) ? v.arriveZone : undefined,
    stops:
      typeof v.stops === "number" &&
      Number.isInteger(v.stops) &&
      v.stops >= 0 &&
      v.stops <= 9
        ? v.stops
        : undefined,
  };
  for (const key of Object.keys(leg) as (keyof FlightLeg)[]) {
    if (leg[key] === undefined) delete leg[key];
  }
  // Zones alone say nothing about the flight.
  return leg.fromPlace ||
    leg.toPlace ||
    leg.from ||
    leg.to ||
    leg.depart ||
    leg.arrive ||
    leg.stops !== undefined
    ? leg
    : undefined;
}

/** Flight details as kept, from anything (e.g. stored JSON). */
export function cleanFlight(value: unknown): FlightDetails | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const outbound = cleanLeg(v.outbound);
  const back = cleanLeg(v.return);
  if (!outbound && !back) return undefined;
  return back
    ? { outbound: outbound ?? {}, return: back }
    : { outbound: outbound! };
}

/**
 * The item's start and end from its flight: the outbound departure, and
 * the return's departure for a round trip or the arrival for one way.
 */
export function flightDates(flight: FlightDetails | undefined): {
  start?: string;
  end?: string;
} {
  if (!flight) return {};
  return {
    start: flight.outbound.depart,
    end: flight.return ? flight.return.depart : flight.outbound.arrive,
  };
}

/**
 * The flight a link saved from a search starts with: the search's places
 * and their airports, leaving on its dates, and coming back the other way
 * for a round trip.
 * Undefined when the search gives nothing to go on.
 */
export function flightFromSearch(
  search: {
    origin?: string;
    destination?: string;
    originCode?: string;
    destinationCode?: string;
    roundTrip?: boolean;
  },
  dates: { checkIn?: string; checkOut?: string } = {},
): FlightDetails | undefined {
  const ends = {
    fromPlace: search.origin,
    from: search.originCode,
    toPlace: search.destination,
    to: search.destinationCode,
  };
  const back = {
    fromPlace: ends.toPlace,
    from: ends.to,
    toPlace: ends.fromPlace,
    to: ends.from,
  };
  return cleanFlight({
    outbound: { ...ends, depart: dates.checkIn },
    return: search.roundTrip ? { ...back, depart: dates.checkOut } : undefined,
  });
}

/** One leg as the form edits it: every field as typed, "" when unset. */
export type LegDraft = Record<
  | "fromPlace"
  | "from"
  | "toPlace"
  | "to"
  | "depart"
  | "departZone"
  | "arrive"
  | "arriveZone"
  | "stops",
  string
>;

export type FlightDraft = {
  outbound: LegDraft;
  return: LegDraft;
  hasReturn: boolean;
};

function legDraft(
  leg: FlightLeg | undefined,
  zones: [string, string],
): LegDraft {
  return {
    fromPlace: leg?.fromPlace ?? "",
    from: leg?.from ?? "",
    toPlace: leg?.toPlace ?? "",
    to: leg?.to ?? "",
    depart: leg?.depart ?? "",
    departZone: leg?.departZone ?? zones[0],
    arrive: leg?.arrive ?? "",
    arriveZone: leg?.arriveZone ?? zones[1],
    stops: leg?.stops?.toString() ?? "",
  };
}

/**
 * The form's starting values. Without flight details the outbound leaves
 * on `start`. An `end` with a time is its arrival (as the older flight form
 * saved it); a bare date is a return leaving that day (the search dates a
 * link was saved with). Unset zones are `zone`; a return's zones default to
 * the outbound's, swapped.
 */
export function flightDraft(
  flight: FlightDetails | undefined,
  zone: string,
  dates: { start?: string; end?: string } = {},
): FlightDraft {
  if (!flight) {
    const blank = legDraft(undefined, [zone, zone]);
    const arrival = dates.end && DATETIME.test(dates.end) ? dates.end : "";
    const back = arrival ? "" : (dates.end ?? "");
    return {
      outbound: { ...blank, depart: dates.start ?? "", arrive: arrival },
      return: { ...blank, depart: back },
      hasReturn: Boolean(back),
    };
  }
  const outbound = legDraft(flight.outbound, [zone, zone]);
  return {
    outbound,
    return: legDraft(flight.return, [outbound.arriveZone, outbound.departZone]),
    hasReturn: Boolean(flight.return),
  };
}

/** The flight to save from the form, or undefined when it is blank. */
export function flightFromDraft(draft: FlightDraft): FlightDetails | undefined {
  const leg = (d: LegDraft) => ({
    ...d,
    stops: d.stops === "" ? undefined : Number(d.stops),
  });
  return cleanFlight({
    outbound: leg(draft.outbound),
    return: draft.hasReturn ? leg(draft.return) : undefined,
  });
}
