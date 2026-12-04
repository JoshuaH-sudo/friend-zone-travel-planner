"use client";

import { useCallback, useEffect, useState } from "react";
import { nanoid } from "nanoid";
import { parseStayUrl } from "@/lib/saved-stays/extract-url";
import { platformOf } from "@/lib/saved-stays/platform";

export { parseStayUrl };

const STORAGE_KEY = "fzt-saved-stays";

export type SavedStay = {
  id: string;
  /** The link as pasted. */
  url: string;
  /** Platform it is grouped under, e.g. "Airbnb", or the host name. */
  platform: string;
  name?: string;
  /** Price as entered, in `currency`. */
  price?: number;
  /** ISO 4217 code the price was entered in, e.g. "EUR". */
  currency?: string;
  /** "YYYY-MM-DD"; start as the search form's dates when added. */
  checkIn?: string;
  checkOut?: string;
  notes?: string;
};

export type StayDetails = Pick<
  SavedStay,
  "name" | "price" | "currency" | "checkIn" | "checkOut" | "notes"
>;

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

const SYMBOLS: Record<string, string> = { "€": "EUR", $: "USD", "£": "GBP" };

/**
 * Older saves kept the price as free text, e.g. "€95 / night". Read the
 * amount and currency out of it where possible; otherwise keep the text.
 */
function legacyPrice(value: unknown): Pick<SavedStay, "price" | "currency"> & {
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
    ? { price, currency: code }
    : { leftover: raw };
}

function load(): SavedStay[] {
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
          platform: platformOf(url),
          name: text(s.name),
          price: price !== undefined && currency ? price : undefined,
          currency: price !== undefined && currency ? currency : undefined,
          checkIn: date(s.checkIn),
          checkOut: date(s.checkOut),
          notes: notes || undefined,
        },
      ];
    });
  } catch {
    return [];
  }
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
    setStays(load());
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
   * Add a link, starting with the given dates (the search form's);
   * returns "added", "invalid" or "duplicate".
   */
  const add = useCallback(
    (
      input: string,
      dates: Pick<SavedStay, "checkIn" | "checkOut"> = {},
    ): "added" | "invalid" | "duplicate" => {
      const url = parseStayUrl(input);
      if (!url) return "invalid";
      if (stays.some((stay) => stay.url === url)) return "duplicate";
      setStays((current) => [
        {
          id: nanoid(),
          url,
          platform: platformOf(url),
          checkIn: date(dates.checkIn),
          checkOut: date(dates.checkOut),
        },
        ...current,
      ]);
      return "added";
    },
    [stays],
  );

  const edit = useCallback((id: string, details: StayDetails) => {
    const price = amount(details.price);
    const cleaned: StayDetails = {
      name: text(details.name),
      price,
      currency: price !== undefined ? text(details.currency) : undefined,
      checkIn: date(details.checkIn),
      checkOut: date(details.checkOut),
      notes: text(details.notes),
    };
    setStays((current) =>
      current.map((stay) => (stay.id === id ? { ...stay, ...cleaned } : stay)),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setStays((current) => current.filter((stay) => stay.id !== id));
  }, []);

  return { stays, add, edit, remove };
}
