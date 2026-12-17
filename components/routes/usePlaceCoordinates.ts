"use client";

import { useEffect, useMemo, useState } from "react";
import type { AirportIndex } from "@/lib/places/airports";
import { CITY_CODES } from "@/lib/places/city-codes";
import { loadAirports, loadAllCities, loadCoreCities } from "@/lib/places/load";
import { searchCities, type CityIndex } from "@/lib/places/match";
import type { RouteNode } from "@/lib/routes/parts";

/** `[lng, lat]`, as MapLibre takes it. */
export type LngLat = [number, number];

type Data = { airports?: AirportIndex; core?: CityIndex; all?: CityIndex };

/** "Lisbon (LIS), Portugal" → { name: "Lisbon, Portugal", code: "LIS" }. */
function splitCode(text: string): { name: string; code?: string } {
  const match = text.match(/\s*\(([A-Za-z]{3})\)\s*/);
  if (!match) return { name: text.trim() };
  return {
    name: text.replace(match[0], " ").replace(/\s+,/, ",").trim(),
    code: match[1].toUpperCase(),
  };
}

function airportAt(airports: AirportIndex | undefined, code?: string): LngLat | undefined {
  if (!airports || !code) return undefined;
  const upper = code.toUpperCase();
  const airport =
    airports.byCode.get(upper) ??
    CITY_CODES[upper]?.airports
      .map((member) => airports.byCode.get(member))
      .find(Boolean);
  return airport ? [airport.lng, airport.lat] : undefined;
}

function cityAt(
  index: CityIndex | undefined,
  name: string,
  typos = false,
): LngLat | undefined {
  if (!index || !name) return undefined;
  const [match] = searchCities(index, name, { limit: 1, typos });
  return match ? [match.city.lng, match.city.lat] : undefined;
}

/**
 * Where each node is, from the bundled place data only: the node's airport
 * code (or a code in brackets in its name), else the best city match for
 * its name, allowing one typo only when nothing matches exactly. Nothing but the bundled data files is fetched. `missing` lists
 * the nodes that could not be found once all data has loaded.
 */
export function usePlaceCoordinates(nodes: RouteNode[]) {
  const [data, setData] = useState<Data>({});
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    const update = (patch: Data) => active && setData((d) => ({ ...d, ...patch }));
    Promise.allSettled([
      loadAirports().then((airports) => update({ airports })),
      loadCoreCities().then((core) => update({ core })),
    ])
      .then(() => loadAllCities().then((all) => update({ all })))
      .catch(() => {
        // Offline or missing data: whatever loaded is used.
      })
      .finally(() => active && setDone(true));
    return () => {
      active = false;
    };
  }, []);

  return useMemo(() => {
    const coordinates: Record<string, LngLat> = {};
    const missing: RouteNode[] = [];
    for (const node of nodes) {
      const { name, code } = splitCode(node.name);
      const found =
        airportAt(data.airports, node.airportCode) ??
        airportAt(data.airports, code) ??
        cityAt(data.core, name) ??
        cityAt(data.all, name) ??
        // English spellings the data lacks ("Seville" for "Sevilla").
        cityAt(data.core, name, true);
      if (found) coordinates[node.id] = found;
      else if (done) missing.push(node);
    }
    return { coordinates, missing, loading: !done };
  }, [nodes, data, done]);
}
