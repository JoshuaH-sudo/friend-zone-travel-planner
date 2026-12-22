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
import { useCallback, useMemo, useState } from "react";
import type { OwnPlace } from "@/lib/places/match";
import type { BoardPlace } from "@/lib/rxdb-schema";
import { useAirportData, type AirportData } from "@/lib/places/useAirportData";
import type { PlaceRef } from "@/lib/places/types";
import {
  PlaceCombobox,
  type PlaceName,
} from "@/components/places/PlaceCombobox";
import { useTripStopPlaces } from "@/components/places/useTripStopPlaces";
import { AirportCodeCombobox } from "@/app/app/research/components/AirportCodeCombobox";
import {
  useAirportAutofill,
  type CodeState,
} from "@/app/app/research/components/useAirportAutofill";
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
 * Airports, departure and arrival times (each with its time zone) and stops
 * for the outbound flight and, for a round trip, the return. The duration
 * is worked out as the times change.
 */
export function FlightFields({
  idPrefix,
  value,
  onChange,
  places = [],
  onCreatePlace,
}: {
  /** Prefix for the inputs' ids, unique on the page. */
  idPrefix: string;
  /**
   * The board's places, suggested first in From and To as in the search
   * form; a place's saved airport code comes with it.
   */
  places?: BoardPlace[];
  /** Offer to add typed text to the board's places, as the search does. */
  onCreatePlace?: (name: string) => void;
  value: FlightDraft;
  onChange: (draft: FlightDraft) => void;
}) {
  const t = useTranslations("research.flight");
  // Airport codes can be typed before (or without) the list loading.
  const airports = useAirportData();

  const setTrip = (hasReturn: boolean) => {
    const back = value.return;
    // A blank return flies the outbound's way back: airports and zones
    // swapped.
    const blank =
      !back.fromPlace &&
      !back.from &&
      !back.toPlace &&
      !back.to &&
      !back.depart &&
      !back.arrive &&
      back.stops === "";
    onChange({
      ...value,
      hasReturn,
      return:
        hasReturn && blank
          ? {
              ...back,
              fromPlace: value.outbound.toPlace,
              from: value.outbound.to,
              toPlace: value.outbound.fromPlace,
              to: value.outbound.from,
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
        airports={airports}
        places={places}
        onCreatePlace={onCreatePlace}
        leg={value.outbound}
        onChange={(outbound) => onChange({ ...value, outbound })}
      />
      {value.hasReturn && (
        <LegFields
          idPrefix={idPrefix}
          direction="return"
          airports={airports}
          places={places}
          onCreatePlace={onCreatePlace}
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
  airports,
  places,
  onCreatePlace,
  leg,
  onChange,
}: {
  idPrefix: string;
  direction: Direction;
  airports: AirportData | null;
  places: BoardPlace[];
  onCreatePlace?: (name: string) => void;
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
        {/* The row's own width picks the layout (it also sits in narrow
            columns on wide screens): stacked with the full zone name, then
            side by side with just the offset, then the full name again. The
            date always gets the room first. */}
        <div className="@container/time">
          <div className="flex flex-col gap-2 @xs/time:flex-row">
            <div className="min-w-0 @xs/time:flex-1" data-cy={cy(which)}>
              <DateTimePicker
                id={id(which)}
                value={leg[which] || undefined}
                onChange={set(which)}
                placeholder={t(which === "depart" ? "departure" : "arrival")}
              />
            </div>
            <div
              className="min-w-0 @xs/time:shrink-0 @md/time:max-w-1/2"
              title={t(which === "depart" ? "departureZone" : "arrivalZone")}
              data-cy={cy(`${which}-zone`)}
            >
              <TimezonePicker
                value={leg[zone]}
                onValueChange={set(zone)}
                className="w-full"
                labelClassName="@xs/time:hidden @md/time:flex"
                shortLabelClassName="hidden @xs/time:inline @md/time:hidden"
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <fieldset className="space-y-2 rounded-lg border p-3" data-cy={cy("leg")}>
      <legend className="px-1 text-sm font-medium">{t(direction)}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(["from", "to"] as const).map((which) => {
          const place = which === "from" ? "fromPlace" : "toPlace";
          return (
            <PlaceCodeField
              key={which}
              which={which}
              id={id(which)}
              cy={cy(which)}
              airports={airports}
              places={places}
              onCreatePlace={onCreatePlace}
              place={leg[place]}
              code={leg[which]}
              onPlaceChange={set(place)}
              onCodeChange={set(which)}
            />
          );
        })}
      </div>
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
 * A place with its airport code, as in the search form: the place offers
 * the board's places, the user's trip stops and cities, and fills the code
 * in (a board place's saved one, else the nearest airport) until the user
 * types one.
 */
function PlaceCodeField({
  which,
  id,
  cy,
  airports,
  places,
  onCreatePlace,
  place,
  code,
  onPlaceChange,
  onCodeChange,
}: {
  which: "from" | "to";
  id: string;
  cy: string;
  airports: AirportData | null;
  places: BoardPlace[];
  onCreatePlace?: (name: string) => void;
  place: string;
  code: string;
  onPlaceChange: (place: string) => void;
  onCodeChange: (code: string) => void;
}) {
  const t = useTranslations("research.flight");
  const tripStops = useTripStopPlaces();
  const ownPlaces = useMemo<OwnPlace[]>(
    () => [
      ...places.map((p): OwnPlace => ({ group: "board", label: p.name })),
      ...tripStops,
    ],
    [places, tripStops],
  );
  const savedCodeFor = useCallback(
    (name: string) => {
      const wanted = name.trim().toLowerCase();
      return places.find((p) => p.name.trim().toLowerCase() === wanted)
        ?.airportCode;
    },
    [places],
  );
  const name: PlaceName = which === "from" ? "origin" : "destination";
  const [picked, setPicked] = useState<PlaceRef>();
  // A saved code stays while its place does; a new place (or a blank
  // code) fills the code in from the nearest airport.
  const [state, setState] = useState<CodeState>(() =>
    code
      ? { source: "place", forPlace: place.trim() }
      : { source: "auto", forPlace: "" },
  );
  const match = useAirportAutofill({
    index: airports,
    place,
    picked,
    code,
    state,
    setCode: (next, nextState) => {
      setState(nextState);
      if (next !== code) onCodeChange(next);
    },
    savedCodeFor,
  });
  const label = t(which);

  return (
    <div className="col-span-2 flex items-start gap-2">
      <div className="min-w-0 flex-1 space-y-1">
        <Label htmlFor={`${id}-place`} className="text-xs">
          {label}
        </Label>
        <PlaceCombobox
          field={{
            name,
            id: `${id}-place`,
            value: place,
            onChange: onPlaceChange,
            onBlur: () => {},
            invalid: false,
            placeholder: t("placePlaceholder"),
            "data-cy": `${cy}Place`,
            required: false,
          }}
          place={picked}
          onPlaceChange={setPicked}
          ownPlaces={ownPlaces}
          onCreate={onCreatePlace}
        />
      </div>
      <div className="w-20 shrink-0 space-y-1">
        <Label htmlFor={id} className="text-xs">
          {t("code")}
        </Label>
        <AirportCodeCombobox
          id={id}
          className="w-full"
          index={airports?.airports ?? null}
          suggestions={match?.options ?? []}
          value={code}
          onChange={(next) => {
            onCodeChange(next.toUpperCase());
            setState({ source: "manual", forPlace: place.trim() });
          }}
          onBlur={() => {
            // A box left empty goes back to filling itself in.
            if (!code.trim())
              setState({ source: "auto", forPlace: place.trim() });
          }}
          placeholder={t("airportPlaceholder")}
          aria-label={t(which === "from" ? "fromAirport" : "toAirport")}
          data-cy={cy}
        />
      </div>
    </div>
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
        // "Potsdam (BER)"; cards short on room show just the code.
        const end = (place?: string, code?: string) =>
          compact
            ? (code ?? place ?? "?")
            : place && code
              ? `${place} (${code})`
              : (place ?? code ?? "?");
        const route =
          leg.from || leg.to || leg.fromPlace || leg.toPlace
            ? `${end(leg.fromPlace, leg.from)} → ${end(leg.toPlace, leg.to)}`
            : undefined;
        const parts = [
          legs.length > 1 || !compact ? t(direction) : undefined,
          route,
          compact ? undefined : times(leg),
          durationLabel(leg),
          leg.stops !== undefined ? stopsLabel(leg.stops) : undefined,
        ].filter(Boolean);
        // Compact cards skip a leg with nothing but its name to show.
        if (
          compact &&
          !route &&
          !durationLabel(leg) &&
          leg.stops === undefined
        ) {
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
