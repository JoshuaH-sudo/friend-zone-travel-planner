import type { AccommodationSearch, StayField } from "./search";

/** A query value: a single value, a repeated key, or undefined to omit it. */
export type QueryValue =
  | string
  | number
  | readonly (string | number)[]
  | undefined;

export type QueryParams = Record<string, QueryValue>;

/**
 * Serialize params onto a base URL, in key order. Arrays become repeated
 * keys (`age=7&age=4`); undefined values are left out. Encoding is done by
 * `URLSearchParams`, so callers pass raw text.
 */
export function buildUrl(base: string, params: QueryParams): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export type AccommodationProviderId =
  | "booking"
  | "airbnb"
  | "expedia"
  | "hotels"
  | "vrbo"
  | "tripcom"
  | "google";

/**
 * One booking site: where its search lives, and how the neutral search maps
 * onto its own query params (`P`, documented per provider).
 */
export type AccommodationProvider<P extends QueryParams = QueryParams> = {
  id: AccommodationProviderId;
  label: string;
  baseUrl: string;
  /** The form fields its link carries; the user enters the rest there. */
  fields: readonly StayField[];
  toParams: (search: AccommodationSearch) => P;
};

/** Identity helper that keeps a provider's own params type checked. */
export function defineProvider<P extends QueryParams>(
  provider: AccommodationProvider<P>,
): AccommodationProvider<P> {
  return provider;
}
