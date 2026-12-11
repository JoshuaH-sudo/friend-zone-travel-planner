import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BedDouble, Bookmark } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AccommodationSearchForm } from "./components/AccommodationSearchForm";
import { SavedStaysPanel } from "./components/SavedStaysPanel";
import { SearchDatesProvider } from "./components/SearchDatesContext";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  const title = t("search.title");
  const description = t("search.description");
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: "/og.png", width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og.png"],
    },
  };
}

export default async function ResearchPage() {
  const t = await getTranslations("search");

  return (
    <div className="container flex flex-col gap-8 py-8 sm:py-12">
      <section className="from-primary/95 to-accent/90 shadow-elegant relative overflow-hidden rounded-3xl bg-linear-to-br p-8 text-white sm:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 size-56 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-24 size-56 rounded-full bg-black/10 blur-3xl" />
        <div className="relative flex flex-col gap-4">
          <Badge className="w-fit border-white/40 bg-white/10 text-white">
            {t("eyebrow")}
          </Badge>
          <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-sm text-white/90 sm:text-base">
            {t("description")}
          </p>
        </div>
      </section>

      <SearchDatesProvider>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card
            className="shadow-soft rounded-2xl border"
            data-cy="saved-stays-section"
          >
            <CardHeader className="flex flex-row items-center gap-3">
              <Bookmark className="text-primary" aria-hidden />
              <CardTitle>
                <h2 className="text-xl font-semibold">
                  {t("savedStays.title")}
                </h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SavedStaysPanel />
            </CardContent>
          </Card>

          <Card
            className="shadow-soft rounded-2xl border"
            data-cy="accommodation-search-section"
          >
            <CardHeader className="flex flex-row items-center gap-3">
              <BedDouble className="text-primary" aria-hidden />
              <CardTitle>
                <h2 className="text-xl font-semibold">
                  {t("accommodationTitle")}
                </h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AccommodationSearchForm createBoard />
            </CardContent>
          </Card>
        </div>
      </SearchDatesProvider>
    </div>
  );
}
