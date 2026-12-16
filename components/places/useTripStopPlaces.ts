"use client";

import { useMemo } from "react";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useRxQuery } from "@/lib/useRxQuery";
import type { OwnPlace } from "@/lib/places/match";
import type { StopDocument } from "@/lib/rxdb-schema";

/** The trip map's geocoding cache (`MapTab`): stop name → coordinates. */
const GEOCODE_CACHE_KEY = "fzt-geocode-cache-v1";

function geocodeCache(): Record<string, { lat: number; lon: number }> {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(GEOCODE_CACHE_KEY) ?? "{}",
    );
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, { lat: number; lon: number }>)
      : {};
  } catch {
    return {};
  }
}

/**
 * The stops of the user's trips as place suggestions, newest first, each
 * name once. Coordinates come from the trip map's cache when it has them;
 * the country isn't known, so it's left empty.
 */
export function useTripStopPlaces(): OwnPlace[] {
  const db = useDatabase();
  const query = useMemo(() => db.stops.find(), [db]);
  const stops = useRxQuery<StopDocument>(query);
  return useMemo(() => {
    const cache = stops.length ? geocodeCache() : {};
    const seen = new Set<string>();
    const places: OwnPlace[] = [];
    const newestFirst = [...stops].sort((a, b) => b.createdAt - a.createdAt);
    for (const stop of newestFirst) {
      const name = stop.name.trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      const coords = cache[name];
      const valid =
        coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lon);
      places.push({
        group: "stop",
        label: name,
        place: valid
          ? { label: name, name, cc: "", lat: coords.lat, lng: coords.lon }
          : undefined,
      });
    }
    return places;
  }, [stops]);
}
