"use client";

import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import type { SavedItemKind } from "@/lib/rxdb-schema";

export type DatesDraft = { start: string; end: string };

/**
 * The date pickers for a kind other than a flight (whose dates come from
 * its legs): check-in and check-out for a stay, a day for an activity, and
 * a labelled departure and arrival for a train. Nothing for a link or note.
 * A stay's or activity's picker gets `id` and `dataCy`, so the caller can
 * label it.
 */
export function ItemDateFields({
  id,
  kind,
  value,
  onChange,
  dataCy,
}: {
  id: string;
  kind: SavedItemKind;
  value: DatesDraft;
  onChange: (value: DatesDraft) => void;
  dataCy?: string;
}) {
  const t = useTranslations("research");
  const placeholder = t("form.datePlaceholder");

  if (kind === "stay") {
    return (
      <DateRangePicker
        id={id}
        from={value.start}
        to={value.end}
        onChange={({ from, to }) => onChange({ start: from, end: to })}
        placeholder={placeholder}
        data-cy={dataCy}
      />
    );
  }
  if (kind === "activity") {
    return (
      <DatePicker
        id={id}
        value={value.start}
        onChange={(start) => onChange({ ...value, start })}
        placeholder={placeholder}
        data-cy={dataCy}
      />
    );
  }
  if (kind !== "train") return null;
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <div className="space-y-1">
        <Label htmlFor={`${id}-departure`}>{t("form.departure")}</Label>
        <DateTimePicker
          id={`${id}-departure`}
          value={value.start || undefined}
          onChange={(start) => onChange({ ...value, start })}
          placeholder={placeholder}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${id}-arrival`}>{t("form.arrival")}</Label>
        <DateTimePicker
          id={`${id}-arrival`}
          value={value.end || undefined}
          onChange={(end) => onChange({ ...value, end })}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}
