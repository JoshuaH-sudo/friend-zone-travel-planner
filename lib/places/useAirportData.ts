"use client";

import { useEffect, useState } from "react";
import type { AirportIndex } from "./airports";
import { loadAirports, loadAllCities, loadCoreCities } from "./load";
import type { CityIndex } from "./match";

export type AirportData = {
  airports: AirportIndex;
  /**
   * Cities once loaded: the larger ones first, then every bundled city.
   * Lets a town without an airport ("Sintra") find the nearest one.
   */
  cities?: CityIndex;
};

/**
 * The airport data for picking codes, once loaded. Nothing is fetched
 * until `enabled`, so pages that never show flights don't download it.
 * Airports come first; the larger cities, then the rest, follow in the
 * background and refine free-text matches as they arrive. Without data the code boxes are plain inputs.
 */
export function useAirportData(enabled = true): AirportData | null {
  const [data, setData] = useState<AirportData | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadAirports()
      .then((airports) => {
        if (!active) return;
        setData((d) => d ?? { airports });
        return loadCoreCities()
          .then((cities) => {
            if (active) setData({ airports, cities });
            return loadAllCities();
          })
          .then((cities) => {
            if (active) setData({ airports, cities });
          });
      })
      .catch(() => {
        // Offline or missing data: codes can still be typed.
      });
    return () => {
      active = false;
    };
  }, [enabled]);
  return data;
}
