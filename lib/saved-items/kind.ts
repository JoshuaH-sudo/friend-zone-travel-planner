/**
 * Guess what a saved link is from its host only. Pure; never fetches.
 */
import type { SavedItemKind } from "@/lib/rxdb-schema";
import { BRANDS } from "@/lib/saved-stays/platform";

/** Hosts, by the first label after `www.` (so country domains match). */
const FLIGHT_HOSTS = [
  "skyscanner",
  "kayak",
  "momondo",
  "kiwi",
  "ryanair",
  "easyjet",
  "lufthansa",
  "eurowings",
  "wizzair",
  "vueling",
  "tap",
  "flytap",
  "klm",
  "airfrance",
  "britishairways",
  "iberia",
  "condor",
  "norwegian",
  "transavia",
  "united",
  "delta",
  "aa",
  "emirates",
];
const TRAIN_HOSTS = [
  "bahn",
  "int.bahn",
  "thetrainline",
  "trainline",
  "omio",
  "sncf-connect",
  "sncf",
  "trenitalia",
  "italotreno",
  "renfe",
  "eurostar",
  "oebb",
  "tickets.oebb",
  "sbb",
  "ns",
  "nightjet",
  "flixtrain",
];
const ACTIVITY_HOSTS = [
  "getyourguide",
  "viator",
  "klook",
  "tiqets",
  "musement",
  "civitatis",
  "headout",
];

/** Short-link hosts that stand for a stay platform. */
const STAY_SHORT_HOSTS = [
  "abnb.me",
  "expe.onelink.me",
  "expedia.app.link",
  "vrbo.app.link",
];

/**
 * Stay for accommodation platforms, Flight for flight search and airline
 * sites, Train for rail sites, Activity for tour sites, Link otherwise.
 */
export function kindOf(url: string): Exclude<SavedItemKind, "note"> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "link";
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const path = parsed.pathname.toLowerCase();
  const first = host.split(".")[0];
  const firstTwo = host.split(".").slice(0, 2).join(".");
  const is = (list: string[]) => list.includes(first) || list.includes(firstTwo);

  if (first === "google" || host.startsWith("google.")) {
    if (path.startsWith("/travel/flights")) return "flight";
    if (path.startsWith("/travel")) return "stay";
    return "link";
  }
  if (first === "airbnb" && path.startsWith("/experiences")) return "activity";
  // Rome2rio plans any way to get there; `route=` names the one picked.
  // Its links come from the train search, so trains unless it says flight.
  if (first === "rome2rio") {
    const route = parsed.searchParams.get("route")?.toLowerCase() ?? "";
    return route.includes("fl") ? "flight" : "train";
  }
  // Kayak and Trip.com sell both; their paths say which.
  if ((first === "kayak" || first === "trip") && path.includes("flight")) {
    return "flight";
  }
  if (first === "trip" && path.includes("train")) return "train";
  if (is(TRAIN_HOSTS)) return "train";
  if (is(ACTIVITY_HOSTS)) return "activity";
  if (STAY_SHORT_HOSTS.includes(host) || first in BRANDS) return "stay";
  if (is(FLIGHT_HOSTS)) return "flight";
  return "link";
}
