"use client";

import { useEffect, useState } from "react";
import { loadAllCities, loadCoreCities } from "./load";
import type { CityIndex } from "./match";

/** Run `task` when the browser is idle, or soon where that isn't known. */
function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(task, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 200);
  return () => window.clearTimeout(id);
}

/**
 * The city list for place suggestions. Nothing is fetched until `enabled`
 * (a place field got focus). The cities of 100,000 or more come first; the
 * rest follow when the browser is idle. A failed load leaves `null` (the
 * field works as plain text) and is tried again the next time `attempt`
 * changes, e.g. on the next focus.
 */
export function useCityIndex(enabled: boolean, attempt = 0): CityIndex | null {
  const [index, setIndex] = useState<CityIndex | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let cancelIdle: (() => void) | undefined;
    loadCoreCities()
      .then((core) => {
        if (!active) return;
        setIndex((current) => current ?? core);
        cancelIdle = whenIdle(() => {
          loadAllCities()
            .then((all) => {
              if (active) setIndex(all);
            })
            .catch(() => {
              // Keep the larger cities; the rest load next time.
            });
        });
      })
      .catch(() => {
        // Offline or missing data: own places and free text still work.
      });
    return () => {
      active = false;
      cancelIdle?.();
    };
  }, [enabled, attempt]);
  return index;
}
