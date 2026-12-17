import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Menu } from "lucide-react";
import { CorgiPin, Wordmark } from "@/components/brand/Corgi";
import { routes } from "@/lib/routes";
import { ctaClass } from "./cta";

/**
 * The marketing top bar: logo, links to page sections and "Open the app".
 * On phones the section links fold into a `<details>` menu, so no client
 * JavaScript is needed.
 */
export async function MarketingHeader() {
  const t = await getTranslations("marketing");
  const sections = [
    { href: "/#features", label: t("nav.features") },
    { href: "/#how-it-works", label: t("nav.how") },
    { href: "/#faq", label: t("nav.faq") },
  ];
  return (
    <header className="bg-background/85 sticky top-0 z-40 border-b backdrop-blur">
      <a
        href="#main"
        className="bg-primary text-primary-foreground sr-only rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        {t("skip")}
      </a>
      <div className="container flex h-16 items-center gap-4">
        <Link
          href={routes.home}
          className="flex items-center gap-2"
          aria-label="Corgi Trip"
        >
          <CorgiPin className="text-foreground h-9 w-[30px] shrink-0" />
          <Wordmark />
        </Link>
        <nav
          aria-label={t("nav.label")}
          className="ml-auto hidden items-center gap-6 md:flex"
        >
          {sections.map((s) => (
            <a
              key={s.href}
              href={s.href}
              className="text-foreground/80 hover:text-foreground text-sm font-medium"
            >
              {s.label}
            </a>
          ))}
        </nav>
        <Link
          href={routes.app}
          className={`${ctaClass.small} ml-auto md:ml-0`}
          data-cy="cta-header"
        >
          {t("nav.open")}
        </Link>
        <details className="group relative md:hidden">
          <summary
            className="hover:bg-secondary flex size-9 cursor-pointer list-none items-center justify-center rounded-full [&::-webkit-details-marker]:hidden"
            aria-label={t("nav.menu")}
          >
            <Menu className="size-5" aria-hidden />
          </summary>
          <nav
            aria-label={t("nav.label")}
            className="bg-card shadow-elegant absolute right-0 mt-2 flex w-48 flex-col rounded-2xl border p-2"
          >
            {sections.map((s) => (
              <a
                key={s.href}
                href={s.href}
                className="hover:bg-secondary rounded-xl px-3 py-2 text-sm font-medium"
              >
                {s.label}
              </a>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
