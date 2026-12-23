/**
 * Prefilled search links on external booking providers.
 *
 * Each provider lives in `providers/`, with a `<Provider>SearchParams` type
 * documenting its query params and a `to<Provider>Params()` mapping from the
 * neutral `AccommodationSearch`. Provider URL formats are public but
 * unversioned; a provider change only needs fixing in its own file.
 */

import { airbnbProvider } from "./providers/airbnb";
import { bookingProvider } from "./providers/booking";
import {
  expediaProvider,
  hotelsComProvider,
  vrboProvider,
} from "./providers/expedia-group";
import { googleHotelsProvider } from "./providers/google-hotels";
import { tripComProvider } from "./providers/trip-com";
import type { AccommodationSearch, StayField } from "./search";
import {
  buildUrl,
  type AccommodationProvider,
  type AccommodationProviderId,
} from "./url";

export * from "./search";
export type { AccommodationProvider, AccommodationProviderId } from "./url";
export type { BookingSearchParams } from "./providers/booking";
export type { AirbnbSearchParams } from "./providers/airbnb";
export type { ExpediaGroupSearchParams } from "./providers/expedia-group";
export type { TripComSearchParams } from "./providers/trip-com";
export type { GoogleHotelsSearchParams } from "./providers/google-hotels";

export type ProviderLink = {
  id: AccommodationProviderId;
  label: string;
  url: string;
};

/** Providers in the order their links are shown. */
export const accommodationProviders: AccommodationProvider[] = [
  bookingProvider,
  airbnbProvider,
  expediaProvider,
  hotelsComProvider,
  vrboProvider,
  tripComProvider,
  googleHotelsProvider,
];

/** The form fields a provider's link carries, by provider id. */
export const accommodationProviderFields: Record<string, readonly StayField[]> =
  Object.fromEntries(accommodationProviders.map((p) => [p.id, p.fields]));

export function buildAccommodationLinks(
  search: AccommodationSearch,
): ProviderLink[] {
  return accommodationProviders.map((provider) => ({
    id: provider.id,
    label: provider.label,
    url: buildUrl(provider.baseUrl, provider.toParams(search)),
  }));
}
