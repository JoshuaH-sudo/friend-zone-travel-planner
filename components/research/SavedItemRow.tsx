"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  CalendarDays,
  ExternalLink,
  Pencil,
  Trash2,
  Trophy,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useSettings } from "@/lib/SettingsProvider";
import { FlightSummary } from "./FlightFields";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { convert } from "@/lib/format";
import { priceBreakdown, nightsOf } from "@/lib/saved-items/price";
import {
  SAVED_ITEM_STATUSES,
  type SavedItemDocument,
  type SavedItemStatus,
} from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";
import { displayName, money } from "./format";

/** Per-night or per-person price and the total, in the user's currency. */
function ItemPrice({ item }: { item: SavedItemDocument }) {
  const t = useTranslations("research");
  const locale = useLocale();
  const { defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  if (item.price === undefined || !item.currency) return null;
  const currency = item.currency;
  const same = currency === defaultCurrency;
  const { perNight, perPerson, total } = priceBreakdown({
    price: item.price,
    priceBasis: item.priceBasis,
    checkIn: item.startDate,
    checkOut: item.endDate,
  });
  const shown = (amount: number) =>
    same
      ? money(amount, currency, locale)
      : t("approx", {
          amount: money(
            convert(amount, currency, defaultCurrency, rates),
            defaultCurrency,
            locale,
            false,
          ),
        });
  const parts: Array<[string, string]> = [];
  if (perNight !== undefined) {
    parts.push(["night", t("pricePerNight", { amount: shown(perNight) })]);
  }
  if (perPerson !== undefined) {
    parts.push(["person", t("pricePerPerson", { amount: shown(perPerson) })]);
  }
  // With one traveller a per-person price is also the total.
  if (total !== undefined && perPerson === undefined) {
    parts.push(["total", t("priceTotal", { amount: shown(total) })]);
  }
  return (
    <p className="flex flex-wrap gap-x-2 font-medium" data-cy="saved-item-price">
      {parts.map(([key, text], index) => (
        <span key={key} className="flex gap-x-2">
          {index > 0 && (
            <span className="text-muted-foreground" aria-hidden>
              ·
            </span>
          )}
          <span data-cy={`saved-item-price-${key}`}>{text}</span>
        </span>
      ))}
    </p>
  );
}

/** Dates as fits the kind: a stay's range and nights, a departure, a day. */
function ItemDates({ item }: { item: SavedItemDocument }) {
  const t = useTranslations("research");
  const locale = useLocale();
  if (item.kind === "flight" && item.flight) {
    return <FlightSummary flight={item.flight} />;
  }
  if (!item.startDate) return null;
  const parse = (value: string) =>
    value.length > 10 ? new Date(value) : new Date(`${value}T00:00`);
  const day = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const dayTime = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const start = parse(item.startDate);
  const end = item.endDate ? parse(item.endDate) : undefined;
  if (Number.isNaN(start.getTime())) return null;
  let text: string;
  if (item.kind === "stay" && end) {
    const nights = nightsOf({ checkIn: item.startDate, checkOut: item.endDate });
    text = `${day.formatRange(start, end)}${
      nights ? ` · ${t("nights", { count: nights })}` : ""
    }`;
  } else if (item.kind === "flight" || item.kind === "train") {
    text = end
      ? dayTime.formatRange(start, end)
      : dayTime.format(start);
  } else {
    text = day.format(start);
  }
  return (
    <p
      className="text-muted-foreground flex items-center gap-1.5"
      data-cy="saved-item-dates"
    >
      <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {text}
    </p>
  );
}

export function SavedItemRow({
  item,
  cheapest,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  item: SavedItemDocument;
  cheapest: boolean;
  onStatusChange: (status: SavedItemStatus) => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const t = useTranslations("research");
  const name = displayName(item);
  const isNote = item.kind === "note";

  return (
    <li
      className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start"
      data-cy="saved-item"
      data-id={item.id}
      data-kind={item.kind}
      data-status={isNote ? undefined : item.status}
    >
      <div className="min-w-0 flex-1 space-y-0.5 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {item.platform && (
            <Badge variant="outline" data-cy="saved-item-platform">
              {item.platform}
            </Badge>
          )}
          {cheapest && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
              data-cy="saved-item-cheapest"
            >
              <Trophy className="size-3" aria-hidden />
              {t("cheapest")}
            </span>
          )}
        </div>
        <p
          className={cn(
            "font-medium break-words",
            isNote && "font-normal whitespace-pre-line",
          )}
          data-cy="saved-item-name"
        >
          {name}
        </p>
        {!isNote && (
          <>
            <ItemPrice item={item} />
            <ItemDates item={item} />
            {item.notes && (
              <p
                className="text-muted-foreground whitespace-pre-line"
                data-cy="saved-item-notes"
              >
                {item.notes}
              </p>
            )}
          </>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {!isNote && (
          <NativeSelect
            size="sm"
            aria-label={t("statusLabel", { name })}
            value={item.status}
            onChange={(e) => onStatusChange(e.target.value as SavedItemStatus)}
            data-cy="saved-item-status"
          >
            {SAVED_ITEM_STATUSES.map((status) => (
              <NativeSelectOption key={status} value={status}>
                {t(`statuses.${status}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            data-cy="saved-item-open"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            <span className="sr-only">
              {t("open")} {t("opensInNewTab")}
            </span>
          </a>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("edit")}
          onClick={onEdit}
          data-cy="saved-item-edit"
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <ConfirmationDialog
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("delete")}
              data-cy="saved-item-delete"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          }
          title={t("deleteTitle")}
          description={t("deleteDescription")}
          confirmLabel={t("deleteConfirm")}
          cancelLabel={t("cancel")}
          onConfirm={onDelete}
        />
      </div>
    </li>
  );
}
