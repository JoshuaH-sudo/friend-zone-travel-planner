"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { differenceInCalendarDays } from "date-fns";
import {
  CalendarDays,
  ExternalLink,
  MapPin,
  Pencil,
  SearchCheck,
  Trash2,
  Trophy,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/ui/field";
import { CurrencySelect } from "@/components/ui/currency-select";
import { parseLocalDate } from "@/components/ui/date-picker";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { useSettings } from "@/lib/SettingsProvider";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { convert } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  FlightFields,
  FlightSummary,
} from "@/components/research/FlightFields";
import {
  flightDates,
  flightDraft,
  flightFromDraft,
  type FlightDraft,
} from "@/lib/saved-items/flight";
import type { BoardPlace } from "@/lib/rxdb-schema";
import type { PlaceRef } from "@/lib/places/types";
import { PlaceCombobox } from "@/components/places/PlaceCombobox";
import { useTripStopPlaces } from "@/components/places/useTripStopPlaces";
import { useSearchDates, useSearchPlaces, type SearchPlaces } from "./SearchDatesContext";
import { isEmptyPrefill, prefillFromLink } from "@/lib/saved-items/prefill";
import { useRangeLabel } from "./dateOptionLabel";
import {
  compareOptions,
  groupByDates,
  groupByKind,
  groupByPlatform,
  isStayLike,
  LINK_KINDS,
  parseStayUrl,
  priceBreakdown,
  useSavedStays,
  type PriceBasis,
  type CheapestPrice,
  type DateGroup,
  type LinkKind,
  type SavedStay,
  type StayDetails,
  type StayGroup,
} from "./useSavedStays";

const GROUP_KEY = "fzt-saved-stays-group";

/**
 * The board's places, for the flight form's From and To suggestions, and
 * how to add one from there.
 */
const BoardPlacesContext = createContext<{
  places?: BoardPlace[];
  createPlace?: (name: string) => void;
}>({});

type GroupBy = "platform" | "kind" | "dates" | "destination";

/** Platform, type, dates or destination grouping for the saved list, kept in localStorage. */
function useGroupBy(key: string, initial: GroupBy) {
  const [groupBy, setGroupBy] = useState<GroupBy>(initial);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (
        stored === "platform" ||
        stored === "kind" ||
        stored === "dates" ||
        stored === "destination"
      ) {
        setGroupBy(stored);
      }
    } catch {
      // Unavailable storage: keep the default.
    }
  }, [key]);
  const choose = (value: GroupBy) => {
    setGroupBy(value);
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Unavailable storage: the choice lasts for this visit.
    }
  };
  return [groupBy, choose] as const;
}

/** "https://www.airbnb.com/rooms/123?x=1" -> "airbnb.com/rooms/123". */
function shortUrl(url: string): string {
  const { hostname, pathname } = new URL(url);
  return `${hostname.replace(/^www\./, "")}${pathname === "/" ? "" : pathname}`;
}

function money(amount: number, currency: string, locale: string, exact = true) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: exact && !Number.isInteger(amount) ? 2 : 0,
    maximumFractionDigits: exact ? 2 : 0,
  }).format(amount);
}

/**
 * Per-night and total price in the user's currency (the one not entered is
 * worked out from the nights), plus the price as entered when the currency
 * differs.
 */
function StayPrice({ stay }: { stay: SavedStay }) {
  const locale = useLocale();
  const { defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  const t = useTranslations("search.savedStays");
  if (stay.price === undefined || !stay.currency) return null;
  const currency = stay.currency;
  const same = currency === defaultCurrency;
  // Flights, trains and activities have no nights: their price is a total.
  const isStay = isStayLike(stay);
  const { perNight, total } = isStay
    ? priceBreakdown(stay)
    : { perNight: undefined, total: stay.price };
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
  const basisText = (basis: PriceBasis, amount: string) =>
    t(basis === "total" ? "priceTotal" : "pricePerNight", { amount });
  return (
    <div data-cy="saved-stay-price">
      <p className="flex flex-wrap gap-x-2 font-medium">
        {perNight !== undefined && (
          <span data-cy="saved-stay-price-night">
            {basisText("night", shown(perNight))}
          </span>
        )}
        {perNight !== undefined && total !== undefined && (
          <span className="text-muted-foreground" aria-hidden>
            ·
          </span>
        )}
        {total !== undefined && (
          <span data-cy="saved-stay-price-total">
            {basisText("total", shown(total))}
          </span>
        )}
      </p>
      {!same && (
        <p
          className="text-muted-foreground text-xs"
          data-cy="saved-stay-price-original"
        >
          {t("enteredAs", {
            price: basisText(
              isStay ? (stay.priceBasis ?? "night") : "total",
              money(stay.price, currency, locale),
            ),
          })}
        </p>
      )}
    </div>
  );
}

/**
 * "10 – 14 Mar 2027 · 4 nights", or a single date when only one is set.
 * Without `nights` (flights and the like) the count is left off.
 */
function StayDatesText({
  checkIn,
  checkOut,
  nights = true,
}: {
  checkIn?: string;
  checkOut?: string;
  nights?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("search.savedStays");
  const start = parseLocalDate(checkIn);
  const end = parseLocalDate(checkOut);
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  let text: string;
  if (start && end) {
    const range = format.formatRange(start, end);
    text = nights
      ? `${range} · ${t("nights", {
          count: differenceInCalendarDays(end, start),
        })}`
      : range;
  } else if (start) {
    text = t("from", { date: format.format(start) });
  } else if (end) {
    text = t("until", { date: format.format(end) });
  } else {
    return null;
  }
  return (
    <p
      className="text-muted-foreground flex items-center gap-1.5"
      data-cy="saved-stay-dates"
    >
      <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {text}
    </p>
  );
}

/** Where a saved stays list reads and writes its stays. */
export type SavedStaysSource = {
  stays: SavedStay[];
  /** Add a link with the search's dates, destination and airports. */
  add: (
    input: string,
    dates?: Pick<SavedStay, "checkIn" | "checkOut">,
    places?: SearchPlaces,
  ) => "added" | "invalid" | "duplicate";
  edit: (id: string, details: StayDetails) => void;
  remove: (id: string) => void;
  /**
   * Destinations the stays can be grouped by, in order, e.g. a board's
   * places. Offers "Group by destination" when given.
   */
  destinations?: { key: string; name: string }[];
  /**
   * The destination keys of a stay, from `destinations`: a flight on a
   * board can be under the places at both ends.
   */
  destinationOf?: (stay: SavedStay) => string[];
  /** The edit form changes a link's destination as text (not a board's). */
  destinationEditable?: boolean;
  /** Where the grouping choice is kept, and the grouping to start with. */
  grouping?: { storageKey: string; initial: GroupBy };
  /** A board's places, suggested in a flight's From and To. */
  places?: BoardPlace[];
  /** Add a place to the board, from a flight's From or To. */
  createPlace?: (name: string) => void;
};

/**
 * Paste accommodation links and keep them, grouped by platform. Kept on
 * this device for /research.
 */
export function SavedStaysPanel() {
  return (
    <SavedStaysList source={{ ...useSavedStays(), destinationEditable: true }} />
  );
}

/** The saved stays panel over any source, e.g. a board place's items. */
export function SavedStaysList({ source }: { source: SavedStaysSource }) {
  const t = useTranslations("search.savedStays");
  const tr = useTranslations("research");
  const { stays, add, edit, remove, destinations, destinationOf } = source;
  const { dates, validOptions } = useSearchDates();
  const { places } = useSearchPlaces();
  const byDestination = Boolean(destinations && destinationOf);
  const [chosenGroupBy, setGroupBy] = useGroupBy(
    source.grouping?.storageKey ?? GROUP_KEY,
    source.grouping?.initial ?? "platform",
  );
  const groupOptions: GroupBy[] = byDestination
    ? ["destination", "platform", "kind", "dates"]
    : ["platform", "kind", "dates"];
  const groupBy = groupOptions.includes(chosenGroupBy)
    ? chosenGroupBy
    : "platform";
  // Outside the destination grouping, each link names its destination.
  const destinationName =
    destinations && destinationOf && groupBy !== "destination"
      ? (stay: SavedStay) =>
          destinationOf(stay)
            .filter((key) => key !== "")
            .map((key) => destinations.find((d) => d.key === key)?.name)
            .filter(Boolean)
            .join(" · ") || undefined
      : undefined;
  // The first place a link is filed under, whatever the grouping, for
  // "Use in search" when the link has no destination of its own.
  const searchPlaceOf =
    destinations && destinationOf
      ? (stay: SavedStay) => {
          const key = destinationOf(stay).find((k) => k !== "");
          return destinations.find((d) => d.key === key)?.name;
        }
      : undefined;
  const locale = useLocale();

  /** "10 – 14 Mar · 4 nights", "From 1 Apr 2027", or "No dates". */
  const datesGroupName = (group: DateGroup) => {
    const start = parseLocalDate(group.checkIn);
    const end = parseLocalDate(group.checkOut);
    const format = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    if (start && end && end > start) {
      return `${format.formatRange(start, end)} · ${t("nights", {
        count: differenceInCalendarDays(end, start),
      })}`;
    }
    if (start) return t("from", { date: format.format(start) });
    if (end) return t("until", { date: format.format(end) });
    return t("noDates");
  };
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (text: string) => {
    const result = add(text, dates, places);
    if (result === "added") {
      setValue("");
      setError(null);
    } else {
      setError(t(result === "duplicate" ? "duplicate" : "invalid"));
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(value);
  };

  // Pasted text containing a link is added straight away (share buttons
  // often add a message around the link); other pasted text is typed in.
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (!value.trim() && parseStayUrl(text)) {
      event.preventDefault();
      submit(text);
    }
  };

  return (
    <BoardPlacesContext.Provider
      value={{ places: source.places, createPlace: source.createPlace }}
    >
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} noValidate className="space-y-2">
        <Label htmlFor="saved-stay-input">{t("inputLabel")}</Label>
        <div className="flex gap-2">
          <Input
            id="saved-stay-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            placeholder={t("placeholder")}
            value={value}
            aria-invalid={error ? true : undefined}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            onPaste={onPaste}
            data-cy="saved-stay-input"
          />
          <Button type="submit" variant="secondary" data-cy="saved-stay-add">
            {t("add")}
          </Button>
        </div>
        <FieldError data-cy="saved-stay-error">{error}</FieldError>
      </form>

      {stays.length === 0 ? (
        <p
          className="text-muted-foreground text-sm"
          data-cy="saved-stays-empty"
        >
          {t("empty")}
        </p>
      ) : (
        <div className="flex flex-col gap-4" data-cy="saved-stays-list">
          {validOptions.length >= 2 && (
            <DateComparison stays={stays.filter(isStayLike)} />
          )}
          <div
            role="radiogroup"
            aria-label={t("groupBy")}
            className="flex items-center gap-2 text-sm"
            data-cy="saved-stays-group-by"
          >
            <span className="text-muted-foreground">{t("groupBy")}</span>
            <div className="bg-muted inline-flex rounded-full p-0.5">
              {groupOptions.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={groupBy === value}
                  onClick={() => setGroupBy(value)}
                  className={cn(
                    "focus-visible:ring-ring/50 rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-[3px]",
                    groupBy === value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  data-cy={`saved-stays-group-by-${value}`}
                >
                  {t(
                    value === "dates"
                      ? "groupByDates"
                      : value === "destination"
                        ? "groupByDestination"
                        : value === "kind"
                          ? "groupByKind"
                          : "groupByPlatform",
                  )}
                </button>
              ))}
            </div>
          </div>
          {groupBy === "destination" && destinations && destinationOf
            ? [
                ...destinations,
                // Links whose destination isn't listed, e.g. none at all.
                { key: "\u0000other", name: t("noDestination") },
              ]
                .map((destination, _, all) => ({
                  ...destination,
                  stays: stays.filter((stay) =>
                    destination.key === "\u0000other"
                      ? !destinationOf(stay).some((key) =>
                          all.some((d) => d.key === key),
                        )
                      : destinationOf(stay).includes(destination.key),
                  ),
                }))
                .filter((group) => group.stays.length > 0)
                .map((group) => (
                  <StayGroupSection
                    key={group.key}
                    id={`stay-group-destination-${group.key}`}
                    name={group.name}
                    stays={group.stays}
                    data={{ "data-destination": group.name }}
                    destinationEditable={source.destinationEditable}
                    searchPlaceOf={searchPlaceOf}
                    onEdit={edit}
                    onRemove={remove}
                  />
                ))
            : groupBy === "platform"
            ? groupByPlatform(stays).map((group) => (
                <StayGroupSection
                  key={group.platform}
                  id={`stay-group-${group.platform}`}
                  name={group.platform}
                  stays={group.stays}
                  data={{ "data-platform": group.platform }}
                  destinationName={destinationName}
                  destinationEditable={source.destinationEditable}
                  searchPlaceOf={searchPlaceOf}
                  onEdit={edit}
                  onRemove={remove}
                />
              ))
            : groupBy === "kind"
            ? groupByKind(stays).map((group) => (
                <StayGroupSection
                  key={group.kind}
                  id={`stay-group-kind-${group.kind}`}
                  name={tr(`kinds.${group.kind}`)}
                  stays={group.stays}
                  data={{ "data-kind": group.kind }}
                  destinationName={destinationName}
                  destinationEditable={source.destinationEditable}
                  searchPlaceOf={searchPlaceOf}
                  onEdit={edit}
                  onRemove={remove}
                />
              ))
            : groupByDates(stays).map((group) => (
                <StayGroupSection
                  key={group.key}
                  id={`stay-group-dates-${group.key}`}
                  name={datesGroupName(group)}
                  stays={group.stays}
                  data={{ "data-dates": group.key }}
                  destinationName={destinationName}
                  destinationEditable={source.destinationEditable}
                  searchPlaceOf={searchPlaceOf}
                  onEdit={edit}
                  onRemove={remove}
                />
              ))}
        </div>
      )}
    </div>
    </BoardPlacesContext.Provider>
  );
}

/** A heading and the stays under it. */
function StayGroupSection({
  id,
  name,
  stays,
  data,
  destinationName,
  destinationEditable,
  searchPlaceOf,
  onEdit,
  onRemove,
}: {
  id: string;
  name: string;
  stays: StayGroup["stays"];
  data: Record<`data-${string}`, string>;
  /** The destination to show beside each link, if any. */
  destinationName?: (stay: SavedStay) => string | undefined;
  destinationEditable?: boolean;
  /** The place a link is filed under, for "Use in search". */
  searchPlaceOf?: (stay: SavedStay) => string | undefined;
  onEdit: (id: string, details: StayDetails) => void;
  onRemove: (id: string) => void;
}) {
  const t = useTranslations("search.savedStays");
  return (
    <section aria-labelledby={id} data-cy="saved-stay-group" {...data}>
      <h3
        id={id}
        className="text-muted-foreground mb-2 flex items-baseline justify-between text-xs font-semibold tracking-wide uppercase"
      >
        <span data-cy="saved-stay-group-name">{name}</span>
        <span className="font-normal normal-case">
          {t("count", { count: stays.length })}
        </span>
      </h3>
      <ul className="bg-card divide-y rounded-lg border">
        {stays.map((stay) => (
          <StayRow
            key={stay.id}
            stay={stay}
            destination={destinationName?.(stay)}
            destinationEditable={destinationEditable}
            searchPlace={searchPlaceOf?.(stay)}
            onEdit={(details) => onEdit(stay.id, details)}
            onRemove={() => onRemove(stay.id)}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * One card per date option: how many stays are saved for it and the
 * cheapest per night and in total. Selecting a card makes it active.
 */
function DateComparison({ stays }: { stays: SavedStay[] }) {
  const t = useTranslations("search.savedStays");
  const locale = useLocale();
  const { defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  const { validOptions, active, setActive } = useSearchDates();
  const rangeLabel = useRangeLabel();
  const rows = compareOptions(stays, validOptions, defaultCurrency, (a, c) =>
    convert(a, c, defaultCurrency, rates),
  );

  const shown = (price: CheapestPrice) => {
    const text = money(price.amount, defaultCurrency, locale, !price.approx);
    return price.approx ? t("approx", { amount: text }) : text;
  };

  return (
    <section aria-labelledby="date-comparison-title" data-cy="date-comparison">
      <h3
        id="date-comparison-title"
        className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase"
      >
        {t("compareTitle")}
      </h3>
      <ul className="grid grid-cols-2 gap-2">
        {rows.map((row, index) => {
          const isActive = row.option.id === active.id;
          const nights =
            validOptions.find((o) => o.id === row.option.id)?.nights ?? 0;
          return (
            <li key={row.option.id}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(row.option.id)}
                className={cn(
                  "focus-visible:ring-ring/50 flex h-full w-full flex-col gap-1 rounded-lg border p-3 text-left text-sm transition-colors outline-none focus-visible:ring-[3px]",
                  isActive
                    ? "border-primary bg-primary/5"
                    : "bg-card hover:bg-input/30",
                )}
                data-cy="date-comparison-card"
                data-index={index}
                data-active={isActive || undefined}
              >
                <span className="font-medium">{rangeLabel(row.option)}</span>
                <span className="text-muted-foreground text-xs">
                  {t("nights", { count: nights })} ·{" "}
                  <span data-cy="date-comparison-count">
                    {t("savedCount", { count: row.count })}
                  </span>
                </span>
                {row.minPerNight || row.minTotal ? (
                  <>
                    {row.minPerNight && (
                      <span data-cy="date-comparison-night">
                        {t("fromPerNight", {
                          amount: shown(row.minPerNight),
                        })}
                      </span>
                    )}
                    {row.minTotal && (
                      <span data-cy="date-comparison-total">
                        {t("fromTotal", { amount: shown(row.minTotal) })}
                      </span>
                    )}
                  </>
                ) : (
                  <span
                    className="text-muted-foreground"
                    data-cy="date-comparison-no-prices"
                  >
                    {t(row.count ? "noPrices" : "noStays")}
                  </span>
                )}
                {(row.cheapestNight || row.cheapestTotal) && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {row.cheapestNight && (
                      <CheapestBadge
                        label={t("cheapestNight")}
                        cy="date-comparison-cheapest-night"
                      />
                    )}
                    {row.cheapestTotal && (
                      <CheapestBadge
                        label={t("cheapestTotal")}
                        cy="date-comparison-cheapest-total"
                      />
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CheapestBadge({ label, cy }: { label: string; cy: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
      data-cy={cy}
    >
      <Trophy className="size-3" aria-hidden />
      {label}
    </span>
  );
}

/** Edit form values, all as typed. */
type Draft = Record<
  | "name"
  | "price"
  | "currency"
  | "checkIn"
  | "checkOut"
  | "notes"
  | "destination",
  string
> & {
  kind: LinkKind;
  priceBasis: PriceBasis;
  /** Flights only: times, zones and stops in place of the dates. */
  flight: FlightDraft;
};

const emptyDraft: Draft = {
  kind: "link",
  name: "",
  destination: "",
  price: "",
  currency: "",
  priceBasis: "night",
  checkIn: "",
  checkOut: "",
  notes: "",
  flight: flightDraft(undefined, "UTC"),
};

function StayRow({
  stay,
  destination,
  destinationEditable,
  searchPlace,
  onEdit,
  onRemove,
}: {
  stay: SavedStay;
  /** Where the link is saved to, e.g. a board's place. */
  destination?: string;
  /** Offer the destination in the edit form, as text. */
  destinationEditable?: boolean;
  /** The place the link is filed under, searched when it has no destination. */
  searchPlace?: string;
  onEdit: (details: StayDetails) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("search.savedStays");
  const tr = useTranslations("research");
  const { defaultCurrency, timezone } = useSettings();
  const { dates, applyDates } = useSearchDates();
  const { requestPrefill } = useSearchPlaces();
  const [editing, setEditing] = useState(false);
  const isStay = isStayLike(stay);

  // What "Use in search" would put back into the search form.
  const prefill = prefillFromLink(stay, searchPlace);
  const searchWithLink = () => {
    if (prefill.dates) applyDates(prefill.dates);
    requestPrefill(prefill, stay.name?.trim() || shortUrl(stay.url));
  };
  const { places: boardPlaces, createPlace } = useContext(BoardPlacesContext);
  // The destination field is the search's place field.
  const tripStops = useTripStopPlaces();
  const [pickedDestination, setPickedDestination] = useState<PlaceRef>();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  // While editing, the form follows the type picked in it.
  const draftIsStay = isStayLike({ kind: draft.kind });
  const draftIsFlight = draft.kind === "flight";

  const startEditing = () => {
    // A link saved before dates were chosen picks up the search's dates.
    const checkIn =
      stay.checkIn ?? (stay.checkOut ? "" : (dates.checkIn ?? ""));
    const checkOut =
      stay.checkOut ?? (stay.checkIn ? "" : (dates.checkOut ?? ""));
    setDraft({
      kind: stay.kind,
      name: stay.name ?? "",
      price: stay.price?.toString() ?? "",
      currency: stay.currency ?? defaultCurrency,
      priceBasis: isStay ? (stay.priceBasis ?? "night") : "total",
      checkIn,
      checkOut,
      notes: stay.notes ?? "",
      destination: stay.destination ?? "",
      flight: flightDraft(stay.flight, timezone, {
        start: checkIn || undefined,
        end: checkOut || undefined,
      }),
    });
    setEditing(true);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const price = draft.price.trim() ? Number(draft.price) : undefined;
    // Only stays are priced by the night.
    const priceBasis: PriceBasis = draftIsStay ? draft.priceBasis : "total";
    if (draftIsFlight) {
      // The list groups a flight by the days of its times.
      const flight = flightFromDraft(draft.flight);
      const times = flightDates(flight);
      onEdit({
        ...draft,
        priceBasis,
        price:
          price !== undefined && Number.isFinite(price) ? price : undefined,
        checkIn: times.start?.slice(0, 10),
        checkOut: times.end?.slice(0, 10),
        flight,
      });
      setEditing(false);
      return;
    }
    const start = parseLocalDate(draft.checkIn);
    const end = parseLocalDate(draft.checkOut);
    onEdit({
      ...draft,
      priceBasis,
      price: price !== undefined && Number.isFinite(price) ? price : undefined,
      // Drop a check-out that isn't after check-in.
      checkOut: end && (!start || end > start) ? draft.checkOut : undefined,
      flight: undefined,
    });
    setEditing(false);
  };

  const id = (key: keyof Draft | "dates") => `stay-${stay.id}-${key}`;
  const change = (key: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  const when = stay.flight ? (
    <FlightSummary flight={stay.flight} />
  ) : (
    <StayDatesText
      checkIn={stay.checkIn}
      checkOut={stay.checkOut}
      nights={isStay}
    />
  );

  return (
    <li className="p-3" data-cy="saved-stay-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <a
            href={stay.url}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="text-primary inline-flex max-w-full items-center gap-1 font-medium underline-offset-2 hover:underline"
            data-cy="saved-stay-name"
          >
            <span className="truncate">
              {stay.name?.trim() || shortUrl(stay.url)}
            </span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="sr-only">{t("opensInNewTab")}</span>
          </a>
          {stay.name?.trim() && (
            // A named link still shows where it goes.
            <p
              className="text-muted-foreground truncate text-xs"
              title={stay.url}
              data-cy="saved-stay-url"
            >
              {shortUrl(stay.url)}
            </p>
          )}
          {!editing && (
            <div className="mt-0.5 space-y-0.5 text-sm">
              {!isStay && (
                <span
                  className="bg-muted text-muted-foreground inline-flex rounded-full px-2 py-0.5 text-xs font-medium"
                  data-cy="saved-stay-kind"
                  data-kind={stay.kind}
                >
                  {tr(`kinds.${stay.kind}`)}
                </span>
              )}
              <StayPrice stay={stay} />
              {destination ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {destination && (
                    <span
                      className="bg-muted text-muted-foreground inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
                      data-cy="saved-stay-destination"
                    >
                      <MapPin className="size-3 shrink-0" aria-hidden />
                      <span className="truncate">{destination}</span>
                    </span>
                  )}
                  {when}
                </div>
              ) : (
                when
              )}
              {stay.notes && (
                <p
                  className="text-muted-foreground whitespace-pre-line"
                  data-cy="saved-stay-notes"
                >
                  {stay.notes}
                </p>
              )}
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          {!editing && !isEmptyPrefill(prefill) && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("useInSearch")}
              title={t("useInSearch")}
              onClick={searchWithLink}
              data-cy="saved-stay-use-in-search"
            >
              <SearchCheck className="h-4 w-4" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("edit")}
            onClick={startEditing}
            disabled={editing}
            data-cy="saved-stay-edit"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("remove")}
            onClick={onRemove}
            data-cy="saved-stay-remove"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {editing && (
        <form onSubmit={save} className="mt-3 space-y-2">
          <div className="space-y-1">
            <span className="text-xs font-medium" id={id("kind")}>
              {t("fields.kind")}
            </span>
            {/* The type is guessed from the link's site; this corrects it. */}
            <div
              role="radiogroup"
              aria-labelledby={id("kind")}
              className="bg-muted flex flex-wrap gap-0.5 rounded-2xl p-0.5"
              data-cy="saved-stay-edit-kind"
            >
              {LINK_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={draft.kind === kind}
                  onClick={() => setDraft((d) => ({ ...d, kind }))}
                  className={cn(
                    "focus-visible:ring-ring/50 rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-[3px]",
                    draft.kind === kind
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  data-cy={`saved-stay-edit-kind-${kind}`}
                >
                  {tr(`kinds.${kind}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={id("name")} className="text-xs">
              {t("fields.name")}
            </Label>
            <Input
              id={id("name")}
              value={draft.name}
              onChange={change("name")}
              placeholder={t("namePlaceholder")}
              autoFocus
              data-cy="saved-stay-edit-name"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={id("price")} className="text-xs">
              {t("fields.price")}
            </Label>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Input
                id={id("price")}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={draft.price}
                onChange={change("price")}
                placeholder={t("pricePlaceholder")}
                data-cy="saved-stay-edit-price"
              />
              <div className="w-28" data-cy="saved-stay-edit-currency">
                <CurrencySelect
                  name={id("currency")}
                  value={draft.currency}
                  onValueChange={(value) =>
                    value && setDraft((d) => ({ ...d, currency: value }))
                  }
                  placeholder={t("currencyPlaceholder")}
                />
              </div>
            </div>
            {draftIsStay && (
              <div
                role="radiogroup"
                aria-label={t("fields.priceBasis")}
                className="bg-muted inline-flex rounded-full p-0.5"
                data-cy="saved-stay-edit-basis"
              >
                {(["night", "total"] as const).map((basis) => (
                  <button
                    key={basis}
                    type="button"
                    role="radio"
                    aria-checked={draft.priceBasis === basis}
                    onClick={() =>
                      setDraft((d) => ({ ...d, priceBasis: basis }))
                    }
                    className={cn(
                      "focus-visible:ring-ring/50 rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-[3px]",
                      draft.priceBasis === basis
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    data-cy={`saved-stay-edit-basis-${basis}`}
                  >
                    {t(basis === "total" ? "basisTotal" : "basisNight")}
                  </button>
                ))}
              </div>
            )}
          </div>
          {draftIsFlight ? (
            <FlightFields
              idPrefix={id("flight")}
              places={boardPlaces}
              onCreatePlace={createPlace}
              value={draft.flight}
              onChange={(flight) => setDraft((d) => ({ ...d, flight }))}
            />
          ) : (
            <div className="space-y-1">
              <Label htmlFor={id("dates")} className="text-xs">
                {t("fields.dates")}
              </Label>
              <DateRangePicker
                id={id("dates")}
                from={draft.checkIn}
                to={draft.checkOut}
                onChange={({ from, to }) =>
                  setDraft((d) => ({ ...d, checkIn: from, checkOut: to }))
                }
                placeholder={t("datePlaceholder")}
                data-cy="saved-stay-edit-dates"
              />
            </div>
          )}
          {destinationEditable && (
            <div className="space-y-1">
              <Label htmlFor={id("destination")} className="text-xs">
                {t("fields.destination")}
              </Label>
              <PlaceCombobox
                field={{
                  name: "destination",
                  id: id("destination"),
                  value: draft.destination,
                  onChange: (value) =>
                    setDraft((d) => ({ ...d, destination: value })),
                  onBlur: () => {},
                  invalid: false,
                  placeholder: t("destinationPlaceholder"),
                  required: false,
                  "data-cy": "saved-stay-edit-destination",
                }}
                place={pickedDestination}
                onPlaceChange={setPickedDestination}
                ownPlaces={tripStops}
              />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor={id("notes")} className="text-xs">
              {t("fields.notes")}
            </Label>
            <Textarea
              id={id("notes")}
              value={draft.notes}
              onChange={change("notes")}
              rows={2}
              placeholder={t("notesPlaceholder")}
              data-cy="saved-stay-edit-notes"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" size="sm" data-cy="saved-stay-save">
              {t("save")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditing(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
