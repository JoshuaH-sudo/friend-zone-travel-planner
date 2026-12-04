"use client";

import { useTranslations } from "next-intl";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  MAX_DATE_OPTIONS,
  rangeNights,
  useSearchDates,
} from "./SearchDatesContext";
import { useRangeLabel } from "./dateOptionLabel";

/**
 * The candidate date ranges as chips (shown once there are two or more),
 * and the button that adds another.
 */
export function DateOptionChips() {
  const t = useTranslations("search.dateOptions");
  const { options, active, validOptions, setActive, addOption, removeOption } =
    useSearchDates();
  const rangeLabel = useRangeLabel();

  const activeValid = validOptions.some((o) => o.id === active.id);
  const canAdd = activeValid && options.length < MAX_DATE_OPTIONS;

  if (options.length < 2 && !canAdd) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" data-cy="date-options">
      {options.length >= 2 &&
        options.map((option, index) => {
          const label = rangeLabel(option) ?? t("newDates");
          const nights = rangeNights(option.checkIn, option.checkOut);
          const isActive = option.id === active.id;
          return (
            <div
              key={option.id}
              className={cn(
                "flex h-8 items-center rounded-4xl border pr-1 text-sm transition-colors",
                isActive
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-input/30 text-muted-foreground hover:bg-input/50",
              )}
              data-cy="date-option"
              data-index={index}
              data-active={isActive || undefined}
              data-from={option.checkIn || undefined}
              data-to={option.checkOut || undefined}
            >
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(option.id)}
                className="focus-visible:ring-ring/50 flex h-full items-center gap-1.5 rounded-l-4xl pl-3 font-medium outline-none focus-visible:ring-[3px]"
                data-cy="date-option-select"
              >
                <span>{label}</span>
                {nights > 0 && (
                  <span className="text-muted-foreground text-xs font-normal">
                    {t("nights", { count: nights })}
                  </span>
                )}
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="ml-1"
                aria-label={t("remove", { dates: label })}
                onClick={() => removeOption(option.id)}
                data-cy="date-option-remove"
              >
                <X className="text-muted-foreground size-3.5" />
              </Button>
            </div>
          );
        })}
      {canAdd && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={addOption}
          data-cy="date-option-add"
        >
          <Plus className="h-4 w-4" aria-hidden />
          {t("add")}
        </Button>
      )}
    </div>
  );
}
