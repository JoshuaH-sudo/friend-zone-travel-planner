"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  accommodationProviders,
  buildAccommodationLinks,
  type AccommodationSearch,
} from "@/lib/booking-links";
import {
  buildFlightLinks,
  flightProviders,
  type FlightSearch,
} from "@/lib/flight-links";
import {
  buildTrainLinks,
  trainProviders,
  type TrainSearch,
} from "@/lib/train-links";

type ProviderPrefs = {
  /** Ids of providers the user removed. */
  hidden: string[];
  /** Ids of providers shown first. */
  favourites: string[];
};

export type ListedProvider = {
  id: string;
  label: string;
  /** Undefined when the provider can't be searched with these details. */
  url?: string;
  favourite: boolean;
};

/** A set of providers: how to build their links, and where prefs live. */
export type ProviderCatalog<S> = {
  storageKey: string;
  ids: string[];
  build: (search: S) => { id: string; label: string; url?: string }[];
};

export const accommodationCatalog: ProviderCatalog<AccommodationSearch> = {
  storageKey: "fzt-search-providers",
  ids: accommodationProviders.map((p) => p.id),
  build: buildAccommodationLinks,
};

export const flightCatalog: ProviderCatalog<FlightSearch> = {
  storageKey: "fzt-search-flight-providers",
  ids: flightProviders.map((p) => p.id),
  build: buildFlightLinks,
};

export const trainCatalog: ProviderCatalog<TrainSearch> = {
  storageKey: "fzt-search-train-providers",
  ids: trainProviders.map((p) => p.id),
  build: buildTrainLinks,
};

const EMPTY: ProviderPrefs = { hidden: [], favourites: [] };

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string");

function load(storageKey: string): ProviderPrefs {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      hidden: isStringArray(parsed?.hidden) ? parsed.hidden : [],
      favourites: isStringArray(parsed?.favourites) ? parsed.favourites : [],
    };
  } catch {
    return EMPTY;
  }
}

/**
 * The provider links shown under the search form: the providers the user
 * hasn't removed, with favourites first. Kept in localStorage, separately
 * for each catalog (stays, flights).
 */
export function useProviderList<S>(catalog: ProviderCatalog<S>, search: S) {
  const { storageKey, ids, build } = catalog;
  const [prefs, setPrefs] = useState<ProviderPrefs>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setPrefs(load(storageKey));
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      // Storage full or unavailable: changes still apply for this visit.
    }
  }, [prefs, loaded, storageKey]);

  /** Links for any search, in the user's order and without removed ones. */
  const buildFor = useCallback(
    (forSearch: S): ListedProvider[] => {
      const all: ListedProvider[] = build(forSearch)
        .filter((link) => !prefs.hidden.includes(link.id))
        .map((link) => ({
          ...link,
          favourite: prefs.favourites.includes(link.id),
        }));
      // Stable: favourites first, each part in its usual order.
      return [
        ...all.filter((p) => p.favourite),
        ...all.filter((p) => !p.favourite),
      ];
    },
    [prefs, build],
  );

  const providers = useMemo(() => buildFor(search), [buildFor, search]);

  const toggleFavourite = useCallback((id: string) => {
    setPrefs((p) => ({
      ...p,
      favourites: p.favourites.includes(id)
        ? p.favourites.filter((f) => f !== id)
        : [...p.favourites, id],
    }));
  }, []);

  /** Take a provider out of the list (it can be added back). */
  const remove = useCallback((id: string) => {
    setPrefs((p) => ({
      hidden: [...p.hidden, id],
      favourites: p.favourites.filter((f) => f !== id),
    }));
  }, []);

  /** Bring back every provider that was removed. */
  const restoreDefaults = useCallback(() => {
    setPrefs((p) => ({ ...p, hidden: [] }));
  }, []);

  const hiddenCount = ids.filter((id) => prefs.hidden.includes(id)).length;

  return {
    providers,
    buildFor,
    hiddenCount,
    toggleFavourite,
    remove,
    restoreDefaults,
  };
}
