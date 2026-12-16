import type { PlaceRef } from "./types";

export const RECENT_PLACES_KEY = "fzt-recent-places";
export const MAX_RECENT_PLACES = 8;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storage(): StorageLike | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function isPlace(value: unknown): value is PlaceRef {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.label === "string" &&
    typeof p.name === "string" &&
    typeof p.cc === "string" &&
    typeof p.lat === "number" &&
    typeof p.lng === "number"
  );
}

/** Places the user picked before, newest first. */
export function getRecentPlaces(store = storage()): PlaceRef[] {
  try {
    const raw = store?.getItem(RECENT_PLACES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(isPlace).slice(0, MAX_RECENT_PLACES)
      : [];
  } catch {
    return [];
  }
}

/** Remember a picked place, moving it to the front if already there. */
export function addRecentPlace(place: PlaceRef, store = storage()): PlaceRef[] {
  const next = [
    { label: place.label, name: place.name, cc: place.cc, lat: place.lat, lng: place.lng },
    ...getRecentPlaces(store).filter(
      (p) => !(p.label === place.label && p.cc === place.cc),
    ),
  ].slice(0, MAX_RECENT_PLACES);
  try {
    store?.setItem(RECENT_PLACES_KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable: remembered for this visit only.
  }
  return next;
}
