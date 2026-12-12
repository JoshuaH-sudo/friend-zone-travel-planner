"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, RotateCcw, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import type { AccommodationSearch } from "@/lib/booking-links";
import { cn } from "@/lib/utils";
import { useProviderList, type ListedProvider } from "./useProviderList";
import { useSearchDates, type ValidDateOption } from "./SearchDatesContext";
import { useRangeLabel } from "./dateOptionLabel";
import {
  ProviderDrawer,
  openInDrawer,
  type ProviderPreview,
} from "./ProviderDrawer";

export type OptionSearch = {
  option: ValidDateOption;
  search: AccommodationSearch;
};

/** Opens a provider page in the drawer. */
type Preview = (preview: ProviderPreview) => void;

/**
 * Prefilled links to each provider's results, which the user can star,
 * remove and add back. A plain click opens the results in a drawer; a
 * modified click (or the drawer's toolbar) opens them in a new tab. With two or more date options, one link per
 * provider per option: a grid on wide screens, tabs on narrow ones.
 */
export function ProviderLinks({
  search,
  optionSearches = [],
}: {
  /** The search for the active date option. */
  search: AccommodationSearch;
  /** One search per valid, distinct date option. */
  optionSearches?: OptionSearch[];
}) {
  const t = useTranslations("search");
  const list = useProviderList(search);
  const wide = useMediaQuery("(min-width: 1024px)");
  const compare = optionSearches.length >= 2;
  const [preview, setPreview] = useState<ProviderPreview | null>(null);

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
          {t(compare ? "resultsDescriptionCompare" : "resultsDescription")}
        </p>
      </div>

      {list.providers.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-cy="providers-empty">
          {t("providers.empty")}
        </p>
      ) : compare && wide ? (
        <ProviderGrid
          optionSearches={optionSearches}
          list={list}
          onPreview={setPreview}
        />
      ) : compare ? (
        <ProviderTabs
          optionSearches={optionSearches}
          list={list}
          onPreview={setPreview}
        />
      ) : (
        <ProviderPills
          providers={list.providers}
          list={list}
          onPreview={setPreview}
        />
      )}

      {list.hiddenCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={list.restoreDefaults}
          data-cy="providers-restore"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t("providers.restore", { count: list.hiddenCount })}
        </Button>
      )}

      <ProviderDrawer preview={preview} onClose={() => setPreview(null)} />
    </section>
  );
}

type ProviderList = ReturnType<typeof useProviderList>;

/** Star and remove buttons for one provider. */
function ProviderActions({
  provider,
  list,
}: {
  provider: ListedProvider;
  list: ProviderList;
}) {
  const t = useTranslations("search");
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="ml-1"
        aria-pressed={provider.favourite}
        aria-label={t(
          provider.favourite ? "providers.unfavourite" : "providers.favourite",
          { provider: provider.label },
        )}
        onClick={() => list.toggleFavourite(provider.id)}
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
        aria-label={t("providers.remove", { provider: provider.label })}
        onClick={() => list.remove(provider.id)}
        data-cy={`provider-remove-${provider.id}`}
      >
        <X className="text-muted-foreground size-3.5" />
      </Button>
    </>
  );
}

/** One pill per provider: the link plus its actions. */
function ProviderPills({
  providers,
  list,
  onPreview,
}: {
  providers: ListedProvider[];
  list: ProviderList;
  onPreview: Preview;
}) {
  const t = useTranslations("search");
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {providers.map((provider) => (
        // One outlined pill holding the link and its actions; the
        // buttons sit beside the link, since buttons can't go inside it.
        <li
          key={provider.id}
          className={cn(
            "border-border bg-input/30 flex h-9 items-center rounded-4xl border pr-1 text-sm font-medium transition-colors",
            "has-[a:hover]:bg-input/50 has-[a:focus-visible]:border-ring has-[a:focus-visible]:ring-ring/50 has-[a:focus-visible]:ring-[3px]",
            provider.favourite && "border-amber-300 dark:border-amber-500/50",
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
            onClick={(event) =>
              openInDrawer(event, () =>
                onPreview({ url: provider.url, title: provider.label }),
              )
            }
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
          <ProviderActions provider={provider} list={list} />
        </li>
      ))}
    </ul>
  );
}

/** Providers as rows, date options as columns. */
function ProviderGrid({
  optionSearches,
  list,
  onPreview,
}: {
  optionSearches: OptionSearch[];
  list: ProviderList;
  onPreview: Preview;
}) {
  const t = useTranslations("search");
  const rangeLabel = useRangeLabel();
  const { active, setActive } = useSearchDates();
  const columns = optionSearches.map(({ option, search }) => ({
    option,
    label: rangeLabel(option) ?? "",
    links: new Map(list.buildFor(search).map((p) => [p.id, p.url])),
  }));

  return (
    <div className="overflow-x-auto" data-cy="provider-grid">
      <table className="w-full border-separate border-spacing-y-1 text-sm">
        <thead>
          <tr>
            <th scope="col" className="sr-only">
              {t("providerColumn")}
            </th>
            {columns.map(({ option, label }, index) => (
              <th
                key={option.id}
                scope="col"
                className="px-1 pb-1 text-center font-normal"
                data-cy="provider-grid-column"
                data-index={index}
                data-active={option.id === active.id || undefined}
              >
                <button
                  type="button"
                  onClick={() => setActive(option.id)}
                  className={cn(
                    "focus-visible:ring-ring/50 w-full rounded-md px-1 py-1 outline-none focus-visible:ring-[3px]",
                    option.id === active.id
                      ? "bg-primary/10 text-foreground"
                      : "text-muted-foreground hover:bg-input/50",
                  )}
                >
                  <span className="block font-medium whitespace-nowrap">
                    {label}
                  </span>
                  <span className="block text-xs">
                    {t("dateOptions.nights", { count: option.nights })}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.providers.map((provider) => (
            <tr
              key={provider.id}
              data-cy="provider-item"
              data-provider={provider.id}
              data-favourite={provider.favourite || undefined}
            >
              <th
                scope="row"
                className={cn(
                  "bg-input/30 rounded-l-4xl border-y border-l py-1 pr-1 pl-3 text-left font-medium whitespace-nowrap",
                  provider.favourite &&
                    "border-amber-300 dark:border-amber-500/50",
                )}
              >
                <div className="flex items-center">
                  <span className="mr-auto">{provider.label}</span>
                  <ProviderActions provider={provider} list={list} />
                </div>
              </th>
              {columns.map(({ option, label, links }, index) => {
                const url = links.get(provider.id);
                return (
                  <td
                    key={option.id}
                    className={cn(
                      "bg-input/30 border-y px-1 text-center",
                      index === columns.length - 1 && "rounded-r-4xl border-r",
                      provider.favourite &&
                        "border-amber-300 dark:border-amber-500/50",
                    )}
                  >
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        referrerPolicy="no-referrer"
                        className="hover:bg-input/60 focus-visible:ring-ring/50 inline-flex h-7 items-center gap-1 rounded-4xl px-2.5 font-medium outline-none focus-visible:ring-[3px]"
                        onClick={(event) =>
                          openInDrawer(event, () =>
                            onPreview({
                              url,
                              title: `${provider.label} · ${label}`,
                            }),
                          )
                        }
                        data-cy="provider-option-link"
                        data-provider={provider.id}
                        data-index={index}
                      >
                        {t("openShort")}
                        <ExternalLink
                          className="text-muted-foreground h-3.5 w-3.5"
                          aria-hidden
                        />
                        <span className="sr-only">
                          {t("openProviderFor", {
                            provider: provider.label,
                            dates: label,
                          })}{" "}
                          {t("opensInNewTab")}
                        </span>
                      </a>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One tab per date option, with the selected option's provider pills. */
function ProviderTabs({
  optionSearches,
  list,
  onPreview,
}: {
  optionSearches: OptionSearch[];
  list: ProviderList;
  onPreview: Preview;
}) {
  const t = useTranslations("search");
  const rangeLabel = useRangeLabel();
  const { active, setActive } = useSearchDates();
  const selected =
    optionSearches.find(({ option }) => option.id === active.id) ??
    optionSearches[0];

  return (
    <div className="space-y-3">
      <Tabs
        value={selected.option.id}
        onValueChange={(value) => setActive(String(value))}
      >
        <TabsList
          className="h-auto! w-full flex-wrap"
          aria-label={t("dateOptions.tabsLabel")}
          data-cy="provider-tabs"
        >
          {optionSearches.map(({ option }, index) => (
            <TabsTrigger
              key={option.id}
              value={option.id}
              className="flex-1"
              data-cy="provider-tab"
              data-index={index}
            >
              {rangeLabel(option)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <ProviderPills
        providers={list.buildFor(selected.search)}
        list={list}
        onPreview={onPreview}
      />
    </div>
  );
}
