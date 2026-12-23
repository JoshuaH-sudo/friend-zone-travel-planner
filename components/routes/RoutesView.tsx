"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { BedDouble, Bus, Car, ChevronDown, Plane, Star, Train } from "lucide-react";
import { money } from "@/components/research/format";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import type { RouteNode } from "@/lib/routes/parts";
import { favouriteFirst, type Route, type RouteStep } from "@/lib/routes/routes";
import { cn } from "@/lib/utils";
import { greatCircle, type MapLine, type MapRoute } from "./geometry";
import { usePlaceCoordinates, type LngLat } from "./usePlaceCoordinates";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => <div className="bg-muted h-full w-full animate-pulse" />,
});

/** Line and marker colours, distinct on the light map and from each other. */
export const ROUTE_COLORS = [
  "#d1495b",
  "#2e86ab",
  "#7b2cbf",
  "#2a9d4f",
  "#e07a1f",
  "#c2185b",
  "#00838f",
  "#8d6e63",
];
/** Colour per route key, from the palette in list order. */
export function colorsOf(routes: Route[]): Map<string, string> {
  return new Map(
    routes.map((route, index) => [
      route.key,
      ROUTE_COLORS[index % ROUTE_COLORS.length],
    ]),
  );
}

/**
 * Shown by default: the favourite, else the booked route, else the first
 * derived route (the list is sorted by places visited, then cost).
 */
export function defaultShown(routes: Route[]): string[] {
  const pick =
    routes.find((r) => r.favourite) ??
    routes.find((r) => r.kind === "booked") ??
    routes.find((r) => r.kind === "derived");
  return pick ? [pick.key] : [];
}

function readShown(storageKey: string): string[] | null {
  try {
    const raw = localStorage.getItem(storageKey);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(value) && value.every((v) => typeof v === "string")
      ? value
      : null;
  } catch {
    return null;
  }
}

function writeShown(storageKey: string, keys: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(keys));
  } catch {
    // Private mode or storage full: the choice just isn't remembered.
  }
}

const STEP_ICONS = {
  flight: Plane,
  train: Train,
  bus: Bus,
  car: Car,
  stay: BedDouble,
} as const;

function useDates() {
  const locale = useLocale();
  return useMemo(() => {
    const parse = (value: string) =>
      value.length > 10 ? new Date(value) : new Date(`${value}T00:00`);
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    const valid = (d: Date) => !Number.isNaN(d.getTime());
    return (start?: string, end?: string) => {
      const a = start ? parse(start) : undefined;
      const b = end ? parse(end) : undefined;
      if (a && valid(a) && b && valid(b) && b > a) return day.formatRange(a, b);
      if (a && valid(a)) return day.format(a);
      return "";
    };
  }, [locale]);
}

export type RoutesViewProps = {
  /** localStorage key for the shown routes, e.g. `fzt-routes-shown:board:<id>`. */
  storageKey: string;
  nodes: RouteNode[];
  routes: Route[];
  /** Derived routes found in all, when more than are listed. */
  total: number;
  /** The search for routes stopped early; there may be more. */
  capped?: boolean;
  /** Flights and trains not on any route. */
  unrouted: Array<{ id: string; name: string }>;
  currency: string;
  /** Names of saved items, by id, for steps without a name. */
  nameOf?: (id: string) => string | undefined;
  onSelectStep?: (id: string) => void;
  /** Saves the favourite route's key, or clears it with undefined. */
  onFavourite?: (key: string | undefined) => void;
};

/**
 * The Routes view: a map of the shown routes with the list of routes over
 * it, a toggle per route, and what couldn't be put on a route or the map.
 */
export function RoutesView({
  storageKey,
  nodes,
  routes,
  total,
  capped = false,
  unrouted,
  currency,
  nameOf,
  onSelectStep,
  onFavourite,
}: RoutesViewProps) {
  const t = useTranslations("routes");
  const locale = useLocale();
  const formatDates = useDates();
  const narrow = useMediaQuery("(max-width: 767px)");
  const [expanded, setExpanded] = useState(false);
  const { coordinates, missing } = usePlaceCoordinates(nodes);
  // Colours follow the given order, so starring a route doesn't recolour others.
  const colors = useMemo(() => colorsOf(routes), [routes]);
  const listed = useMemo(() => favouriteFirst(routes), [routes]);
  const nodeName = useMemo(
    () => new Map(nodes.map((node) => [node.id, node.name])),
    [nodes],
  );

  // null until read from storage; then the user's choice.
  const [stored, setStored] = useState<string[] | null | undefined>(undefined);
  useEffect(() => setStored(readShown(storageKey)), [storageKey]);
  const keys = useMemo(() => new Set(routes.map((r) => r.key)), [routes]);
  const shown = useMemo(() => {
    if (stored === undefined) return [];
    const valid = stored?.filter((key) => keys.has(key));
    // A remembered choice whose routes are all gone falls back to the default.
    if (stored && (stored.length === 0 || (valid && valid.length > 0))) {
      return valid ?? [];
    }
    return defaultShown(routes);
  }, [stored, keys, routes]);
  const setShown = (next: string[]) => {
    setStored(next);
    writeShown(storageKey, next);
  };
  const favourite = (route: Route) => {
    if (route.favourite) {
      onFavourite?.(undefined);
      return;
    }
    onFavourite?.(route.key);
    // Starring a hidden route shows it, so the star is never off the map.
    if (!shown.includes(route.key)) setShown([...shown, route.key]);
  };
  const toggle = (key: string) =>
    setShown(
      shown.includes(key) ? shown.filter((k) => k !== key) : [...shown, key],
    );

  const mapRoutes: MapRoute[] = useMemo(
    () =>
      routes
        .filter((route) => shown.includes(route.key))
        .map((route) => {
          const color = colors.get(route.key)!;
          const placed = route.nodes.filter((id) => coordinates[id]);
          // Segments whose ends are both on the map; a missing place is
          // skipped by joining the places either side of it.
          const lines: MapLine[] = [];
          let anchor: string | undefined = route.segments[0]?.from;
          if (anchor && !coordinates[anchor]) anchor = undefined;
          let dashed = false;
          let flight = true;
          for (const segment of route.segments) {
            dashed ||= !segment.mode;
            flight &&= segment.mode === "flight";
            if (!coordinates[segment.to]) continue;
            if (anchor) {
              const a = coordinates[anchor];
              const b = coordinates[segment.to];
              if (a[0] !== b[0] || a[1] !== b[1]) {
                lines.push({
                  coordinates: flight ? greatCircle(a, b) : [a, b],
                  dashed,
                });
              }
            }
            anchor = segment.to;
            dashed = false;
            flight = true;
          }
          const seen = new Set<string>();
          const markers = placed
            .filter((id) => !seen.has(id) && seen.add(id))
            .map((id) => ({
              at: coordinates[id] as LngLat,
              number: route.nodes.indexOf(id) + 1,
              title: nodeName.get(id) ?? "",
              details: route.steps
                .filter((step) => step.at === id)
                .map((step) => stepName(step)),
            }));
          return { key: route.key, color, lines, markers };
        }),
    // stepName depends only on nameOf and t.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routes, shown, colors, coordinates, nodeName],
  );

  function stepName(step: RouteStep): string {
    return step.name || nameOf?.(step.id) || t("untitled");
  }

  const titleOf = (route: Route) =>
    route.kind === "booked"
      ? t("booked")
      : route.nodes.map((id) => nodeName.get(id) ?? "?").join(" → ");

  const derivedCount = routes.filter((r) => r.kind === "derived").length;

  const list = (
    <div className="flex flex-col gap-2" data-cy="route-list">
      <div className="flex items-center gap-2">
        <h2 className="font-heading text-base font-semibold">
          {t("title", { count: routes.length })}
        </h2>
        <div className="ml-auto flex gap-1 text-xs">
          <button
            type="button"
            className="text-primary rounded px-1.5 py-0.5 hover:underline"
            onClick={() => setShown(routes.map((r) => r.key))}
            data-cy="routes-show-all"
          >
            {t("showAll")}
          </button>
          <button
            type="button"
            className="text-primary rounded px-1.5 py-0.5 hover:underline"
            onClick={() => setShown([])}
            data-cy="routes-hide-all"
          >
            {t("hideAll")}
          </button>
        </div>
      </div>
      {derivedCount === 0 && (
        <p className="text-muted-foreground text-sm" data-cy="routes-empty">
          {t("empty")}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {listed.map((route) => {
          const color = colors.get(route.key)!;
          const isShown = shown.includes(route.key);
          const dates = formatDates(route.start, route.end);
          const id = `route-${route.key.replace(/[^\w-]/g, "_")}`;
          return (
            <li
              key={route.key}
              className={cn(
                "bg-card rounded-xl border p-3",
                isShown && "ring-2",
              )}
              style={isShown ? { ["--tw-ring-color" as string]: color } : undefined}
              data-cy="route-row"
              data-route-kind={route.kind}
              data-route-key={route.key}
              data-shown={isShown}
              data-favourite={!!route.favourite}
            >
              <div className="flex items-start gap-2">
                <input
                  id={id}
                  type="checkbox"
                  className="mt-1 size-4 shrink-0"
                  style={{ accentColor: color }}
                  checked={isShown}
                  onChange={() => toggle(route.key)}
                  data-cy="route-toggle"
                />
                <span
                  aria-hidden
                  className="mt-1.5 h-1 w-4 shrink-0 rounded-full"
                  style={{ background: color }}
                />
                <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block text-sm font-medium" data-cy="route-title">
                    {titleOf(route)}
                  </span>
                  {route.kind !== "derived" && route.nodes.length > 0 && (
                    <span className="text-muted-foreground block text-xs">
                      {route.nodes.map((n) => nodeName.get(n) ?? "?").join(" → ")}
                    </span>
                  )}
                  {route.kind === "derived" && (
                    <span
                      className="text-muted-foreground mt-0.5 flex items-center gap-0.5"
                      aria-hidden
                    >
                      {route.steps.map((step, index) => {
                        const Icon = STEP_ICONS[step.icon];
                        return <Icon key={index} className="size-3.5" />;
                      })}
                    </span>
                  )}
                  {dates && (
                    <span className="text-muted-foreground block text-xs">{dates}</span>
                  )}
                </label>
                {onFavourite && (
                  <button
                    type="button"
                    className={cn(
                      "hover:bg-muted -m-1 shrink-0 rounded p-1",
                      route.favourite ? "text-amber-500" : "text-muted-foreground",
                    )}
                    aria-pressed={!!route.favourite}
                    aria-label={route.favourite ? t("unfavourite") : t("favourite")}
                    title={route.favourite ? t("unfavourite") : t("favourite")}
                    onClick={() => favourite(route)}
                    data-cy="route-favourite"
                  >
                    <Star
                      className="size-4"
                      fill={route.favourite ? "currentColor" : "none"}
                    />
                  </button>
                )}
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {route.cost !== undefined && (
                    <span className="text-sm font-semibold tabular-nums" data-cy="route-cost">
                      {route.costIsMinimum
                        ? t("from", { amount: money(route.cost, currency, locale, false) })
                        : money(route.cost, currency, locale, false)}
                    </span>
                  )}
                  {route.cheapest && (
                    <span
                      className="bg-primary-muted text-primary rounded-full px-2 py-0.5 text-[11px] font-medium"
                      data-cy="route-cheapest"
                    >
                      {t("cheapest")}
                    </span>
                  )}
                </div>
              </div>
              {route.steps.length > 0 && (
                <details className="mt-2 text-xs">
                  <summary className="text-muted-foreground cursor-pointer">
                    {t("items", { count: route.steps.length })}
                  </summary>
                  <ol className="mt-1.5 flex flex-col gap-1">
                    {route.steps.map((step, index) => {
                      const Icon = STEP_ICONS[step.icon];
                      const where =
                        step.at !== undefined
                          ? nodeName.get(step.at)
                          : [step.from, step.to]
                              .map((n) => (n ? nodeName.get(n) : "?"))
                              .join(" → ");
                      const content = (
                        <>
                          <Icon className="text-muted-foreground size-3.5 shrink-0" />
                          <span className="min-w-0 flex-1 truncate">
                            {stepName(step)}
                            <span className="text-muted-foreground"> · {where}</span>
                          </span>
                          <span className="text-muted-foreground shrink-0">
                            {formatDates(step.start, step.icon === "stay" ? step.end : undefined)}
                          </span>
                        </>
                      );
                      return (
                        <li key={`${step.id}-${index}`}>
                          {onSelectStep && route.kind === "derived" ? (
                            <button
                              type="button"
                              className="hover:bg-muted flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left"
                              onClick={() => onSelectStep(step.id)}
                              data-cy="route-step"
                            >
                              {content}
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5 px-1 py-0.5" data-cy="route-step">
                              {content}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      {(capped || total > derivedCount) && (
        <p className="text-muted-foreground text-xs" data-cy="routes-more">
          {capped
            ? t("moreCapped", { shown: derivedCount })
            : t("more", { shown: derivedCount, total })}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-3" data-cy="routes-view">
      <div
        className="relative h-[70vh] min-h-[480px] overflow-hidden rounded-2xl border"
        data-cy="route-map-box"
        data-shown={shown.join(",")}
      >
        <RouteMap
          routes={mapRoutes}
          unavailableLabel={t("mapUnavailable")}
          padding={
            narrow
              ? { top: 48, bottom: 220, left: 32, right: 32 }
              : { top: 48, bottom: 48, left: 380, right: 48 }
          }
        />
        {narrow ? (
          <div
            className={cn(
              "bg-background/95 absolute inset-x-0 bottom-0 flex flex-col rounded-t-2xl border-t shadow-lg backdrop-blur",
              expanded ? "max-h-[80%]" : "max-h-[40%]",
            )}
            data-cy="route-sheet"
          >
            <button
              type="button"
              className="flex items-center justify-center gap-1 py-1.5 text-xs font-medium"
              aria-expanded={expanded}
              onClick={() => setExpanded((e) => !e)}
              data-cy="route-sheet-toggle"
            >
              <span className="bg-muted-foreground/40 h-1 w-10 rounded-full" />
              <ChevronDown className={cn("size-4 transition", !expanded && "rotate-180")} />
              <span className="sr-only">{expanded ? t("collapse") : t("expand")}</span>
            </button>
            <div className="overflow-y-auto px-3 pb-3">{list}</div>
          </div>
        ) : (
          <aside
            className="bg-background/95 absolute top-3 bottom-3 left-3 w-[340px] overflow-y-auto rounded-2xl border p-3 shadow-lg backdrop-blur"
            data-cy="route-panel"
          >
            {list}
          </aside>
        )}
      </div>

      {missing.length > 0 && (
        <p className="text-muted-foreground text-sm" data-cy="routes-unmapped">
          {t("notOnMap", { places: missing.map((node) => node.name).join(", ") })}
        </p>
      )}
      {unrouted.length > 0 && (
        <div className="text-sm" data-cy="routes-unrouted">
          <p className="text-muted-foreground">{t("notOnRoute")}</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {unrouted.map((item) => (
              <li key={item.id}>
                {onSelectStep ? (
                  <button
                    type="button"
                    className="bg-muted rounded-full px-2.5 py-0.5 text-xs hover:underline"
                    onClick={() => onSelectStep(item.id)}
                  >
                    {item.name || t("untitled")}
                  </button>
                ) : (
                  <span className="bg-muted rounded-full px-2.5 py-0.5 text-xs">
                    {item.name || t("untitled")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
