/**
 * Prefilled train searches on external providers, mirroring
 * `lib/flight-links` for flights. Each provider lives in `providers/` and
 * documents its URL format. Every provider needs both places; a link is
 * left out until both are known.
 */

import { deutscheBahnProvider } from "./providers/deutsche-bahn";
import { googleMapsProvider } from "./providers/google-maps";
import { omioProvider } from "./providers/omio";
import { rome2rioProvider } from "./providers/rome2rio";
import { trainlineProvider } from "./providers/trainline";
import type { TrainField, TrainSearch } from "./search";

export * from "./search";

export type TrainProvider = {
  id: string;
  label: string;
  /** The form fields its link carries; the user enters the rest there. */
  fields: readonly TrainField[];
  build: (search: TrainSearch) => string | undefined;
};

/** Providers in the order their links are shown. */
export const trainProviders: TrainProvider[] = [
  deutscheBahnProvider,
  trainlineProvider,
  omioProvider,
  rome2rioProvider,
  googleMapsProvider,
];

/** The form fields a provider's link carries, by provider id. */
export const trainProviderFields: Record<string, readonly TrainField[]> =
  Object.fromEntries(trainProviders.map((p) => [p.id, p.fields]));

export type TrainProviderLink = {
  id: string;
  label: string;
  /** Undefined when the search lacks a place the provider needs. */
  url?: string;
};

export function buildTrainLinks(search: TrainSearch): TrainProviderLink[] {
  return trainProviders.map((provider) => ({
    id: provider.id,
    label: provider.label,
    url: provider.build(search),
  }));
}
