import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  Faq,
  Features,
  FinalCta,
  Hero,
  HowItWorks,
  ProductPreview,
  PromiseStrip,
} from "@/components/marketing/Sections";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("marketing");
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    // An absolute title: the brand is already in it.
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { title, description, type: "website", url: "/" },
    twitter: { title, description },
  };
}

/** The marketing home page. The app itself lives under /app. */
export default function MarketingPage() {
  return (
    <>
      <Hero />
      <PromiseStrip />
      <Features />
      <HowItWorks />
      <ProductPreview />
      <Faq />
      <FinalCta />
    </>
  );
}
