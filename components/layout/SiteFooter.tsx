import Link from "next/link";
import { useTranslations } from "next-intl";
import { CorgiPin, Wordmark } from "@/components/brand/Corgi";
import { footerColumns, legalLinks } from "@/lib/site";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";

const linkClass =
  "text-foreground/80 hover:text-accent-strong focus-visible:ring-ring/50 rounded-sm underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:outline-none";

/**
 * The site footer: brand block, link columns and a bottom bar with the
 * copyright and legal links. It uses no app providers, so any page can render
 * it, including pages outside the app layout.
 */
export function SiteFooter({ className }: { className?: string }) {
  const t = useTranslations("footer");
  const tLayout = useTranslations("layout");
  const tMeta = useTranslations("metadata");
  const appName = tMeta("title");
  const year = new Date().getFullYear();

  return (
    <footer
      className={cn("bg-sidebar mt-12 border-t", className)}
      data-cy="site-footer"
    >
      <div className="container py-10 sm:py-12">
        <div className="grid gap-10 md:grid-cols-[2fr_3fr]">
          <div className="flex max-w-sm flex-col gap-4" data-cy="footer-brand">
            <Link
              href={routes.home}
              className="flex w-fit items-center gap-2"
              aria-label={`${appName} – ${t("logoLabel")}`}
            >
              <CorgiPin className="text-foreground h-9 w-[30px] shrink-0" />
              <Wordmark />
            </Link>
            <p className="text-foreground/80 text-sm">{t("tagline")}</p>
            <p className="text-muted-foreground text-xs">
              {tLayout("dataPrivacy")}
            </p>
          </div>

          <nav
            aria-label={t("nav")}
            className="grid grid-cols-2 gap-8 sm:grid-cols-3"
          >
            {footerColumns.map((column) => (
              <div key={column.id} data-cy={`footer-column-${column.id}`}>
                <h2 className="text-muted-foreground mb-3 font-sans text-[11px] font-semibold tracking-wider uppercase">
                  {t(`columns.${column.id}`)}
                </h2>
                <ul className="flex flex-col gap-2.5 text-sm">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className={linkClass}
                        data-cy={link.cy}
                      >
                        {t(`links.${link.labelKey}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="text-muted-foreground mt-10 flex flex-col items-center gap-3 border-t pt-6 text-xs sm:flex-row sm:justify-between">
          {/* The year can differ between server and browser at New Year. */}
          <p data-cy="footer-copyright" suppressHydrationWarning>
            {tLayout("footer", { year: String(year) })}
          </p>
          <ul className="flex items-center gap-4" data-cy="footer-bottom-legal">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {t(`links.${link.labelKey}`)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
