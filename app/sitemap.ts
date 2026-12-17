import type { MetadataRoute } from "next";
import { routes } from "@/lib/routes";

type Entry = [path: string, priority: number, frequency?: "monthly" | "yearly"];

const PAGES: Entry[] = [
  [routes.home, 1],
  [routes.app, 0.9],
  [routes.trips, 0.6],
  [routes.research, 0.8],
  [routes.inbox, 0.5],
  [routes.settings, 0.4],
  [routes.support, 0.6],
  [routes.contact, 0.5, "yearly"],
  [routes.terms, 0.3, "yearly"],
  [routes.privacy, 0.3, "yearly"],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return PAGES.map(([path, priority, frequency = "monthly"]) => ({
    url: path === "/" ? siteUrl : `${siteUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: frequency,
    priority,
  }));
}
