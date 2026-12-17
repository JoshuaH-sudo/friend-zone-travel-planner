import type { ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Info } from "lucide-react";
import { routes } from "@/lib/routes";

type Section = { id: string; title: string; body: string[] };

const inlineLink =
  "text-primary font-medium underline-offset-2 hover:underline";

/**
 * A legal document page: title, last-updated date, a placeholder notice and
 * the sections from `legal.<doc>` in the messages, with a table of contents
 * beside it on wide screens.
 */
export async function LegalDocument({ doc }: { doc: "terms" | "privacy" }) {
  const t = await getTranslations("legal");
  const sections = t.raw(`${doc}.sections`) as Section[];

  return (
    <div
      className="container flex flex-col gap-8 py-8 sm:py-12"
      data-cy={`legal-${doc}`}
    >
      <header className="flex max-w-3xl flex-col gap-3">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {t(`${doc}.title`)}
        </h1>
        <p className="text-muted-foreground text-sm">
          {t("lastUpdated", { date: t(`${doc}.updated`) })}
        </p>
        <p className="text-foreground/80 text-base">{t(`${doc}.intro`)}</p>
      </header>

      <div
        role="note"
        className="border-accent/30 bg-accent/10 flex max-w-3xl gap-3 rounded-2xl border p-4 text-sm"
        data-cy="legal-placeholder-notice"
      >
        <Info
          className="text-accent-strong mt-0.5 size-4 shrink-0"
          aria-hidden
        />
        <div>
          <p className="font-semibold">{t("placeholderTitle")}</p>
          <p className="text-foreground/80">{t("placeholderBody")}</p>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_14rem]">
        <article className="flex max-w-3xl flex-col gap-8">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24"
              aria-labelledby={`${section.id}-title`}
            >
              <h2
                id={`${section.id}-title`}
                className="font-heading mb-2 text-xl font-semibold"
              >
                {index + 1}. {section.title}
              </h2>
              <div className="text-muted-foreground flex flex-col gap-3 text-sm leading-relaxed sm:text-base">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
          <p className="border-t pt-6 text-sm">
            {t.rich("questions", {
              link: (chunks: ReactNode) => (
                <Link href={routes.contact} className={inlineLink}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </article>

        <nav aria-label={t("contents")} className="hidden lg:block">
          <div className="sticky top-8 flex flex-col gap-2 text-sm">
            <p className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
              {t("contents")}
            </p>
            <ol className="flex flex-col gap-1.5">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-foreground/80 hover:text-accent-strong transition-colors"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>
      </div>
    </div>
  );
}
