import type { MetadataRoute } from "next";
import { paths } from "@/lib/paths";

type Entry = [path: string, priority: number, frequency?: "monthly" | "yearly"];

const PAGES: Entry[] = [
  [paths.home, 1],
  [paths.app, 0.9],
  [paths.trips, 0.6],
  [paths.research, 0.8],
  [paths.inbox, 0.5],
  [paths.settings, 0.4],
  [paths.support, 0.6],
  [paths.contact, 0.5, "yearly"],
  [paths.terms, 0.3, "yearly"],
  [paths.privacy, 0.3, "yearly"],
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
