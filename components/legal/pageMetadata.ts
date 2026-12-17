import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** Page metadata for a public page from `metadata.<key>` in the messages. */
export async function publicPageMetadata(
  key: "terms" | "privacy" | "contact",
): Promise<Metadata> {
  const t = await getTranslations("metadata");
  const title = t(`${key}.title`);
  const description = t(`${key}.description`);
  return {
    title,
    description,
    alternates: { canonical: `/${key}` },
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
