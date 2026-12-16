"use client";

import { useEffect, useState } from "react";
import { buildIndex, type AirportData, type AirportIndex } from "./match";

let loading: Promise<AirportIndex> | null = null;
let loaded: AirportIndex | null = null;

/** Load the airport list (about 100 KB) once, in its own chunk. */
export function loadAirportIndex(): Promise<AirportIndex> {
  loading ??= import("./airports.json")
    .then((module) => {
      const data = (module.default ?? module) as unknown as AirportData;
      loaded = buildIndex(data);
      return loaded;
    })
    .catch((error) => {
      // Let a later call try again, e.g. after going back online.
      loading = null;
      throw error;
    });
  return loading;
}

/**
 * The airport index, once loaded. Loading starts only when `enabled`, so
 * pages that never show flights don't download it.
 */
export function useAirportIndex(enabled = true): AirportIndex | null {
  const [index, setIndex] = useState<AirportIndex | null>(loaded);
  useEffect(() => {
    if (!enabled || index) return;
    let active = true;
    loadAirportIndex()
      .then((next) => {
        if (active) setIndex(next);
      })
      .catch(() => {
        // No data: the code boxes work as plain inputs.
      });
    return () => {
      active = false;
    };
  }, [enabled, index]);
  return index;
}
