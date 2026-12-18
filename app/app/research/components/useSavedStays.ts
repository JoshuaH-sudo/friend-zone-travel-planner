"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { nanoid } from "nanoid";
import { parseStayUrl } from "@/lib/saved-stays/extract-url";
import { platformOf } from "@/lib/saved-stays/platform";
import { kindOf } from "@/lib/saved-items/kind";
import {
  cleanFlight,
  flightFromSearch,
  type FlightDetails,
} from "@/lib/saved-items/flight";
import type { SearchPlaces } from "./SearchDatesContext";
import type { SavedItemKind } from "@/lib/rxdb-schema";
import { nightsOf, priceBreakdown } from "@/lib/saved-items/price";

export { parseStayUrl, nightsOf, priceBreakdown };

const STORAGE_KEY = "fzt-saved-stays";

/** What a saved link is, from its host or picked by hand. */
export type LinkKind = Exclude<SavedItemKind, "note">;

/** The types a link can be set to, in the order the edit form offers. */
export const LINK_KINDS: readonly LinkKind[] = [
  "stay",
  "flight",
  "train",
  "activity",
  "link",
];

const linkKind = (value: unknown): LinkKind | undefined =>
  LINK_KINDS.find((kind) => kind === value);

/**
 * Whether a saved link is priced by the night. Links from sites we don't
 * know are likely small stays, so only flights, trains and activities
 * lose the nights and per-night price.
 */
export function isStayLike(stay: Pick<SavedStay, "kind">): boolean {
  return stay.kind === "stay" || stay.kind === "link";
}

export type SavedStay = {
  id: string;
  /** The link as pasted. */
  url: string;
  /** Stay, flight, train, activity or plain link. */
  kind: LinkKind;
  /** Set when `kind` was picked by hand; otherwise it is guessed on load. */
  kindPicked?: true;
  /** Platform it is grouped under, e.g. "Airbnb", or the host name. */
  platform: string;
  name?: string;
  /** Price as entered, in `currency`. */
  price?: number;
  /** ISO 4217 code the price was entered in, e.g. "EUR". */
  currency?: string;
  /** Whether `price` is per night or for the whole stay. */
  priceBasis?: PriceBasis;
  /** "YYYY-MM-DD"; start as the search form's dates when added. */
  checkIn?: string;
  checkOut?: string;
  notes?: string;
  /** The place searched for when it was saved, e.g. "Lisbon". */
  destination?: string;
  /**
   * Flights only: airports, times, zones and stops; check-in and -out are
   * its days.
   */
  flight?: FlightDetails;
};

export type PriceBasis = "night" | "total";

export type StayDetails = Pick<
  SavedStay,
  | "name"
  | "price"
  | "currency"
  | "priceBasis"
  | "checkIn"
  | "checkOut"
  | "notes"
  | "destination"
  | "flight"
> & {
  /** A type picked by hand, when the guess from the host was wrong. */
  kind?: LinkKind;
};

export type StayGroup = { platform: string; stays: SavedStay[] };

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const amount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;

const date = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : undefined;

/**
 * Details from the edit form as they are kept: blank text and bad numbers
 * or dates left out, and no currency or basis without a price.
 */
export function cleanStayDetails(details: StayDetails): StayDetails {
  const price = amount(details.price);
  return {
    kind: linkKind(details.kind),
    name: text(details.name),
    price,
    currency: price !== undefined ? text(details.currency) : undefined,
    priceBasis:
      price !== undefined
        ? details.priceBasis === "total"
          ? "total"
          : "night"
        : undefined,
    checkIn: date(details.checkIn),
    checkOut: date(details.checkOut),
    notes: text(details.notes),
    destination: text(details.destination)?.slice(0, 100),
    flight: cleanFlight(details.flight),
  };
}

const SYMBOLS: Record<string, string> = { "€": "EUR", $: "USD", "£": "GBP" };

/**
 * Older saves kept the price as free text, e.g. "€95 / night". Read the
 * amount and currency out of it where possible; otherwise keep the text.
 */
function legacyPrice(value: unknown): Pick<
  SavedStay,
  "price" | "currency" | "priceBasis"
> & {
  leftover?: string;
} {
  const raw = text(value);
  if (!raw) return {};
  const number = raw.match(/\d[\d.,]*/)?.[0].replace(/,(?=\d{3}\b)/g, "");
  const code =
    raw.match(/\b[A-Z]{3}\b/)?.[0] ??
    Object.entries(SYMBOLS).find(([symbol]) => raw.includes(symbol))?.[1];
  const price = number ? Number(number.replace(",", ".")) : NaN;
  return Number.isFinite(price) && code
    ? {
        price,
        currency: code,
        priceBasis: /total|gesamt/i.test(raw) ? "total" : "night",
      }
    : { leftover: raw };
}

/**
 * A new saved link with the search's dates and destination. A flight also
 * takes the search's airports, leaving on its dates (and back on the
 * check-out date for a round trip); its days then come from the flight.
 */
export function newSavedStay(
  url: string,
  dates: Pick<SavedStay, "checkIn" | "checkOut"> = {},
  places?: SearchPlaces,
): SavedStay {
  const kind = kindOf(url);
  const checkIn = date(dates.checkIn);
  const checkOut = date(dates.checkOut);
  const flight =
    kind === "flight" && places
      ? flightFromSearch(places, { checkIn, checkOut })
      : undefined;
  const stay: SavedStay = {
    id: nanoid(),
    url,
    kind,
    platform: platformOf(url),
    checkIn: flight ? flight.outbound.depart : checkIn,
    checkOut: flight ? flight.return?.depart : checkOut,
    destination: text(places?.destination)?.slice(0, 100),
    flight,
  };
  for (const key of Object.keys(stay) as (keyof SavedStay)[]) {
    if (stay[key] === undefined) delete stay[key];
  }
  return stay;
}

/** The saved stays as last stored. */
export function loadSavedStays(): SavedStay[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((s): SavedStay[] => {
      const url = typeof s?.url === "string" ? parseStayUrl(s.url) : null;
      if (typeof s?.id !== "string" || !url) return [];
      const legacy =
        typeof s.price === "string" ? legacyPrice(s.price) : undefined;
      const currency = text(s.currency) ?? legacy?.currency;
      const price = amount(s.price) ?? legacy?.price;
      // Older saves kept an address and free-text price; unreadable ones
      // become notes.
      const notes = [text(s.notes) ?? text(s.address), legacy?.leftover]
        .filter(Boolean)
        .join("\n");
      return [
        {
          id: s.id,
          url,
          // A type picked by hand is kept; others are guessed again, so
          // better guesses reach older saves.
          ...(s.kindPicked === true && linkKind(s.kind)
            ? { kind: linkKind(s.kind)!, kindPicked: true as const }
            : { kind: kindOf(url) }),
          platform: platformOf(url),
          name: text(s.name),
          price: price !== undefined && currency ? price : undefined,
          currency: price !== undefined && currency ? currency : undefined,
          priceBasis:
            price !== undefined && currency
              ? s.priceBasis === "total" || s.priceBasis === "night"
                ? s.priceBasis
                : (legacy?.priceBasis ?? "night")
              : undefined,
          checkIn: date(s.checkIn),
          checkOut: date(s.checkOut),
          notes: notes || undefined,
          destination: text(s.destination)?.slice(0, 100),
          flight: cleanFlight(s.flight),
        },
      ];
    });
  } catch {
    return [];
  }
}

/**
 * Group stays by type, in the edit form's order (stays first). The stays
 * in each group keep list order (newest first).
 */
export function groupByKind(
  stays: SavedStay[],
): { kind: LinkKind; stays: SavedStay[] }[] {
  return LINK_KINDS.map((kind) => ({
    kind,
    stays: stays.filter((stay) => stay.kind === kind),
  })).filter((group) => group.stays.length > 0);
}

/**
 * Group stays by platform. Groups and the stays in them keep list order
 * (newest first), so the platform added to most recently comes first.
 */
export function groupByPlatform(stays: SavedStay[]): StayGroup[] {
  const groups = new Map<string, SavedStay[]>();
  for (const stay of stays) {
    groups.set(stay.platform, [...(groups.get(stay.platform) ?? []), stay]);
  }
  return [...groups].map(([platform, items]) => ({ platform, stays: items }));
}

/** Saved accommodation links, kept in localStorage. Nothing is fetched. */
export function useSavedStays() {
  const [stays, setStays] = useState<SavedStay[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStays(loadSavedStays());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stays));
    } catch {
      // Storage full or unavailable: the list still works for this visit.
    }
  }, [stays, loaded]);

  /**
   * Add a link, starting with the given dates and places (the search
   * form's); returns "added", "invalid" or "duplicate".
   */
  const add = useCallback(
    (
      input: string,
      dates: Pick<SavedStay, "checkIn" | "checkOut"> = {},
      places?: SearchPlaces,
    ): "added" | "invalid" | "duplicate" => {
      const url = parseStayUrl(input);
      if (!url) return "invalid";
      if (stays.some((stay) => stay.url === url)) return "duplicate";
      setStays((current) => [newSavedStay(url, dates, places), ...current]);
      return "added";
    },
    [stays],
  );

  // Destinations to group by, once any link has one.
  const destinations = useMemo(() => {
    const names = [
      ...new Set(stays.flatMap((s) => (s.destination ? [s.destination] : []))),
    ];
    return names.length > 0
      ? names.map((name) => ({ key: name, name }))
      : undefined;
  }, [stays]);

  const edit = useCallback((id: string, details: StayDetails) => {
    const cleaned = cleanStayDetails(details);
    setStays((current) =>
      current.map((stay) =>
        stay.id === id
          ? {
              ...stay,
              ...cleaned,
              ...(cleaned.kind && cleaned.kind !== stay.kind
                ? { kind: cleaned.kind, kindPicked: true as const }
                : { kind: stay.kind }),
            }
          : stay,
      ),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setStays((current) => current.filter((stay) => stay.id !== id));
  }, []);

  return {
    stays,
    add,
    edit,
    remove,
    destinations,
    destinationOf: destinations
      ? (stay: SavedStay) => (stay.destination ? [stay.destination] : [])
      : undefined,
  };
}

/** A candidate date range to compare stays by. */
export type DateRange = { id: string; checkIn: string; checkOut: string };

export type DateGroup = {
  /** "checkIn|checkOut", either part "" when not set; "none" for no dates. */
  key: string;
  checkIn?: string;
  checkOut?: string;
  stays: SavedStay[];
};

/**
 * One group per distinct date range among the stays, earliest first, then
 * the stays without dates. Groups keep list order (newest first).
 */
export function groupByDates(stays: SavedStay[]): DateGroup[] {
  const groups = new Map<string, DateGroup>();
  for (const stay of stays) {
    const key =
      stay.checkIn || stay.checkOut
        ? `${stay.checkIn ?? ""}|${stay.checkOut ?? ""}`
        : "none";
    const group = groups.get(key) ?? {
      key,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      stays: [],
    };
    group.stays.push(stay);
    groups.set(key, group);
  }
  // YYYY-MM-DD compares correctly as text; a range without check-in sorts
  // by its check-out.
  const start = (g: DateGroup) => g.checkIn ?? g.checkOut ?? "";
  return [...groups.values()].sort((a, b) => {
    if (a.key === "none" || b.key === "none") {
      return a.key === "none" ? (b.key === "none" ? 0 : 1) : -1;
    }
    return (
      start(a).localeCompare(start(b)) ||
      (a.checkOut ?? "").localeCompare(b.checkOut ?? "")
    );
  });
}

/** The cheapest of some prices, and whether it was converted. */
export type CheapestPrice = { amount: number; approx: boolean };

export type OptionComparison = {
  option: DateRange;
  count: number;
  minPerNight?: CheapestPrice;
  minTotal?: CheapestPrice;
  cheapestNight: boolean;
  cheapestTotal: boolean;
};

/**
 * One summary per date option: how many saved stays match it and their
 * cheapest per-night and total prices in the user's currency. The cheapest
 * option for each measure (ties included) is flagged once two or more
 * options have prices.
 */
export function compareOptions(
  stays: SavedStay[],
  options: DateRange[],
  defaultCurrency: string,
  toDefault: (amount: number, currency: string) => number,
): OptionComparison[] {
  const cheapest = (
    current: CheapestPrice | undefined,
    amount: number | undefined,
    currency: string,
  ): CheapestPrice | undefined => {
    if (amount === undefined || !Number.isFinite(amount)) return current;
    const converted = toDefault(amount, currency);
    return !current || converted < current.amount
      ? { amount: converted, approx: currency !== defaultCurrency }
      : current;
  };

  const rows = options.map((option) => {
    const matching = stays.filter(
      (s) => s.checkIn === option.checkIn && s.checkOut === option.checkOut,
    );
    let minPerNight: CheapestPrice | undefined;
    let minTotal: CheapestPrice | undefined;
    for (const stay of matching) {
      if (stay.price === undefined || !stay.currency) continue;
      const { perNight, total } = priceBreakdown(stay);
      minPerNight = cheapest(minPerNight, perNight, stay.currency);
      minTotal = cheapest(minTotal, total, stay.currency);
    }
    return { option, count: matching.length, minPerNight, minTotal };
  });

  // Compare whole cents so rounding noise doesn't break ties.
  const cents = (p?: CheapestPrice) =>
    p === undefined ? undefined : Math.round(p.amount * 100);
  const best = (key: "minPerNight" | "minTotal") => {
    const values = rows
      .map((r) => cents(r[key]))
      .filter((v): v is number => v !== undefined);
    return values.length >= 2 ? Math.min(...values) : undefined;
  };
  const bestNight = best("minPerNight");
  const bestTotal = best("minTotal");

  return rows.map((r) => ({
    ...r,
    cheapestNight:
      bestNight !== undefined && cents(r.minPerNight) === bestNight,
    cheapestTotal: bestTotal !== undefined && cents(r.minTotal) === bestTotal,
  }));
}
