/**
 * Which place on a board a saved item is about, read from its link and name.
 * Pure; never fetches anything.
 */
import type { BoardPlace, SavedItemDocument } from "@/lib/rxdb-schema";

/** Lower case, accents stripped, anything but letters and digits as spaces. */
export function normalise(text: string): string {
  return ` ${text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()} `;
}

function haystackOf(item: Pick<SavedItemDocument, "url" | "name">): string {
  const parts: string[] = [];
  if (item.url) {
    try {
      const url = new URL(item.url);
      let path = url.pathname;
      try {
        path = decodeURIComponent(path);
      } catch {
        // Keep the raw path when it is not valid percent-encoding.
      }
      parts.push(url.hostname, path);
    } catch {
      parts.push(item.url);
    }
  }
  if (item.name) parts.push(item.name);
  return normalise(parts.join(" "));
}

/**
 * The id of the one place whose name occurs as a whole word in the item's
 * link (host and path) or name, ignoring case and accents. Undefined when
 * no place or more than one place matches.
 */
export function placeOf(
  item: Pick<SavedItemDocument, "url" | "name">,
  places: BoardPlace[],
): string | undefined {
  const haystack = haystackOf(item);
  if (haystack.trim() === "") return undefined;
  const matches = places.filter((place) => {
    const needle = normalise(place.name);
    return needle.trim() !== "" && haystack.includes(needle);
  });
  return matches.length === 1 ? matches[0].id : undefined;
}

/**
 * Whether a board place and a place typed or picked elsewhere are the same:
 * "Tokyo" is "tokyo" and "Tokyo, Japan", ignoring case and accents.
 */
export function samePlace(boardName: string, other: string): boolean {
  const name = normalise(boardName);
  if (name.trim() === "") return false;
  return name === normalise(other) || name === normalise(other.split(",")[0]);
}

/** The board place `name` is (see `samePlace`), if any. */
export function boardPlaceNamed(
  places: BoardPlace[],
  name: string | undefined,
): BoardPlace | undefined {
  return name?.trim()
    ? places.find((place) => samePlace(place.name, name))
    : undefined;
}

/**
 * Every place on the board an item is filed under, in board order: its own
 * place and, for a flight, the places its outbound flight leaves from and
 * goes to.
 */
export function placeIdsOf(
  item: Pick<SavedItemDocument, "placeId" | "kind" | "flight">,
  places: BoardPlace[],
): string[] {
  const ends =
    item.kind === "flight" && item.flight
      ? [item.flight.outbound.fromPlace, item.flight.outbound.toPlace]
      : [];
  return places
    .filter(
      (place) =>
        place.id === item.placeId ||
        ends.some((end) => end && samePlace(place.name, end)),
    )
    .map((place) => place.id);
}

/**
 * The place an item counts towards in a place's totals: a flight's is the
 * place it goes to (so a fare to Tokyo doesn't make Berlin look dear),
 * anything else's is its own place.
 */
export function totalsPlaceIdOf(
  item: Pick<SavedItemDocument, "placeId" | "kind" | "flight">,
  places: BoardPlace[],
): string | undefined {
  return item.kind === "flight"
    ? (flightPlaceId(item.flight, places) ?? item.placeId)
    : item.placeId;
}

/** The board place a flight goes to, if it is one. */
export function flightPlaceId(
  flight: SavedItemDocument["flight"],
  places: BoardPlace[],
): string | undefined {
  return boardPlaceNamed(places, flight?.outbound.toPlace)?.id;
}
