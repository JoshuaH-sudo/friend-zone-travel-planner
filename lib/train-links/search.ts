/**
 * The provider-neutral train search, and the rules for turning raw form
 * values into it. Each provider maps this onto its own URL.
 */

import { normalise } from "@/lib/places/normalise";
import { CITY_SLUGS } from "./city-slugs";
import { FLIGHT_LIMITS, type TripType } from "@/lib/flight-links/search";

export const RAIL_CLASSES = ["second", "first"] as const;
export type RailClass = (typeof RAIL_CLASSES)[number];

/**
 * A search with only valid values. Any field left undefined is omitted from
 * the provider links, and the provider asks for it instead.
 */
export type TrainSearch = {
  /** Where the journey starts, as typed (a city or station). */
  origin?: string;
  /** Where it goes, as typed. */
  destination?: string;
  /** YYYY-MM-DD. */
  departDate?: string;
  /** YYYY-MM-DD, after departDate; only set on return trips. */
  returnDate?: string;
  tripType: TripType;
  adults?: number;
  /** One age (0-17) per child; undefined omits children entirely. */
  childAges?: number[];
  railClass: RailClass;
  /** Only trains without changes; undefined when not asked for. */
  directOnly?: true;
};

/**
 * The form fields a provider can carry into its link. Places are needed by
 * every provider; the rest each provider lists in `fields`.
 */
export const TRAIN_FIELDS = [
  "origin",
  "destination",
  "departDate",
  "returnDate",
  "adults",
  "children",
  "railClass",
  "directOnly",
] as const;
export type TrainField = (typeof TRAIN_FIELDS)[number];

/** Raw form values, which may be empty, NaN or out of range. */
export type TrainSearchInput = {
  origin: string;
  destination: string;
  tripType: TripType;
  departDate: string;
  returnDate: string;
  adults: number;
  children: number;
  childAges: number[];
  railClass: string;
  directOnly?: boolean;
};

/** Travellers have the same limits as on the stays and flights searches. */
export const TRAIN_LIMITS = FLIGHT_LIMITS;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

function inRange(value: number, limits: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= limits.min && value <= limits.max;
}

/**
 * A place as rail sites read it: trimmed, without a trailing airport code
 * in brackets, which people type on the Flights tab ("Lisbon (LIS)").
 */
export function trainPlace(text: string): string | undefined {
  const place = text
    .trim()
    .replace(/\s*\([A-Za-z]{3}\)\s*$/, "")
    .trim();
  return place || undefined;
}

/**
 * Letters that have no accent to strip, so `normalise` keeps them
 * ("Wrocław" would stay "wrocław"), written as route pages write them.
 */
const LETTER_FOLDS: Record<string, string> = {
  ł: "l",
  Ł: "l",
  ø: "o",
  Ø: "o",
  đ: "d",
  Đ: "d",
  æ: "ae",
  Æ: "ae",
  œ: "oe",
  Œ: "oe",
  ı: "i",
  þ: "th",
  Þ: "th",
};

function foldLetters(text: string): string {
  return text.replace(/[łŁøØđĐæÆœŒıþÞ]/g, (letter) => LETTER_FOLDS[letter]);
}

/**
 * A place as a route page's path segment: the part before the first comma
 * ("Lisbon, Portugal" → "lisbon"), without accents, lower case, with
 * anything but letters and digits turned into single hyphens. Cities with a
 * different English name get it ("München" → "munich"), as route pages
 * are named in English.
 */
export function placeSlug(place: string): string {
  const slug = normalise(foldLetters(place.split(",")[0])).replace(/ /g, "-");
  return CITY_SLUGS[slug] ?? slug;
}

/** Keep only the valid values from the form, for building links live. */
export function toTrainSearch(input: TrainSearchInput): TrainSearch {
  const search: TrainSearch = {
    tripType: input.tripType === "oneWay" ? "oneWay" : "return",
    railClass: input.railClass === "first" ? "first" : "second",
  };
  const origin = trainPlace(input.origin ?? "");
  if (origin) search.origin = origin;
  const destination = trainPlace(input.destination ?? "");
  if (destination) search.destination = destination;

  if (isValidDate(input.departDate)) {
    search.departDate = input.departDate;
    // YYYY-MM-DD strings compare correctly as text.
    if (
      search.tripType === "return" &&
      isValidDate(input.returnDate) &&
      input.returnDate > input.departDate
    ) {
      search.returnDate = input.returnDate;
    }
  }
  if (input.directOnly === true) search.directOnly = true;
  if (inRange(input.adults, TRAIN_LIMITS.adults)) {
    search.adults = input.adults;
  }
  if (inRange(input.children, TRAIN_LIMITS.children)) {
    const ages = (input.childAges ?? []).slice(0, input.children);
    if (
      ages.length === input.children &&
      ages.every((age) => inRange(age, TRAIN_LIMITS.childAge))
    ) {
      search.childAges = ages;
    }
  }
  return search;
}

/** True when the search has both places, which every provider needs. */
export function hasPlaces(
  search: TrainSearch,
): search is TrainSearch & { origin: string; destination: string } {
  return search.origin !== undefined && search.destination !== undefined;
}
