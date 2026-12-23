"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Controller, useForm } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowDownUp, BedDouble, Plane, TrainFront } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/lib/SettingsProvider";
import {
  DatePicker,
  parseLocalDate,
  toLocalDateString,
} from "@/components/ui/date-picker";
import {
  ACCOMMODATION_LIMITS,
  accommodationProviderFields,
  PRICE_RANGE,
  toAccommodationSearch,
  type AccommodationSearchInput,
  type StayField,
} from "@/lib/booking-links";
import {
  AIRPORT_CODE_REGEX,
  CABIN_CLASSES,
  flightProviderFields,
  toFlightSearch,
  type CabinClass,
  type FlightField,
  type TripType,
} from "@/lib/flight-links";
import {
  RAIL_CLASSES,
  toTrainSearch,
  trainProviderFields,
  type RailClass,
  type TrainField,
} from "@/lib/train-links";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { optionForCode, type AirportResolution } from "@/lib/places/airports";
import { useAirportData } from "@/lib/places/useAirportData";
import type { OwnPlace } from "@/lib/places/match";
import type { PlaceRef } from "@/lib/places/types";
import {
  PlaceCombobox,
  type PlaceName,
} from "@/components/places/PlaceCombobox";
import { useTripStopPlaces } from "@/components/places/useTripStopPlaces";
import { AirportCodeCombobox, useAirportLabel } from "./AirportCodeCombobox";
import { useAirportAutofill, type CodeState } from "./useAirportAutofill";
import { useSearchDates, useSearchPlaces } from "./SearchDatesContext";
import { DateOptionChips } from "./DateOptionChips";
import { ProviderLinks } from "./ProviderLinks";
import { fieldHintProps, hintClass } from "./fieldHint";
import { CreateBoardFromSearch } from "./CreateBoardFromSearch";
import { useRangeLabel } from "./dateOptionLabel";
import {
  accommodationCatalog,
  flightCatalog,
  trainCatalog,
} from "./useProviderList";

const MAX_CHILDREN = ACCOMMODATION_LIMITS.children.max;
const KIND_STORAGE_KEY = "fzt-search-kind";

export type SearchKind = "stays" | "flights" | "trains";
const SEARCH_KINDS: readonly SearchKind[] = ["stays", "flights", "trains"];

/** The form fields each provider's link carries, by tab and provider id. */
const PROVIDER_FIELDS: Record<SearchKind, Record<string, readonly string[]>> = {
  stays: accommodationProviderFields,
  flights: flightProviderFields,
  trains: trainProviderFields,
};

/**
 * Everything the searches need. Destination, travellers and dates (from
 * the date options) are shared, so they carry over when switching tabs;
 * origin and trip type are shared by flights and trains. Rooms and price
 * are for stays, codes, cabin and direct-only for flights, and class for
 * trains. Currency comes from Settings.
 */
export type TravelSearchValues = Omit<
  AccommodationSearchInput,
  "currency" | "checkIn" | "checkOut"
> & {
  origin: string;
  originCode: string;
  destinationCode: string;
  tripType: TripType;
  cabin: CabinClass;
  directOnly: boolean;
  railClass: RailClass;
  /** Direct trains only; kept apart from the flights' direct-only. */
  trainDirectOnly: boolean;
};

const defaultValues: TravelSearchValues = {
  destination: "",
  adults: 2,
  children: 0,
  rooms: 1,
  childAges: [],
  priceRange: [PRICE_RANGE.min, PRICE_RANGE.max],
  origin: "",
  originCode: "",
  destinationCode: "",
  tripType: "return",
  cabin: "economy",
  directOnly: false,
  railClass: "second",
  trainDirectOnly: false,
};

/** Clamp a possibly-NaN child count into the renderable range. */
function childCount(value: number): number {
  if (!Number.isInteger(value)) return 0;
  return Math.min(Math.max(value, 0), MAX_CHILDREN);
}

type CodeName = "originCode" | "destinationCode";

/** The last tab the user picked, kept between visits. */
function useSearchKind() {
  const [kind, setKind] = useState<SearchKind>("stays");
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(KIND_STORAGE_KEY);
      const known = SEARCH_KINDS.find((k) => k === stored);
      if (known) setKind(known);
    } catch {
      // Storage unavailable: start on stays.
    }
  }, []);
  const choose = (next: SearchKind) => {
    setKind(next);
    try {
      window.localStorage.setItem(KIND_STORAGE_KEY, next);
    } catch {
      // Storage full or unavailable: the choice holds for this visit.
    }
  };
  return [kind, choose] as const;
}

/**
 * Stays, flights and trains searches in one form, switched with tabs above
 * it. Details they share move with the user between tabs; each tab opens
 * prefilled searches on its own providers.
 */
export function TravelSearchForm({
  initialValues,
  createBoard = false,
  boardPlaces,
  onCreatePlace,
  onPlaceTextChange,
  savedCodeFor,
  onCodeChosen,
}: {
  /** A board's places, suggested first in both place fields. */
  boardPlaces?: string[];
  /** Offer to add typed text as a new board place. */
  onCreatePlace?: (name: string) => void;
  /** The text of a place field changed. */
  onPlaceTextChange?: (which: PlaceName, value: string) => void;
  /** Starting values, e.g. a board's place and travellers. */
  initialValues?: Partial<TravelSearchValues>;
  /** Offer to start a board from this search. */
  createBoard?: boolean;
  /**
   * An airport code saved for a place, e.g. a board place's; used for
   * both From and To. Pass a stable function (useCallback).
   */
  savedCodeFor?: (place: string) => string | undefined;
  /** The user chose an airport code for a place, or cleared it (""). */
  onCodeChosen?: (which: PlaceName, place: string, code: string) => void;
} = {}) {
  const t = useTranslations("search");
  const tf = useTranslations("search.flights");
  const tt = useTranslations("search.trains");
  const locale = useLocale();
  const { defaultCurrency, homeAirport } = useSettings();
  const ta = useTranslations("search.flights.airport");
  const airportLabel = useAirportLabel();
  const [kind, setKind] = useSearchKind();
  const rangeLabel = useRangeLabel();
  /**
   * The provider whose link is hovered or focused, if any, and its tab. A
   * hover from another tab is ignored, however the tab changed (a click, or
   * "Use in search" on a saved link).
   */
  const [hover, setHover] = useState<{ kind: SearchKind; id: string } | null>(
    null,
  );
  const setHintProvider = useCallback(
    (id: string | null) => setHover(id ? { kind, id } : null),
    [kind],
  );
  const hintFields = useMemo(
    () =>
      hover?.kind === kind
        ? new Set<string>(PROVIDER_FIELDS[kind][hover.id] ?? [])
        : null,
    [hover, kind],
  );
  /** Props for a field's wrapper while one of its tab's providers is hovered. */
  const hint = <F extends string>(fields: F[], className?: string) =>
    hintClass(fieldHintProps(hintFields, fields), className);
  const stayHint = hint<StayField>;
  const flightHint = hint<FlightField>;
  const trainHint = hint<TrainField>;
  /** Above each tab's links: hovering a site shows the fields it fills in. */
  const providersNote = (
    <p
      className="text-muted-foreground text-xs"
      data-cy={`${kind.slice(0, -1)}-providers-note`}
    >
      {t("providersNote")}
    </p>
  );

  const schema = useMemo(() => {
    const count = (min: number, max: number, message: string) =>
      z
        .number({ error: message })
        .int(message)
        .min(min, message)
        .max(max, message);
    const code = z
      .string()
      .trim()
      .refine(
        (value) => value === "" || AIRPORT_CODE_REGEX.test(value),
        tf("errors.codeInvalid"),
      );
    return z.object({
      destination: z.string().trim().min(1, t("errors.destinationRequired")),
      adults: count(1, 30, t("errors.adultsRange")),
      children: count(0, MAX_CHILDREN, t("errors.childrenRange")),
      rooms: count(1, 30, t("errors.roomsRange")),
      childAges: z.array(count(0, 17, t("errors.childAgeRequired"))),
      priceRange: z.tuple([z.number(), z.number()]),
      origin: z.string().trim().min(1, tf("errors.originRequired")),
      originCode: code,
      destinationCode: code,
      tripType: z.enum(["return", "oneWay"]),
      cabin: z.enum(CABIN_CLASSES),
      directOnly: z.boolean(),
      trainDirectOnly: z.boolean(),
      railClass: z.enum(RAIL_CLASSES),
    });
  }, [t, tf]);

  const {
    register,
    control,
    watch,
    setValue,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<TravelSearchValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...defaultValues, ...initialValues },
    // No submit step: check fields as they change.
    mode: "onChange",
  });

  // Keep one age input per child.
  const children = childCount(watch("children"));
  useEffect(() => {
    const ages = getValues("childAges") ?? [];
    if (ages.length !== children) {
      setValue(
        "childAges",
        Array.from({ length: children }, (_, i) => ages[i] ?? NaN),
      );
    }
    // Validate at once so an empty age shows why children are left out of
    // the links.
    if (children > 0) void trigger("childAges");
  }, [children, getValues, setValue, trigger]);

  const { options, active, validOptions, activeError, updateActive } =
    useSearchDates();

  // Places picked from the suggestions, kept for their coordinates.
  const [picked, setPicked] = useState<
    Partial<Record<PlaceName, PlaceRef | undefined>>
  >({});
  const tripStops = useTripStopPlaces();
  const ownPlaces = useMemo<OwnPlace[]>(
    () => [
      ...(boardPlaces ?? []).map(
        (label): OwnPlace => ({ group: "board", label }),
      ),
      ...tripStops,
    ],
    [boardPlaces, tripStops],
  );

  // Airport codes: filled from the places once the airport list has loaded,
  // which starts when the flights tab is first shown.
  const airports = useAirportData(kind === "flights");
  const [codeStates, setCodeStates] = useState<Record<CodeName, CodeState>>(
    () => ({
      // Codes passed in count as the user's; otherwise fill them in.
      originCode: initialValues?.originCode
        ? { source: "manual", forPlace: initialValues.origin ?? "" }
        : { source: "auto", forPlace: "" },
      destinationCode: initialValues?.destinationCode
        ? { source: "manual", forPlace: initialValues.destination ?? "" }
        : { source: "auto", forPlace: "" },
    }),
  );
  const setCode = useCallback(
    (name: CodeName, code: string, state: CodeState) => {
      setValue(name, code, { shouldValidate: true });
      setCodeStates((states) => ({ ...states, [name]: state }));
    },
    [setValue],
  );
  const setOriginCode = useCallback(
    (code: string, state: CodeState) => setCode("originCode", code, state),
    [setCode],
  );
  const setDestinationCode = useCallback(
    (code: string, state: CodeState) => setCode("destinationCode", code, state),
    [setCode],
  );

  // Start from the home airport when nothing else says where from.
  const homeApplied = useRef(false);
  useEffect(() => {
    if (!homeAirport || homeApplied.current) return;
    homeApplied.current = true;
    if (getValues("origin")?.trim() || getValues("originCode")?.trim()) return;
    setValue("origin", homeAirport.label, { shouldValidate: true });
    setOriginCode(homeAirport.code, {
      source: "home",
      forPlace: homeAirport.label,
    });
  }, [homeAirport, getValues, setValue, setOriginCode]);

  // Links are rebuilt on every change from whatever is currently valid.
  const values = watch();

  // New saved links take the search's destination and airports.
  const { setPlaces, prefill } = useSearchPlaces();
  const validCode = (code?: string) =>
    code && AIRPORT_CODE_REGEX.test(code.trim())
      ? code.trim().toUpperCase()
      : undefined;
  const placesOrigin = values.origin?.trim() || undefined;
  const placesDestination = values.destination?.trim() || undefined;
  const placesFrom = validCode(values.originCode);
  const placesTo = validCode(values.destinationCode);
  const roundTrip = values.tripType !== "oneWay";
  useEffect(() => {
    setPlaces({
      origin: placesOrigin,
      destination: placesDestination,
      originCode: placesFrom,
      destinationCode: placesTo,
      roundTrip,
    });
  }, [
    setPlaces,
    placesOrigin,
    placesDestination,
    placesFrom,
    placesTo,
    roundTrip,
  ]);

  // A saved link asked to fill the form ("Use in search"). Its dates are
  // already in the date options; this sets the fields it holds, once.
  const rootRef = useRef<HTMLDivElement>(null);
  const [prefillStatus, setPrefillStatus] = useState("");
  // A request made before this form mounted is not this visit's to apply.
  const appliedPrefill = useRef(prefill?.id ?? 0);
  useEffect(() => {
    if (!prefill || prefill.id === appliedPrefill.current) return;
    appliedPrefill.current = prefill.id;
    const { values: fill } = prefill;
    const set = { shouldValidate: true, shouldDirty: true } as const;
    for (const name of ["origin", "destination"] as const) {
      const place = fill[name];
      if (place === undefined) continue;
      setValue(name, place, set);
      // Coordinates picked for the old text no longer apply.
      setPicked((all) => ({ ...all, [name]: undefined }));
      // Nor does a code kept for the old place: let autofill find one.
      if (fill[`${name}Code`] === undefined) {
        setCode(`${name}Code`, "", { source: "auto", forPlace: "" });
      }
      // Tell the page, as typing would (e.g. a board's saved links follow it).
      onPlaceTextChange?.(name, place);
    }
    // Codes from the link count as the user's, so autofill keeps them.
    if (fill.originCode !== undefined) {
      setOriginCode(fill.originCode, {
        source: "manual",
        forPlace: fill.origin ?? getValues("origin") ?? "",
      });
    }
    if (fill.destinationCode !== undefined) {
      setDestinationCode(fill.destinationCode, {
        source: "manual",
        forPlace: fill.destination ?? getValues("destination") ?? "",
      });
    }
    if (fill.tripType) setValue("tripType", fill.tripType, set);
    if (fill.kind) setKind(fill.kind);
    setPrefillStatus(t("savedStays.usedInSearch", { name: prefill.from }));
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [
    prefill,
    setValue,
    getValues,
    setCode,
    onPlaceTextChange,
    setOriginCode,
    setDestinationCode,
    setKind,
    t,
  ]);

  // Swap From and To. Each place's pick, code and code state move with it,
  // so autofill still sees the code as set for its place and keeps it.
  const swapPlaces = () => {
    const [origin, destination, originCode, destinationCode] = getValues([
      "origin",
      "destination",
      "originCode",
      "destinationCode",
    ]);
    const set = { shouldDirty: true } as const;
    setValue("origin", destination ?? "", set);
    setValue("destination", origin ?? "", set);
    setValue("originCode", destinationCode ?? "", set);
    setValue("destinationCode", originCode ?? "", set);
    setPicked((all) => ({ origin: all.destination, destination: all.origin }));
    setCodeStates((states) => ({
      originCode: states.destinationCode,
      destinationCode: states.originCode,
    }));
    onPlaceTextChange?.("origin", destination ?? "");
    onPlaceTextChange?.("destination", origin ?? "");
    // Re-check a field whose error is now stale, or one that took a value
    // whose error was showing on the other side. A field the swap left
    // empty gets no new error.
    const newValue = {
      origin: destination,
      destination: origin,
      originCode: destinationCode,
      destinationCode: originCode,
    };
    const other = {
      origin: "destination",
      destination: "origin",
      originCode: "destinationCode",
      destinationCode: "originCode",
    } as const;
    const recheck = (
      ["origin", "destination", "originCode", "destinationCode"] as const
    ).filter(
      (name) =>
        errors[name] || (errors[other[name]] && newValue[name]?.trim()),
    );
    if (recheck.length > 0) void trigger(recheck);
  };

  const originMatch = useAirportAutofill({
    index: airports,
    place: values.origin ?? "",
    picked: picked.origin,
    code: values.originCode ?? "",
    state: codeStates.originCode,
    setCode: setOriginCode,
    savedCodeFor,
  });
  const destinationMatch = useAirportAutofill({
    index: airports,
    place: values.destination ?? "",
    picked: picked.destination,
    code: values.destinationCode ?? "",
    state: codeStates.destinationCode,
    setCode: setDestinationCode,
    savedCodeFor,
  });
  const matches: Record<PlaceName, AirportResolution | null> = {
    origin: originMatch,
    destination: destinationMatch,
  };

  // Stays: one search per valid date option.
  const staySearchFor = (dates: { checkIn: string; checkOut: string }) =>
    toAccommodationSearch({
      ...values,
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      currency: defaultCurrency,
    });
  const staySearch = staySearchFor(active);
  const stayOptionSearches = validOptions.map((option) => ({
    id: option.id,
    label: rangeLabel(option) ?? "",
    detail: t("dateOptions.nights", { count: option.nights }),
    search: staySearchFor(option),
  }));

  // Flights: the date options' check-in and check-out are departure and
  // return. One-way trips compare departure days only.
  const oneWay = values.tripType === "oneWay";
  const flightSearchFor = (dates: { checkIn: string; checkOut: string }) =>
    toFlightSearch({
      ...values,
      departDate: dates.checkIn,
      returnDate: dates.checkOut,
    });
  const flightSearch = flightSearchFor(active);
  const dayLabel = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  });
  /**
   * One search per date option. Return trips use the stays' valid date
   * ranges; one-way trips compare departure days only.
   */
  const tripOptionSearches = <S,>(
    searchFor: (dates: { checkIn: string; checkOut: string }) => S,
  ) =>
    oneWay
      ? options
          .filter((option) => parseLocalDate(option.checkIn))
          .filter(
            (option, i, all) =>
              all.findIndex((o) => o.checkIn === option.checkIn) === i,
          )
          .map((option) => ({
            id: option.id,
            label: dayLabel.format(parseLocalDate(option.checkIn)),
            search: searchFor(option),
          }))
      : stayOptionSearches.map(({ id, label, detail }) => {
          const option = validOptions.find((o) => o.id === id)!;
          return { id, label, detail, search: searchFor(option) };
        });
  const flightOptionSearches = tripOptionSearches(flightSearchFor);

  // Trains: the same dates as flights.
  const trainSearchFor = (dates: { checkIn: string; checkOut: string }) =>
    toTrainSearch({
      ...values,
      directOnly: values.trainDirectOnly,
      departDate: dates.checkIn,
      returnDate: dates.checkOut,
    });
  const trainSearch = trainSearchFor(active);
  const trainOptionSearches = tripOptionSearches(trainSearchFor);

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: defaultCurrency,
      maximumFractionDigits: 0,
    }).format(amount);
  const [priceMin, priceMax] = values.priceRange;
  const priceText = t("priceRangeValue", {
    min: formatPrice(priceMin),
    max:
      priceMax >= PRICE_RANGE.max
        ? `${formatPrice(PRICE_RANGE.max)}+`
        : formatPrice(priceMax),
  });

  const today = toLocalDateString(new Date());

  const numberField = (
    name: "adults" | "children" | "rooms",
    min: number,
    max: number,
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`search-${name}`}>{t(name)}</Label>
      <Input
        id={`search-${name}`}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        aria-invalid={errors[name] ? true : undefined}
        data-cy={`search-${name}-input`}
        {...register(name, { valueAsNumber: true })}
      />
      <FieldError data-cy={`search-${name}-error`} errors={[errors[name]]} />
    </div>
  );

  const requiredMark = (
    <>
      <span className="text-destructive" aria-hidden>
        *
      </span>
      <span className="sr-only">({t("required")})</span>
    </>
  );

  const placeInput = (name: PlaceName) => {
    const placeholder =
      name === "origin" ? tf("originPlaceholder") : t("destinationPlaceholder");
    return (
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <PlaceCombobox
            field={{
              name,
              id: `search-${name}`,
              value: field.value ?? "",
              onChange: (value) => {
                field.onChange(value);
                onPlaceTextChange?.(name, value);
              },
              onBlur: field.onBlur,
              invalid: !!errors[name],
              placeholder,
            }}
            place={picked[name]}
            onPlaceChange={(place) =>
              setPicked((all) => ({ ...all, [name]: place }))
            }
            ownPlaces={ownPlaces}
            onCreate={onCreatePlace}
          />
        )}
      />
    );
  };

  const destinationInput = placeInput("destination");

  const destinationError = (
    <FieldError
      data-cy="search-destination-error"
      errors={[errors.destination]}
    />
  );

  const datesError = (
    <FieldError data-cy="search-dates-error">
      {activeError === "duplicate"
        ? t("errors.duplicateDates")
        : activeError === "checkOutAfterCheckIn"
          ? t("errors.checkOutAfterCheckIn")
          : null}
    </FieldError>
  );

  const childAgeFields = children > 0 && (
    <div className="grid gap-4 sm:grid-cols-3">
      {Array.from({ length: children }, (_, i) => (
        <div key={i} className="space-y-2">
          <Label htmlFor={`search-child-age-${i}`}>
            {t("childAge", { number: i + 1 })}
          </Label>
          <Input
            id={`search-child-age-${i}`}
            type="number"
            inputMode="numeric"
            min={0}
            max={17}
            step={1}
            aria-invalid={errors.childAges?.[i] ? true : undefined}
            data-cy={`search-child-age-input-${i}`}
            {...register(`childAges.${i}`, { valueAsNumber: true })}
          />
          <FieldError
            data-cy={`search-child-age-error-${i}`}
            errors={[errors.childAges?.[i]]}
          />
        </div>
      ))}
    </div>
  );

  /** A place field with its airport code beside it. */
  /** What the code box holds and why, or how to fill it. */
  const codeNote = (which: PlaceName, codeName: CodeName) => {
    const place = values[which]?.trim() ?? "";
    if (!airports || !place) return null;
    const code = (values[codeName] ?? "").trim().toUpperCase();
    const state = codeStates[codeName];
    const result = matches[which];
    let text: ReactNode = null;
    if (AIRPORT_CODE_REGEX.test(code)) {
      const option = optionForCode(airports.airports, code);
      if (!option) return null;
      const label = airportLabel(option);
      text =
        state.source === "auto"
          ? ta("autoPicked", { label })
          : state.source === "home"
            ? ta("home", { label })
            : state.source === "place"
              ? ta("savedForPlace", { label })
              : label;
    } else if (code) {
      return null;
    } else if (result && result.options.length > 0) {
      text = (
        <button
          type="button"
          className="text-primary font-medium underline-offset-4 hover:underline"
          onClick={() => document.getElementById(`search-${codeName}`)?.focus()}
          data-cy={`search-${codeName}-choose`}
        >
          {ta("choose", { place })}
        </button>
      );
    } else if (result) {
      text = ta("none", { place });
    } else {
      return null;
    }
    return (
      <p
        className="text-muted-foreground text-xs"
        aria-live="polite"
        data-cy={`search-${codeName}-note`}
      >
        {text}
      </p>
    );
  };

  const placeWithCode = (
    which: PlaceName,
    input: ReactNode,
    error: ReactNode,
  ) => {
    const codeName = which === "origin" ? "originCode" : "destinationCode";
    const place = values[which]?.trim() || tf(which);
    return (
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <Label htmlFor={`search-${which}`}>
              {tf(which)}
              {requiredMark}
            </Label>
            {input}
          </div>
          <div className="w-20 shrink-0 space-y-2">
            <Label htmlFor={`search-${codeName}`}>{tf("code")}</Label>
            <Controller
              control={control}
              name={codeName}
              render={({ field }) => (
                <AirportCodeCombobox
                  id={`search-${codeName}`}
                  className="w-full"
                  index={airports?.airports ?? null}
                  suggestions={matches[which]?.options ?? []}
                  value={field.value ?? ""}
                  onChange={(code, how) => {
                    field.onChange(code);
                    const placeText = values[which]?.trim() ?? "";
                    setCodeStates((states) => ({
                      ...states,
                      [codeName]: { source: "manual", forPlace: placeText },
                    }));
                    // Tell the board about whole codes and cleared boxes.
                    if (
                      onCodeChosen &&
                      placeText &&
                      (how === "picked" ||
                        code === "" ||
                        AIRPORT_CODE_REGEX.test(code))
                    ) {
                      onCodeChosen(which, placeText, code.toUpperCase());
                    }
                  }}
                  onBlur={() => {
                    field.onBlur();
                    // A box left empty goes back to filling itself in.
                    if (!getValues(codeName)?.trim()) {
                      setCodeStates((states) => ({
                        ...states,
                        [codeName]: {
                          source: "auto",
                          forPlace: values[which]?.trim() ?? "",
                        },
                      }));
                    }
                  }}
                  placeholder={
                    which === "origin" ? tf("codePlaceholder") : "LIS"
                  }
                  aria-label={tf(
                    which === "origin"
                      ? "originCodeLabel"
                      : "destinationCodeLabel",
                    { place },
                  )}
                  invalid={!!errors[codeName]}
                  data-cy={`search-${codeName}-input`}
                />
              )}
            />
          </div>
        </div>
        {error}
        {codeNote(which, codeName)}
        <FieldError
          data-cy={`search-${codeName}-error`}
          errors={[errors[codeName]]}
        />
      </div>
    );
  };

  const hasPlaces = Boolean(
    values.origin?.trim() && values.destination?.trim(),
  );

  const swapButton = (
    <div className="-my-3 flex justify-center">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className="rounded-full"
        onClick={swapPlaces}
        disabled={!values.origin?.trim() && !values.destination?.trim()}
        aria-label={t("swapPlaces")}
        title={t("swapPlaces")}
        data-cy="search-swap-places"
      >
        <ArrowDownUp aria-hidden />
      </Button>
    </div>
  );

  return (
    <div ref={rootRef} className="flex scroll-mt-4 flex-col gap-6">
      {/* Always present, so screen readers announce the message. */}
      <div role="status" className="empty:hidden">
        {prefillStatus && (
          <p
            className="bg-primary/10 text-primary rounded-xl px-3 py-2 text-sm font-medium"
            data-cy="search-prefill-status"
          >
            {prefillStatus}
          </p>
        )}
      </div>
      <Tabs
        value={kind}
        onValueChange={(value) => setKind(value as SearchKind)}
        className="gap-4"
      >
        <TabsList
          className="h-10! w-full"
          aria-label={t("tabs.label")}
          data-cy="search-kind-tabs"
        >
          <TabsTrigger value="stays" data-cy="search-kind-stays">
            <BedDouble aria-hidden />
            {t("tabs.stays")}
          </TabsTrigger>
          <TabsTrigger value="flights" data-cy="search-kind-flights">
            <Plane aria-hidden />
            {t("tabs.flights")}
          </TabsTrigger>
          <TabsTrigger value="trains" data-cy="search-kind-trains">
            <TrainFront aria-hidden />
            {t("tabs.trains")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stays" className="flex flex-col gap-6">
          <form
            noValidate
            onSubmit={(e) => e.preventDefault()}
            className="space-y-4"
            data-cy="accommodation-search-form"
          >
            <div {...stayHint(["destination"], "space-y-2")}>
              <Label htmlFor="search-destination">
                {t("destination")}
                {requiredMark}
              </Label>
              {destinationInput}
              {destinationError}
            </div>

            <div {...stayHint(["dates"], "space-y-2")}>
              <Label htmlFor="search-dates">{t("dates")}</Label>
              <DateRangePicker
                id="search-dates"
                from={active.checkIn}
                to={active.checkOut}
                min={today}
                onChange={updateActive}
                placeholder={t("datesPlaceholder")}
                invalid={!!activeError}
                data-cy="search-dates-input"
              />
              {datesError}
              <DateOptionChips />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div {...stayHint(["adults"])}>
                {numberField("adults", 1, 30)}
              </div>
              <div {...stayHint(["children"])}>
                {numberField("children", 0, MAX_CHILDREN)}
              </div>
              <div {...stayHint(["rooms"])}>{numberField("rooms", 1, 30)}</div>
            </div>

            {childAgeFields && (
              <div {...stayHint(["children"])}>{childAgeFields}</div>
            )}

            <div {...stayHint(["price"], "space-y-3")}>
              <div className="flex items-baseline justify-between gap-2">
                <Label id="search-price-label">{t("priceRange")}</Label>
                <span
                  className="text-muted-foreground text-sm"
                  aria-live="polite"
                  data-cy="search-price-value"
                >
                  {priceText}
                </span>
              </div>
              <Controller
                control={control}
                name="priceRange"
                render={({ field }) => (
                  <Slider
                    aria-labelledby="search-price-label"
                    value={field.value}
                    onValueChange={(value) =>
                      field.onChange(value as [number, number])
                    }
                    min={PRICE_RANGE.min}
                    max={PRICE_RANGE.max}
                    step={PRICE_RANGE.step}
                    largeStep={100}
                    minStepsBetweenValues={1}
                    getThumbLabel={(index) =>
                      index === 0 ? t("priceMinLabel") : t("priceMaxLabel")
                    }
                    getThumbValueText={(value) =>
                      value >= PRICE_RANGE.max
                        ? `${formatPrice(PRICE_RANGE.max)}+`
                        : formatPrice(value)
                    }
                    data-cy="search-price-slider"
                  />
                )}
              />
            </div>
          </form>

          {values.destination?.trim() ? (
            <ProviderLinks
              catalog={accommodationCatalog}
              search={staySearch}
              optionSearches={stayOptionSearches}
              note={providersNote}
              onProviderHover={setHintProvider}
            />
          ) : (
            <p
              className="text-muted-foreground bg-secondary/60 rounded-xl p-4 text-sm"
              data-cy="provider-links-need-destination"
            >
              {t("needDestination")}
            </p>
          )}
        </TabsContent>

        <TabsContent value="flights" className="flex flex-col gap-6">
          <form
            noValidate
            onSubmit={(e) => e.preventDefault()}
            className="space-y-4"
            data-cy="flight-search-form"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div {...flightHint(["tripType"], "space-y-2")}>
                <Label htmlFor="search-trip-type">{tf("tripType")}</Label>
                <NativeSelect
                  id="search-trip-type"
                  className="w-full"
                  data-cy="search-trip-type-select"
                  {...register("tripType")}
                >
                  <NativeSelectOption value="return">
                    {tf("return")}
                  </NativeSelectOption>
                  <NativeSelectOption value="oneWay">
                    {tf("oneWay")}
                  </NativeSelectOption>
                </NativeSelect>
              </div>
              <div {...flightHint(["cabin"], "space-y-2")}>
                <Label htmlFor="search-cabin">{tf("cabin")}</Label>
                <NativeSelect
                  id="search-cabin"
                  className="w-full"
                  data-cy="search-cabin-select"
                  {...register("cabin")}
                >
                  {CABIN_CLASSES.map((cabin) => (
                    <NativeSelectOption key={cabin} value={cabin}>
                      {tf(`cabins.${cabin}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div {...flightHint(["origin"])}>
              {placeWithCode(
                "origin",
                placeInput("origin"),
                <FieldError
                  data-cy="search-origin-error"
                  errors={[errors.origin]}
                />,
              )}
            </div>
            {swapButton}
            <div {...flightHint(["destination"])}>
              {placeWithCode("destination", destinationInput, destinationError)}
            </div>

            <div {...flightHint(["dates"], "space-y-2")}>
              <Label htmlFor="search-dates">
                {oneWay ? tf("departure") : tf("dates")}
              </Label>
              {oneWay ? (
                <DatePicker
                  id="search-dates"
                  value={active.checkIn}
                  min={today}
                  onChange={(from) =>
                    updateActive({
                      from,
                      // Keep the stay's check-out only while it still works.
                      to: active.checkOut > from ? active.checkOut : "",
                    })
                  }
                  placeholder={tf("departurePlaceholder")}
                  data-cy="search-departure-input"
                />
              ) : (
                <>
                  <DateRangePicker
                    id="search-dates"
                    from={active.checkIn}
                    to={active.checkOut}
                    min={today}
                    onChange={updateActive}
                    placeholder={tf("datesPlaceholder")}
                    invalid={!!activeError}
                    wording="trip"
                    data-cy="search-dates-input"
                  />
                  {datesError}
                  <DateOptionChips />
                </>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div {...flightHint(["adults"])}>
                {numberField("adults", 1, 30)}
              </div>
              <div {...flightHint(["children"])}>
                {numberField("children", 0, MAX_CHILDREN)}
              </div>
            </div>

            {childAgeFields && (
              <div {...flightHint(["children"])}>{childAgeFields}</div>
            )}

            <div {...flightHint(["directOnly"], "w-fit")}>
              <label
                htmlFor="search-direct-only"
                className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium"
              >
                <input
                  id="search-direct-only"
                  type="checkbox"
                  className="accent-primary size-4"
                  data-cy="search-direct-only-input"
                  {...register("directOnly")}
                />
                {tf("directOnly")}
              </label>
            </div>

            <p className="text-muted-foreground text-xs">
              {tf("passengersNote")}
            </p>
          </form>

          {hasPlaces ? (
            <ProviderLinks
              catalog={flightCatalog}
              search={flightSearch}
              optionSearches={flightOptionSearches}
              unavailableText={tf("needCodes")}
              note={providersNote}
              onProviderHover={setHintProvider}
            />
          ) : (
            <p
              className="text-muted-foreground bg-secondary/60 rounded-xl p-4 text-sm"
              data-cy="flight-links-need-places"
            >
              {tf("needPlaces")}
            </p>
          )}
        </TabsContent>

        <TabsContent value="trains" className="flex flex-col gap-6">
          <form
            noValidate
            onSubmit={(e) => e.preventDefault()}
            className="space-y-4"
            data-cy="train-search-form"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div {...trainHint(["returnDate"], "space-y-2")}>
                <Label htmlFor="search-trip-type">{tt("tripType")}</Label>
                <NativeSelect
                  id="search-trip-type"
                  className="w-full"
                  data-cy="search-trip-type-select"
                  {...register("tripType")}
                >
                  <NativeSelectOption value="return">
                    {tt("return")}
                  </NativeSelectOption>
                  <NativeSelectOption value="oneWay">
                    {tt("oneWay")}
                  </NativeSelectOption>
                </NativeSelect>
              </div>
              <div {...trainHint(["railClass"], "space-y-2")}>
                <Label htmlFor="search-rail-class">{tt("railClass")}</Label>
                <NativeSelect
                  id="search-rail-class"
                  className="w-full"
                  data-cy="search-rail-class-select"
                  {...register("railClass")}
                >
                  {RAIL_CLASSES.map((railClass) => (
                    <NativeSelectOption key={railClass} value={railClass}>
                      {tt(`classes.${railClass}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div {...trainHint(["origin"], "space-y-2")}>
              <Label htmlFor="search-origin">
                {tt("origin")}
                {requiredMark}
              </Label>
              {placeInput("origin")}
              <FieldError data-cy="search-origin-error">
                {errors.origin ? tt("errors.originRequired") : null}
              </FieldError>
            </div>

            {swapButton}

            <div {...trainHint(["destination"], "space-y-2")}>
              <Label htmlFor="search-destination">
                {tt("destination")}
                {requiredMark}
              </Label>
              {destinationInput}
              {destinationError}
            </div>

            <div {...trainHint(["departDate", "returnDate"], "space-y-2")}>
              <Label htmlFor="search-dates">
                {oneWay ? tt("departure") : tt("dates")}
              </Label>
              {oneWay ? (
                <DatePicker
                  id="search-dates"
                  value={active.checkIn}
                  min={today}
                  onChange={(from) =>
                    updateActive({
                      from,
                      // Keep the stay's check-out only while it still works.
                      to: active.checkOut > from ? active.checkOut : "",
                    })
                  }
                  placeholder={tt("departurePlaceholder")}
                  data-cy="search-departure-input"
                />
              ) : (
                <>
                  <DateRangePicker
                    id="search-dates"
                    from={active.checkIn}
                    to={active.checkOut}
                    min={today}
                    onChange={updateActive}
                    placeholder={tt("datesPlaceholder")}
                    invalid={!!activeError}
                    wording="trip"
                    data-cy="search-dates-input"
                  />
                  {datesError}
                  <DateOptionChips />
                </>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div {...trainHint(["adults"])}>
                {numberField("adults", 1, 30)}
              </div>
              <div {...trainHint(["children"])}>
                {numberField("children", 0, MAX_CHILDREN)}
              </div>
            </div>

            {childAgeFields && (
              <div {...trainHint(["children"])}>{childAgeFields}</div>
            )}

            <div {...trainHint(["directOnly"], "w-fit")}>
              <label
                htmlFor="search-train-direct-only"
                className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium"
              >
                <input
                  id="search-train-direct-only"
                  type="checkbox"
                  className="accent-primary size-4"
                  data-cy="search-train-direct-only-input"
                  {...register("trainDirectOnly")}
                />
                {tt("directOnly")}
              </label>
            </div>

            <p className="text-muted-foreground text-xs">
              {tt("passengersNote")}
            </p>
          </form>

          {hasPlaces ? (
            <ProviderLinks
              catalog={trainCatalog}
              search={trainSearch}
              optionSearches={trainOptionSearches}
              unavailableText={tt("needBothPlaces")}
              note={providersNote}
              onProviderHover={setHintProvider}
            />
          ) : (
            <p
              className="text-muted-foreground bg-secondary/60 rounded-xl p-4 text-sm"
              data-cy="train-links-need-places"
            >
              {tt("needPlaces")}
            </p>
          )}
        </TabsContent>
      </Tabs>

      {createBoard && (
        <CreateBoardFromSearch
          destination={values.destination ?? ""}
          travellers={
            Number.isInteger(values.adults) && values.adults >= 1
              ? values.adults +
                (Number.isInteger(values.children) ? values.children : 0)
              : undefined
          }
        />
      )}
    </div>
  );
}
