"use client";

import { useEffect, useRef, type FocusEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, RotateCcw, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import {
  useProviderList,
  type ListedProvider,
  type ProviderCatalog,
} from "./useProviderList";
import { useSearchDates } from "./SearchDatesContext";

/** The search for one date option, with how its column or tab is named. */
export type OptionSearch<S> = {
  /** The date option's id. */
  id: string;
  /** e.g. "10 – 14 Mar". */
  label: string;
  /** e.g. "4 nights". */
  detail?: string;
  search: S;
};

/**
 * Prefilled links to each provider's results, which the user can star,
 * remove and add back. With two or more date options, one link per
 * provider per option: a grid on wide screens, tabs on narrow ones.
 */
export function ProviderLinks<S>({
  catalog,
  search,
  optionSearches = [],
  unavailableText,
  note,
  onProviderHover,
}: {
  /** Which providers to link to. */
  catalog: ProviderCatalog<S>;
  /** The search for the active date option. */
  search: S;
  /** One search per valid, distinct date option. */
  optionSearches?: OptionSearch<S>[];
  /** Shown in place of a link a provider can't build, e.g. "Add airport codes". */
  unavailableText?: string;
  /** Shown above the links. */
  note?: ReactNode;
  /**
   * A provider's link is hovered or focused (its id), or left (null).
   */
  onProviderHover?: (id: string | null) => void;
}) {
  const t = useTranslations("search");
  const providerList = useProviderList(catalog, search);
  // The links can unmount under the pointer, e.g. when the destination is
  // cleared, and then neither mouseleave nor blur fires: end the hover.
  const onHoverRef = useRef(onProviderHover);
  useEffect(() => {
    onHoverRef.current = onProviderHover;
  });
  useEffect(() => () => onHoverRef.current?.(null), []);
  // Removing a provider unmounts its pill under the pointer, so neither
  // mouseleave nor blur fires: end the hover here.
  const list = {
    ...providerList,
    remove: (id: string) => {
      onProviderHover?.(null);
      providerList.remove(id);
    },
  };
  const wide = useMediaQuery("(min-width: 1024px)");
  const compare = optionSearches.length >= 2;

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

      {note}

      {list.providers.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-cy="providers-empty">
          {t("providers.empty")}
        </p>
      ) : compare && wide ? (
        <ProviderGrid
          optionSearches={optionSearches}
          list={list}
          unavailableText={unavailableText}
          onProviderHover={onProviderHover}
        />
      ) : compare ? (
        <ProviderTabs
          optionSearches={optionSearches}
          list={list}
          unavailableText={unavailableText}
          onProviderHover={onProviderHover}
        />
      ) : (
        <ProviderPills
          providers={list.providers}
          list={list}
          unavailableText={unavailableText}
          onProviderHover={onProviderHover}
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
    </section>
  );
}

/**
 * Report a provider as hovered or focused while the pointer or focus is
 * inside its pill or row, and as left when both are gone.
 */
function hoverProps(id: string, onProviderHover?: (id: string | null) => void) {
  if (!onProviderHover) return {};
  return {
    onMouseEnter: () => onProviderHover(id),
    onMouseLeave: () => onProviderHover(null),
    onFocus: () => onProviderHover(id),
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        onProviderHover(null);
      }
    },
  };
}

type ProviderList<S> = ReturnType<typeof useProviderList<S>>;
/** What the star and remove buttons need from the list. */
type ProviderActionsList = Pick<
  ProviderList<unknown>,
  "toggleFavourite" | "remove"
>;

/** Star and remove buttons for one provider. */
function ProviderActions({
  provider,
  list,
}: {
  provider: ListedProvider;
  list: ProviderActionsList;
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
  unavailableText,
  onProviderHover,
}: {
  providers: ListedProvider[];
  list: ProviderActionsList;
  unavailableText?: string;
  onProviderHover?: (id: string | null) => void;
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
          {...hoverProps(provider.id, onProviderHover)}
        >
          {provider.url ? (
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
          ) : (
            <span
              className="text-muted-foreground flex min-w-0 flex-1 items-baseline gap-1.5 pl-3"
              data-cy={`provider-unavailable-${provider.id}`}
            >
              <span className="shrink-0">{provider.label}</span>
              <span className="truncate text-xs font-normal">
                {unavailableText}
              </span>
            </span>
          )}
          <ProviderActions provider={provider} list={list} />
        </li>
      ))}
    </ul>
  );
}

/** Providers as rows, date options as columns. */
function ProviderGrid<S>({
  optionSearches,
  list,
  unavailableText,
  onProviderHover,
}: {
  optionSearches: OptionSearch<S>[];
  list: ProviderList<S>;
  unavailableText?: string;
  onProviderHover?: (id: string | null) => void;
}) {
  const t = useTranslations("search");
  const { active, setActive } = useSearchDates();
  const columns = optionSearches.map(({ id, label, detail, search }) => ({
    option: { id, detail },
    label,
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
                  {option.detail && (
                    <span className="block text-xs">{option.detail}</span>
                  )}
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
              {...hoverProps(provider.id, onProviderHover)}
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
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        referrerPolicy="no-referrer"
                        className="hover:bg-input/60 focus-visible:ring-ring/50 inline-flex h-7 items-center gap-1 rounded-4xl px-2.5 font-medium outline-none focus-visible:ring-[3px]"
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
                    ) : (
                      <span
                        className="text-muted-foreground text-xs"
                        title={unavailableText}
                      >
                        –<span className="sr-only">{unavailableText}</span>
                      </span>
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
function ProviderTabs<S>({
  optionSearches,
  list,
  unavailableText,
  onProviderHover,
}: {
  optionSearches: OptionSearch<S>[];
  list: ProviderList<S>;
  unavailableText?: string;
  onProviderHover?: (id: string | null) => void;
}) {
  const t = useTranslations("search");
  const { active, setActive } = useSearchDates();
  const selected =
    optionSearches.find(({ id }) => id === active.id) ?? optionSearches[0];

  return (
    <div className="space-y-3">
      <Tabs
        value={selected.id}
        onValueChange={(value) => setActive(String(value))}
      >
        <TabsList
          className="h-auto! w-full flex-wrap"
          aria-label={t("dateOptions.tabsLabel")}
          data-cy="provider-tabs"
        >
          {optionSearches.map(({ id, label }, index) => (
            <TabsTrigger
              key={id}
              value={id}
              className="flex-1"
              data-cy="provider-tab"
              data-index={index}
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <ProviderPills
        providers={list.buildFor(selected.search)}
        list={list}
        unavailableText={unavailableText}
        onProviderHover={onProviderHover}
      />
    </div>
  );
}
