/**
 * Which booking platform a saved link belongs to, read from its host only.
 * Pure; never fetches anything.
 */

/** Brand names by the first label of the host (so country domains match). */
export const BRANDS: Record<string, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  expedia: "Expedia",
  hotels: "Hotels.com",
  vrbo: "Vrbo",
  trip: "Trip.com",
  agoda: "Agoda",
  hostelworld: "Hostelworld",
  orbitz: "Orbitz",
  travelocity: "Travelocity",
  kayak: "Kayak",
  tripadvisor: "Tripadvisor",
};

/** Share and short-link hosts that stand for a platform. */
const SHORT_HOSTS: Record<string, string> = {
  "abnb.me": "Airbnb",
  "expe.onelink.me": "Expedia",
  "expedia.app.link": "Expedia",
  "vrbo.app.link": "Vrbo",
};

/**
 * The platform's display name, e.g. "Booking.com" for `www.booking.de`,
 * or the bare host name (without `www.`) for sites it doesn't know.
 */
export function platformOf(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return url;
  }
  if (SHORT_HOSTS[host]) return SHORT_HOSTS[host];
  if (host === "google.com" || host.startsWith("google.")) {
    const path = new URL(url).pathname;
    if (path.startsWith("/travel/flights")) return "Google Flights";
    return path.startsWith("/travel") ? "Google Hotels" : host;
  }
  return BRANDS[host.split(".")[0]] ?? host;
}
