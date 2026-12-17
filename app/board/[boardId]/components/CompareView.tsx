"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Trophy } from "lucide-react";
import type { PlaceComparison } from "@/lib/saved-items/sort";
import { cn } from "@/lib/utils";
import { LeadingBadge } from "./PlaceColumn";
import { useMoney } from "./PlaceSummary";

/**
 * The place summaries side by side: one column per place, one row per
 * figure. The lowest estimate is marked Cheapest (ties all marked). On
 * narrow screens the table scrolls sideways inside its box.
 */
export function CompareView({
  rows,
  leadingPlaceId,
  currency,
}: {
  rows: PlaceComparison[];
  leadingPlaceId?: string;
  currency: string;
}) {
  const t = useTranslations("boards");
  const show = useMoney(currency);
  const dash = <span className="text-muted-foreground">–</span>;

  const figures: Array<{
    key: string;
    label: string;
    cell: (row: PlaceComparison) => ReactNode;
  }> = [
    {
      key: "estimate",
      label: t("summary.estimate"),
      cell: ({ summary, cheapest }) => (
        <div className="flex flex-col items-start gap-1">
          <span
            className="font-heading text-2xl font-semibold"
            data-cy="compare-estimate"
          >
            {summary.estimate !== undefined ? show(summary.estimate) : "–"}
          </span>
          {cheapest && (
            <span
              className="bg-accent/15 text-accent-strong inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
              data-cy="compare-cheapest"
            >
              <Trophy className="size-3" aria-hidden />
              {t("cheapest")}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "flights",
      label: t("summary.flights"),
      cell: ({ summary: { flights } }) =>
        flights ? (
          <>
            {show(flights.total)}
            <span className="text-muted-foreground block text-xs">
              {flights.oneWayTwice
                ? t("summary.oneWayTwice", { amount: show(flights.there) })
                : `${show(flights.there)} + ${show(flights.back)}`}
            </span>
          </>
        ) : (
          dash
        ),
    },
    {
      key: "stay",
      label: t("summary.stay"),
      cell: ({ summary }) =>
        summary.stayPerNight !== undefined
          ? t("summary.perNight", { amount: show(summary.stayPerNight) })
          : dash,
    },
    {
      key: "activities",
      label: t("summary.activities"),
      cell: ({ summary }) =>
        summary.activities !== undefined ? show(summary.activities) : dash,
    },
    {
      key: "items",
      label: t("summary.items"),
      cell: ({ summary }) => summary.count,
    },
  ];

  if (rows.length === 0) {
    return (
      <p
        className="bg-card text-muted-foreground rounded-2xl border border-dashed p-8 text-center"
        data-cy="compare-empty"
      >
        {t("compareEmpty")}
      </p>
    );
  }

  const missing = rows.some((r) => r.summary.missing.includes("dates"))
    ? t("summary.setStayDates")
    : rows.some((r) => r.summary.missing.includes("travellers"))
      ? t("summary.setTravellers")
      : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div
        className="bg-card overflow-x-auto rounded-2xl border"
        tabIndex={0}
        role="region"
        aria-label={t("compareLabel")}
        data-cy="compare-scroll"
      >
        <table className="w-full min-w-max border-collapse text-sm" data-cy="compare-table">
          <caption className="sr-only">{t("compareLabel")}</caption>
          <thead>
            <tr>
              <td className="w-40 p-4" />
              {rows.map(({ place }) => (
                <th
                  key={place.id}
                  scope="col"
                  className={cn(
                    "min-w-44 border-l p-4 text-left align-bottom",
                    place.id === leadingPlaceId && "bg-accent/5",
                  )}
                  data-cy="compare-place"
                  data-place={place.name}
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-xl font-semibold">
                      {place.name}
                    </span>
                    {place.id === leadingPlaceId && <LeadingBadge />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {figures.map((figure) => (
              <tr key={figure.key} className="border-t" data-cy={`compare-row-${figure.key}`}>
                <th
                  scope="row"
                  className="text-muted-foreground p-4 text-left font-normal"
                >
                  {figure.label}
                </th>
                {rows.map((row) => (
                  <td
                    key={row.place.id}
                    className={cn(
                      "border-l p-4 align-top",
                      row.place.id === leadingPlaceId && "bg-accent/5",
                    )}
                    data-place={row.place.name}
                  >
                    {figure.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {missing && (
        <p className="text-accent-strong text-xs" data-cy="compare-missing">
          {missing}
        </p>
      )}
      <p className="text-muted-foreground text-xs">{t("estimateNote")}</p>
    </div>
  );
}
