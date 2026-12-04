"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  accommodationProviders,
  buildAccommodationLinks,
  type AccommodationSearch,
} from "@/lib/booking-links";

const STORAGE_KEY = "fzt-search-providers";

type ProviderPrefs = {
  /** Ids of providers the user removed. */
  hidden: string[];
  /** Ids of providers shown first. */
  favourites: string[];
};

export type ListedProvider = {
  id: string;
  label: string;
  url: string;
  favourite: boolean;
};

const EMPTY: ProviderPrefs = { hidden: [], favourites: [] };

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string");

function load(): ProviderPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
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
 * hasn't removed, with favourites first. Kept in localStorage.
 */
export function useProviderList(search: AccommodationSearch) {
  const [prefs, setPrefs] = useState<ProviderPrefs>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setPrefs(load());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Storage full or unavailable: changes still apply for this visit.
    }
  }, [prefs, loaded]);

  /** Links for any search, in the user's order and without removed ones. */
  const buildFor = useCallback(
    (forSearch: AccommodationSearch): ListedProvider[] => {
      const all: ListedProvider[] = buildAccommodationLinks(forSearch)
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
    [prefs],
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

  const hiddenCount = accommodationProviders.filter((p) =>
    prefs.hidden.includes(p.id),
  ).length;

  return {
    providers,
    buildFor,
    hiddenCount,
    toggleFavourite,
    remove,
    restoreDefaults,
  };
}
