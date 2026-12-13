/**
 * Prefilled flight searches on external providers, mirroring
 * `lib/booking-links` for stays. Each provider lives in `providers/` and
 * documents its URL format. Some providers only take airport codes; their
 * link is left out until both codes are known.
 */

import { expediaFlightsProvider } from "./providers/expedia";
import { googleFlightsProvider } from "./providers/google-flights";
import { kayakProvider, momondoProvider } from "./providers/kayak";
import { skyscannerProvider } from "./providers/skyscanner";
import type { FlightSearch } from "./search";

export * from "./search";

export type FlightProvider = {
  id: string;
  label: string;
  /** True when the provider needs both airport codes for a link. */
  needsCodes: boolean;
  build: (search: FlightSearch) => string | undefined;
};

/** Providers in the order their links are shown. */
export const flightProviders: FlightProvider[] = [
  googleFlightsProvider,
  skyscannerProvider,
  kayakProvider,
  momondoProvider,
  expediaFlightsProvider,
];

export type FlightProviderLink = {
  id: string;
  label: string;
  /** Undefined when the provider needs airport codes the search lacks. */
  url?: string;
};

export function buildFlightLinks(search: FlightSearch): FlightProviderLink[] {
  return flightProviders.map((provider) => ({
    id: provider.id,
    label: provider.label,
    url: provider.build(search),
  }));
}
