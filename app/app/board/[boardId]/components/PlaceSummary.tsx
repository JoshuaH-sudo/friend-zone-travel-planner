"use client";

import { useLocale, useTranslations } from "next-intl";
import { money } from "@/components/research/format";
import type { PlaceSummary as Summary } from "@/lib/saved-items/sort";
import { cn } from "@/lib/utils";

/** Rounded money in the user's currency. */
export function useMoney(currency: string) {
  const locale = useLocale();
  return (amount: number) => money(amount, currency, locale, false);
}

/** The figures that head a place column: estimate, flights, stay, count. */
export function PlaceSummary({
  summary,
  currency,
  highlighted = false,
}: {
  summary: Summary;
  currency: string;
  highlighted?: boolean;
}) {
  const t = useTranslations("boards.summary");
  const show = useMoney(currency);
  const { flights, stayPerNight, activities, estimate, missing, count } =
    summary;

  return (
    <div
      className={cn(
        "bg-card rounded-xl p-3 text-sm",
        highlighted && "ring-accent ring-2",
      )}
      data-cy="place-summary"
    >
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground self-center">{t("estimate")}</dt>
        <dd
          className="text-right font-heading text-2xl font-semibold"
          data-cy="place-summary-estimate"
        >
          {estimate !== undefined ? show(estimate) : "–"}
        </dd>
        <dt className="text-muted-foreground">{t("flights")}</dt>
        <dd className="text-right" data-cy="place-summary-flights">
          {flights ? (
            <>
              <span className="font-medium">{show(flights.total)}</span>
              <span className="text-muted-foreground block text-xs">
                {flights.oneWayTwice
                  ? t("oneWayTwice", { amount: show(flights.there) })
                  : `${show(flights.there)} + ${show(flights.back)}`}
              </span>
            </>
          ) : (
            "–"
          )}
        </dd>
        <dt className="text-muted-foreground">{t("stay")}</dt>
        <dd className="text-right" data-cy="place-summary-stay">
          {stayPerNight !== undefined
            ? t("perNight", { amount: show(stayPerNight) })
            : "–"}
        </dd>
        {activities !== undefined && (
          <>
            <dt className="text-muted-foreground">{t("activities")}</dt>
            <dd className="text-right" data-cy="place-summary-activities">
              {show(activities)}
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">{t("items")}</dt>
        <dd className="text-right" data-cy="place-summary-count">
          {count}
        </dd>
      </dl>
      {missing.length > 0 && (
        <p className="text-accent-strong pt-2 text-xs" data-cy="place-summary-missing">
          {missing.includes("dates") ? t("setStayDates") : t("setTravellers")}
        </p>
      )}
    </div>
  );
}
