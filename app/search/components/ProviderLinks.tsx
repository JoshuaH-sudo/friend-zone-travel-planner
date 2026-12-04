"use client";

import { useTranslations } from "next-intl";
import { ExternalLink, RotateCcw, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccommodationSearch } from "@/lib/booking-links";
import { cn } from "@/lib/utils";
import { useProviderList } from "./useProviderList";

/**
 * Prefilled links to each provider's results, which the user can star,
 * remove and add back.
 */
export function ProviderLinks({ search }: { search: AccommodationSearch }) {
  const t = useTranslations("search");
  const { providers, hiddenCount, toggleFavourite, remove, restoreDefaults } =
    useProviderList(search);

  return (
    <section
      aria-labelledby="search-results-title"
      className="space-y-3"
      data-cy="provider-links"
    >
      <div>
        <h3 id="search-results-title" className="text-lg font-semibold">
          {t("resultsTitle")}
        </h3>
        <p className="text-muted-foreground text-sm">
          {t("resultsDescription")}
        </p>
      </div>

      {providers.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-cy="providers-empty">
          {t("providers.empty")}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {providers.map((provider) => (
            // One outlined pill holding the link and its actions; the
            // buttons sit beside the link, since buttons can't go inside it.
            <li
              key={provider.id}
              className={cn(
                "border-border bg-input/30 flex h-9 items-center rounded-4xl border pr-1 text-sm font-medium transition-colors",
                "has-[a:hover]:bg-input/50 has-[a:focus-visible]:border-ring has-[a:focus-visible]:ring-ring/50 has-[a:focus-visible]:ring-[3px]",
                provider.favourite &&
                  "border-amber-300 dark:border-amber-500/50",
              )}
              data-cy="provider-item"
              data-provider={provider.id}
              data-favourite={provider.favourite || undefined}
            >
              <a
                href={provider.url}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                data-cy={`provider-link-${provider.id}`}
                className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-l-4xl pl-3 outline-none"
              >
                <span className="truncate">
                  {t("openProvider", { provider: provider.label })}
                </span>
                <ExternalLink
                  className="text-muted-foreground h-3.5 w-3.5 shrink-0"
                  aria-hidden
                />
                <span className="sr-only">{t("opensInNewTab")}</span>
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="ml-1"
                aria-pressed={provider.favourite}
                aria-label={t(
                  provider.favourite
                    ? "providers.unfavourite"
                    : "providers.favourite",
                  { provider: provider.label },
                )}
                onClick={() => toggleFavourite(provider.id)}
                data-cy={`provider-favourite-${provider.id}`}
              >
                <Star
                  className={cn(
                    "size-3.5",
                    provider.favourite
                      ? "fill-amber-400 text-amber-500"
                      : "text-muted-foreground",
                  )}
                />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={t("providers.remove", {
                  provider: provider.label,
                })}
                onClick={() => remove(provider.id)}
                data-cy={`provider-remove-${provider.id}`}
              >
                <X className="text-muted-foreground size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {hiddenCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={restoreDefaults}
          data-cy="providers-restore"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t("providers.restore", { count: hiddenCount })}
        </Button>
      )}
    </section>
  );
}
