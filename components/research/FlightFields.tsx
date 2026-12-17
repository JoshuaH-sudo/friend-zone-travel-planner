"use client";

import { useLocale, useTranslations } from "next-intl";
import { Clock, Plane } from "lucide-react";
import { Label } from "@/components/ui/label";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { TimezonePicker } from "@/components/ui/timezone-picker";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { parseStoredDateTime } from "@/lib/datetime-utils";
import { cn } from "@/lib/utils";
import {
  STOP_CHOICES,
  durationParts,
  legMinutes,
  type FlightDetails,
  type FlightDraft,
  type FlightLeg,
  type LegDraft,
} from "@/lib/saved-items/flight";

type Direction = "outbound" | "return";

/** "Direct", "1 stop", "2 stops", "3+ stops". */
function useStopsLabel() {
  const t = useTranslations("research.flight");
  return (stops: number) =>
    stops >= 3
      ? t("stopsMore", { count: 3 })
      : t("stopsCount", { count: stops });
}

/** "8h 15m", or undefined when the leg's times can't give one. */
function useDurationLabel() {
  const t = useTranslations("research.flight");
  return (leg: FlightLeg) => {
    const minutes = legMinutes(leg);
    return minutes !== undefined && minutes > 0
      ? t("durationValue", durationParts(minutes))
      : undefined;
  };
}

/**
 * Departure and arrival times, each with its time zone, and stops for the
 * outbound flight and, for a round trip, the return. The duration is worked
 * out as the times change.
 */
export function FlightFields({
  idPrefix,
  value,
  onChange,
}: {
  /** Prefix for the inputs' ids, unique on the page. */
  idPrefix: string;
  value: FlightDraft;
  onChange: (draft: FlightDraft) => void;
}) {
  const t = useTranslations("research.flight");

  const setTrip = (hasReturn: boolean) => {
    const back = value.return;
    // A blank return starts in the outbound's zones, swapped.
    const blank = !back.depart && !back.arrive && back.stops === "";
    onChange({
      ...value,
      hasReturn,
      return:
        hasReturn && blank
          ? {
              ...back,
              departZone: value.outbound.arriveZone,
              arriveZone: value.outbound.departZone,
            }
          : back,
    });
  };

  return (
    <div className="space-y-3" data-cy="flight-fields">
      <div
        role="radiogroup"
        aria-label={t("tripType")}
        className="bg-muted inline-flex rounded-full p-0.5"
        data-cy="flight-trip-type"
      >
        {([false, true] as const).map((hasReturn) => (
          <button
            key={String(hasReturn)}
            type="button"
            role="radio"
            aria-checked={value.hasReturn === hasReturn}
            onClick={() => setTrip(hasReturn)}
            className={cn(
              "focus-visible:ring-ring/50 rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-[3px]",
              value.hasReturn === hasReturn
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-cy={`flight-trip-${hasReturn ? "return" : "one-way"}`}
          >
            {t(hasReturn ? "roundTrip" : "oneWay")}
          </button>
        ))}
      </div>
      <LegFields
        idPrefix={idPrefix}
        direction="outbound"
        leg={value.outbound}
        onChange={(outbound) => onChange({ ...value, outbound })}
      />
      {value.hasReturn && (
        <LegFields
          idPrefix={idPrefix}
          direction="return"
          leg={value.return}
          onChange={(back) => onChange({ ...value, return: back })}
        />
      )}
    </div>
  );
}

function LegFields({
  idPrefix,
  direction,
  leg,
  onChange,
}: {
  idPrefix: string;
  direction: Direction;
  leg: LegDraft;
  onChange: (leg: LegDraft) => void;
}) {
  const t = useTranslations("research.flight");
  const stopsLabel = useStopsLabel();
  const id = (key: string) => `${idPrefix}-${direction}-${key}`;
  const cy = (key: string) => `flight-${direction}-${key}`;
  const set = (key: keyof LegDraft) => (v: string) =>
    onChange({ ...leg, [key]: v });
  const stops = leg.stops === "" ? undefined : Number(leg.stops);
  const minutes = legMinutes({ ...leg, stops });

  const time = (which: "depart" | "arrive") => {
    const zone = which === "depart" ? "departZone" : "arriveZone";
    return (
      <div className="space-y-1">
        <Label htmlFor={id(which)} className="text-xs">
          {t(which === "depart" ? "departure" : "arrival")}
        </Label>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-0 flex-1" data-cy={cy(which)}>
            <DateTimePicker
              id={id(which)}
              value={leg[which] || undefined}
              onChange={set(which)}
              placeholder={t(which === "depart" ? "departure" : "arrival")}
            />
          </div>
          <div
            className="min-w-0"
            title={t(which === "depart" ? "departureZone" : "arrivalZone")}
            data-cy={cy(`${which}-zone`)}
          >
            <TimezonePicker value={leg[zone]} onValueChange={set(zone)} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <fieldset className="space-y-2 rounded-lg border p-3" data-cy={cy("leg")}>
      <legend className="px-1 text-sm font-medium">{t(direction)}</legend>
      {time("depart")}
      {time("arrive")}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="space-y-1">
          <Label htmlFor={id("stops")} className="text-xs">
            {t("stops")}
          </Label>
          <NativeSelect
            id={id("stops")}
            value={leg.stops}
            onChange={(e) => set("stops")(e.target.value)}
            data-cy={cy("stops")}
          >
            <NativeSelectOption value="">{t("stopsUnset")}</NativeSelectOption>
            {STOP_CHOICES.map((n) => (
              <NativeSelectOption key={n} value={String(n)}>
                {stopsLabel(n)}
              </NativeSelectOption>
            ))}
            {stops !== undefined && stops > STOP_CHOICES.at(-1)! && (
              <NativeSelectOption value={leg.stops}>
                {t("stopsCount", { count: stops })}
              </NativeSelectOption>
            )}
          </NativeSelect>
        </div>
        <p
          className={cn(
            "flex items-center gap-1.5 pb-2 text-sm",
            minutes !== undefined && minutes <= 0
              ? "text-destructive"
              : minutes === undefined && "text-muted-foreground",
          )}
          aria-live="polite"
          data-cy={cy("duration")}
        >
          <Clock className="size-3.5 shrink-0" aria-hidden />
          {minutes === undefined
            ? t("durationNeedsTimes")
            : minutes <= 0
              ? t("arrivalBeforeDeparture")
              : `${t("duration")}: ${t("durationValue", durationParts(minutes))}`}
        </p>
      </div>
    </fieldset>
  );
}

/**
 * One line per leg: "Outbound · 10 Mar, 10:00 → 13:00 · 8h 00m · Direct".
 * Times are shown as entered, in their own time zones. `compact` leaves out
 * the times, for small cards.
 */
export function FlightSummary({
  flight,
  compact = false,
  className,
}: {
  flight: FlightDetails;
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("research.flight");
  const locale = useLocale();
  const stopsLabel = useStopsLabel();
  const durationLabel = useDurationLabel();
  const legs = (
    [
      ["outbound", flight.outbound],
      ["return", flight.return],
    ] as const
  ).filter((entry): entry is [Direction, FlightLeg] => Boolean(entry[1]));

  const day = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  });
  const clock = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const hasTime = (v?: string) => Boolean(v && v.length > 10);

  /** "10 Mar, 10:00 → 13:00 +1" from the leg's own wall times. */
  const times = (leg: FlightLeg) => {
    const depart = leg.depart ? parseStoredDateTime(leg.depart) : undefined;
    const arrive = leg.arrive ? parseStoredDateTime(leg.arrive) : undefined;
    if (!depart) return undefined;
    const start = hasTime(leg.depart)
      ? `${day.format(depart)}, ${clock.format(depart)}`
      : day.format(depart);
    if (!arrive) return start;
    const days = Math.round(
      (Date.UTC(arrive.getFullYear(), arrive.getMonth(), arrive.getDate()) -
        Date.UTC(depart.getFullYear(), depart.getMonth(), depart.getDate())) /
        86_400_000,
    );
    const end = hasTime(leg.arrive)
      ? `${clock.format(arrive)}${days > 0 ? ` ${t("nextDay", { count: days })}` : ""}`
      : day.format(arrive);
    return `${start} → ${end}`;
  };

  return (
    <div className={cn("space-y-0.5", className)} data-cy="flight-summary">
      {legs.map(([direction, leg]) => {
        const parts = [
          legs.length > 1 || !compact ? t(direction) : undefined,
          compact ? undefined : times(leg),
          durationLabel(leg),
          leg.stops !== undefined ? stopsLabel(leg.stops) : undefined,
        ].filter(Boolean);
        // Compact cards skip a leg with no duration or stops to show.
        if (compact && !durationLabel(leg) && leg.stops === undefined) {
          return null;
        }
        return (
          <p
            key={direction}
            className="text-muted-foreground flex items-center gap-1.5"
            data-cy={`flight-summary-${direction}`}
          >
            <Plane
              className={cn(
                "size-3.5 shrink-0",
                direction === "return" && "rotate-180",
              )}
              aria-hidden
            />
            <span>{parts.join(" · ")}</span>
          </p>
        );
      })}
    </div>
  );
}
