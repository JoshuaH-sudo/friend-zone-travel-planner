import type { SavedItemDocument } from "@/lib/rxdb-schema";

/** "https://www.airbnb.com/rooms/123?x=1" -> "/rooms/123". */
export function pathOf(url: string): string {
  try {
    const { pathname } = new URL(url);
    return pathname === "/" ? "" : decodeURI(pathname);
  } catch {
    return "";
  }
}

/** The name to show: the user's, else the platform and the link's path. */
export function displayName(item: SavedItemDocument): string {
  if (item.name) return item.name;
  if (item.kind === "note") return item.notes ?? "";
  if (item.url) return `${item.platform ?? ""}${pathOf(item.url)}`;
  return item.platform ?? "";
}

export function money(
  amount: number,
  currency: string,
  locale: string,
  exact = true,
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: exact && !Number.isInteger(amount) ? 2 : 0,
    maximumFractionDigits: exact ? 2 : 0,
  }).format(amount);
}

/** "YYYY-MM-DD" (local) of today plus `days`. */
export function localDay(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
