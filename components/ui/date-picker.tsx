"use client";

import * as React from "react";
import { format } from "date-fns";
import { de, enUS } from "date-fns/locale";
import { useLocale } from "next-intl";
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

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Parse a "YYYY-MM-DD" string as a local date (no UTC shift). */
export function parseLocalDate(value: string | undefined): Date | undefined {
  if (!value || !DATE_REGEX.test(value)) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  const candidate = new Date(y, m - 1, d);
  return candidate.getFullYear() === y &&
    candidate.getMonth() === m - 1 &&
    candidate.getDate() === d
    ? candidate
    : undefined;
}

/** Format a Date as a local "YYYY-MM-DD" string. */
export function toLocalDateString(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export interface DatePickerProps {
  /** Selected date as "YYYY-MM-DD", or empty string. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest selectable date as "YYYY-MM-DD". */
  min?: string;
  placeholder?: string;
  displayFormat?: string;
  id?: string;
  className?: string;
  invalid?: boolean;
  "data-cy"?: string;
}

/**
 * Date-only picker. Uses a popover calendar on larger screens and a native
 * date input on mobile, matching DateTimePicker's behaviour.
 */
export function DatePicker({
  value,
  onChange,
  min,
  placeholder = "Pick a date",
  displayFormat = "PPP",
  id,
  className,
  invalid,
  "data-cy": dataCy,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const isMobile = useIsMobile();
  const locale = useLocale();
  const date = parseLocalDate(value);
  const minDate = parseLocalDate(min);

  if (isMobile) {
    return (
      <input
        id={id}
        type="date"
        value={value}
        min={min}
        aria-invalid={invalid || undefined}
        data-cy={dataCy}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "border-input bg-input/30 text-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 flex h-9 w-full rounded-4xl border px-3 py-1 text-base outline-none focus-visible:ring-[3px] aria-invalid:ring-[3px] md:text-sm",
          className,
        )}
      />
    );
  }

  return (
    <PopoverRoot open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-invalid={invalid || undefined}
            data-cy={dataCy}
            data-value={value}
            className={cn(
              "w-full justify-start text-left font-normal",
              !date && "text-muted-foreground",
              className,
            )}
          />
        }
      >
        <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
        {date ? format(date, displayFormat, { locale: locale === "de" ? de : enUS }) : <span>{placeholder}</span>}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date ?? minDate}
          onSelect={(selected) => {
            if (!selected) return;
            onChange(toLocalDateString(selected));
            setOpen(false);
          }}
          disabled={minDate ? { before: minDate } : undefined}
          captionLayout="dropdown"
          startMonth={minDate ?? new Date(1900, 0)}
          endMonth={new Date(2100, 11)}
        />
      </PopoverContent>
    </PopoverRoot>
  );
}
