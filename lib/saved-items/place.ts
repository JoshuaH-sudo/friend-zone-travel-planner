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
