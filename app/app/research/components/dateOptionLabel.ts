"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";
import { parseLocalDate } from "@/components/ui/date-picker";

/**
 * Formats a date option as a short range, e.g. "10 – 14 Mar", or returns
 * undefined when it has no valid range.
 */
export function useRangeLabel() {
  const locale = useLocale();
  return useCallback(
    (option: { checkIn: string; checkOut: string }) => {
      const start = parseLocalDate(option.checkIn);
      const end = parseLocalDate(option.checkOut);
      if (!start || !end || end <= start) return undefined;
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
      }).formatRange(start, end);
    },
    [locale],
  );
}
