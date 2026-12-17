"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { differenceInCalendarDays } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { useIsMobile } from "@/components/hooks/useIsMobile";
import { parseLocalDate, toLocalDateString } from "@/components/ui/date-picker";

/** A solid green day (check-in, check-out); hovering keeps it as it is. */
const FILLED =
  "bg-primary! text-primary-foreground! [&_button]:hover:bg-transparent [&_button]:hover:text-primary-foreground";

/** Check-in and check-out as "YYYY-MM-DD", or "" when not chosen. */
export type DateRangeValue = { from: string; to: string };

export interface DateRangePickerProps {
  from: string;
  to: string;
  onChange: (value: DateRangeValue) => void;
  /** Earliest selectable date as "YYYY-MM-DD". */
  min?: string;
  placeholder?: string;
  id?: string;
  className?: string;
  invalid?: boolean;
  /** Wording: check-in/check-out for a stay, departure/return for a trip. */
  wording?: "stay" | "trip";
  "data-cy"?: string;
}

/**
 * One field for a stay's check-in and check-out, picked on one calendar:
 * the first click sets check-in, and while check-out is still to come the
 * days up to the one under the pointer are shaded as a preview; the second
 * click sets check-out. Clicking a day on or before check-in, or any day
 * once both are set, starts a new range. The calendar stays open until the
 * user clicks away, presses Escape or Done. Two months on wide screens,
 * one on narrow ones.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  min,
  placeholder,
  id,
  className,
  invalid,
  wording = "stay",
  "data-cy": dataCy,
}: DateRangePickerProps) {
  const t = useTranslations("dateRangePicker");
  const locale = useLocale();
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  /** Day under the pointer, for the preview while choosing check-out. */
  const [hovered, setHovered] = React.useState<Date>();
  const start = parseLocalDate(from);
  const end = parseLocalDate(to);
  const minDate = parseLocalDate(min);
  const nights = start && end ? differenceInCalendarDays(end, start) : 0;

  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const label =
    start && end
      ? format.formatRange(start, end)
      : start
        ? t(wording === "trip" ? "tripFromOnly" : "fromOnly", {
            date: format.format(start),
          })
        : undefined;

  const pick = (day: Date) => {
    if (!start || end || day <= start) {
      onChange({ from: toLocalDateString(day), to: "" });
      return;
    }
    onChange({ from, to: toLocalDateString(day) });
  };

  // Shade check-in → hovered day while check-out is still to be picked.
  const previewing = !!start && !end && !!hovered && hovered > start;
  const modifiers = {
    // react-day-picker only marks a range's start once it has an end.
    checkin: start,
    // Check-in joins the range (flat right edge) both while previewing and
    // once check-out is set, so its shape doesn't change on the second click.
    checkin_joined:
      (end && start && end > start) || previewing ? start : undefined,
    ...(previewing && {
      preview_middle: { after: start, before: hovered },
      preview_end: hovered,
    }),
  };

  return (
    <PopoverRoot
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setHovered(undefined);
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-invalid={invalid || undefined}
            data-cy={dataCy}
            data-from={from || undefined}
            data-to={to || undefined}
            className={cn(
              "w-full justify-start gap-2 text-left font-normal",
              !label && "text-muted-foreground",
              className,
            )}
          />
        }
      >
        <CalendarIcon className="h-4 w-4 shrink-0" aria-hidden />
        <span className="truncate">
          {label ?? placeholder ?? t("placeholder")}
        </span>
        {nights > 0 && (
          <span className="text-muted-foreground ml-auto shrink-0 text-xs">
            {t("nights", { count: nights })}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0"
        align="start"
        data-cy={dataCy ? `${dataCy}-calendar` : undefined}
      >
        <p
          className="border-b px-4 py-2.5 text-sm font-medium"
          aria-live="polite"
        >
          {wording === "trip"
            ? t(!start || end ? "selectDeparture" : "selectReturn")
            : t(!start || end ? "selectCheckIn" : "selectCheckOut")}
        </p>
        <div onMouseLeave={() => setHovered(undefined)}>
          <Calendar
            mode="range"
            selected={start ? { from: start, to: end } : undefined}
            onSelect={(_, day) => pick(day)}
            onDayMouseEnter={(day, modifiers) =>
              setHovered(modifiers.disabled ? undefined : day)
            }
            modifiers={modifiers}
            numberOfMonths={isMobile ? 1 : 2}
            defaultMonth={start ?? minDate}
            startMonth={minDate}
            disabled={minDate ? { before: minDate } : undefined}
            modifiersClassNames={{
              // Range days are styled below instead of as plain "selected".
              selected: "",
              range_start: `${FILLED} rounded-l-md`,
              range_end: `${FILLED} rounded-r-md! rounded-l-none!`,
              range_middle: "bg-primary/15! text-foreground! rounded-none!",
              checkin: `${FILLED} rounded-md`,
              checkin_joined: "rounded-l-md! rounded-r-none!",
              // Preview while choosing check-out, matching the chosen range.
              preview_middle:
                "preview-day bg-primary/15! text-foreground! rounded-none!",
              preview_end: `preview-end ${FILLED} rounded-r-md! rounded-l-none!`,
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!start}
            onClick={() => onChange({ from: "", to: "" })}
            data-cy={dataCy ? `${dataCy}-clear` : undefined}
          >
            {t("clear")}
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            {t("done")}
          </Button>
        </div>
      </PopoverContent>
    </PopoverRoot>
  );
}
