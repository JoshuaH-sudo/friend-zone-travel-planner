import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CorgiPin, Wordmark } from "@/components/brand/Corgi";
import { routes } from "@/lib/routes";

/** A simple footer for the marketing page: brand, app links, copyright. */
export async function MarketingFooter() {
  const t = await getTranslations("marketing.footer");
  return (
    <footer className="bg-sidebar border-t" data-cy="marketing-footer">
      <div className="container flex flex-col gap-8 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-xs flex-col gap-3">
          <Link href={routes.home} className="flex items-center gap-2">
            <CorgiPin className="text-foreground h-8 w-[27px]" />
            <Wordmark />
          </Link>
          <p className="text-muted-foreground text-sm">{t("tagline")}</p>
        </div>
        <nav aria-label={t("product")} className="flex flex-col gap-2 text-sm">
          <p className="font-heading font-semibold">{t("product")}</p>
          <Link href={routes.app} className="text-foreground/80 hover:text-foreground">
            {t("openApp")}
          </Link>
          <Link href={routes.support} className="text-foreground/80 hover:text-foreground">
            {t("support")}
          </Link>
          <Link href={routes.settings} className="text-foreground/80 hover:text-foreground">
            {t("settings")}
          </Link>
        </nav>
      </div>
      <div className="text-muted-foreground border-t py-5 text-center text-xs">
        {t("rights", { year: new Date().getFullYear() })}
      </div>
    </footer>
  );
}
