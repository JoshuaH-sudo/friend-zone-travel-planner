/**
 * Details read from a listing's URL itself, for sites that block page
 * fetches (Expedia, Booking.com, ...). Pure; never fetches anything.
 */

import { formatPrice, type LinkPreview } from "./parse";

export type UrlHints = Partial<
  Pick<LinkPreview, "siteName" | "name" | "price" | "address">
>;

/** Known site names by host, without `www.`. */
const SITE_NAMES: Record<string, string> = {
  "expedia.com": "Expedia",
  "hotels.com": "Hotels.com",
  "vrbo.com": "Vrbo",
  "orbitz.com": "Orbitz",
  "travelocity.com": "Travelocity",
  "booking.com": "Booking.com",
  "airbnb.com": "Airbnb",
  "trip.com": "Trip.com",
  "agoda.com": "Agoda",
  "hostelworld.com": "Hostelworld",
};

/** Hosts on Expedia Group's platform (any country domain, e.g. expedia.co.uk). */
const EXPEDIA_GROUP =
  /(^|\.)(expedia|orbitz|travelocity|wotif|ebookers)\.[a-z.]+$/;

function siteNameFor(host: string): string | undefined {
  const bare = host.replace(/^www\./, "");
  if (SITE_NAMES[bare]) return SITE_NAMES[bare];
  // Country domains, e.g. booking.de, expedia.co.uk.
  const brand = bare.split(".")[0];
  return Object.entries(SITE_NAMES).find(
    ([domain]) => domain.split(".")[0] === brand,
  )?.[1];
}

/** "the-dean-berlin" -> "The Dean Berlin". */
function titleFromSlug(slug: string): string | undefined {
  const words = decodeURIComponent(slug)
    .split(/[-_+]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.length ? words.join(" ") : undefined;
}

/**
 * Expedia Group hotel pages:
 * `/Berlin-Hotels-The-Dean-Berlin.h123992490.Hotel-Information?...
 *  &top_dp=123&top_cur=USD&destination=Berlin%2C+Germany`
 * `top_dp`/`top_cur` is the nightly price shown in the search results.
 */
function expediaHints(url: URL): UrlHints {
  const hints: UrlHints = {};
  const match = url.pathname.match(
    /\/(?:[^/]*?-Hotels-)?([^/]+?)\.h\d+\.Hotel-Information/i,
  );
  if (match) hints.name = titleFromSlug(match[1]);
  hints.price = formatPrice(
    url.searchParams.get("top_dp"),
    url.searchParams.get("top_cur"),
  );
  hints.address = url.searchParams.get("destination")?.trim() || undefined;
  return hints;
}

/** Booking.com hotel pages: `/hotel/<country>/<slug>.html` (slug may end in `.en-gb`). */
function bookingHints(url: URL): UrlHints {
  const match = url.pathname.match(/^\/hotel\/[a-z]{2}\/([^/.]+)/i);
  return match ? { name: titleFromSlug(match[1]) } : {};
}

/** Read whatever details a listing URL itself carries. */
export function hintsFromUrl(raw: string): UrlHints {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return {};
  }
  const host = url.hostname.toLowerCase();
  const hints: UrlHints = { siteName: siteNameFor(host) };
  if (EXPEDIA_GROUP.test(host)) Object.assign(hints, expediaHints(url));
  else if (/(^|\.)booking\.[a-z.]+$/.test(host)) {
    Object.assign(hints, bookingHints(url));
  }
  return Object.fromEntries(
    Object.entries(hints).filter(([, value]) => value),
  ) as UrlHints;
}
