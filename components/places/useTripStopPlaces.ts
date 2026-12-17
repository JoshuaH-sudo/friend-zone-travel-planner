"use client";

import { useEffect, useMemo, useState } from "react";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useRxQuery } from "@/lib/useRxQuery";
import { loadCoreCities } from "@/lib/places/load";
import { searchCities, type CityIndex, type OwnPlace } from "@/lib/places/match";
import type { StopDocument } from "@/lib/rxdb-schema";

/** The geocoding cache the former trip Map tab left: stop name → coordinates. */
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
 * name once. Coordinates come from that cache when it has them (the country
 * isn't known, so it's left empty), else from the bundled city data, which
 * is loaded only when some stop isn't in the cache.
 */
export function useTripStopPlaces(): OwnPlace[] {
  const db = useDatabase();
  const query = useMemo(() => db.stops.find(), [db]);
  const stops = useRxQuery<StopDocument>(query);
  const [cities, setCities] = useState<CityIndex | null>(null);
  const needsCities = useMemo(() => {
    if (!stops.length) return false;
    const cache = geocodeCache();
    return stops.some((stop) => stop.name.trim() && !cache[stop.name.trim()]);
  }, [stops]);
  useEffect(() => {
    if (!needsCities || cities) return;
    let active = true;
    loadCoreCities()
      .then((index) => active && setCities(index))
      .catch(() => {
        // Offline: those stops are suggested without coordinates.
      });
    return () => {
      active = false;
    };
  }, [needsCities, cities]);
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
      const city =
        !valid && cities
          ? searchCities(cities, name, { limit: 1, typos: false })[0]?.city
          : undefined;
      places.push({
        group: "stop",
        label: name,
        place: valid
          ? { label: name, name, cc: "", lat: coords.lat, lng: coords.lon }
          : city
            ? { label: name, name, cc: city.cc, lat: city.lat, lng: city.lng }
            : undefined,
      });
    }
    return places;
  }, [stops, cities]);
}
