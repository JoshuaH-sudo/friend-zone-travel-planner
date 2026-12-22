"use client";

import {
  Fragment,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { Building2, Check, Clock, MapPin, Plus, Route } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  TooltipContent,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  cityLabels,
  cityName,
  isOwnPlace,
  matchOwnPlaces,
  searchCities,
  toPlaceRef,
  type CityMatch,
  type OwnPlace,
  type OwnPlaceGroup,
} from "@/lib/places/match";
import { normalise } from "@/lib/places/normalise";
import { samePlace } from "@/lib/saved-items/place";
import { addRecentPlace, getRecentPlaces } from "@/lib/places/recent";
import type { PlaceRef } from "@/lib/places/types";
import { useCityIndex } from "@/lib/places/useCityIndex";

/** Which place field: the flight origin, or the (shared) destination. */
export type PlaceName = "origin" | "destination";

/** What a place field gets from the form. */
export type PlaceFieldProps = {
  name: PlaceName;
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid: boolean;
  placeholder: string;
  /** Test id of the input; `search-<name>-input` unless given. */
  "data-cy"?: string;
  /** Whether the field must be filled in; it must unless `false`. */
  required?: boolean;
};

/** Most suggestions of each kind. */
const MAX_PER_GROUP = 8;

type Option =
  | { kind: "own"; group: OwnPlaceGroup; own: OwnPlace }
  | { kind: "city"; match: CityMatch; label: string }
  | { kind: "create"; name: string };

type Group = OwnPlaceGroup | "cities" | "create";

const groupOf = (option: Option): Group =>
  option.kind === "own"
    ? option.group
    : option.kind === "city"
      ? "cities"
      : "create";

const GROUP_ICON = { board: MapPin, stop: Route, recent: Clock } as const;

/**
 * A place field with suggestions: the user's own places first (board
 * places, trip stops, recent picks), then cities from the bundled list.
 * Picking a city keeps its coordinates (`onPlaceChange`); typing over it
 * drops them. Any text can still be used as it is.
 */
export function PlaceCombobox({
  field,
  place,
  onPlaceChange,
  ownPlaces = [],
  onCreate,
}: {
  field: PlaceFieldProps;
  /** The coordinates kept for the field's text, if a city was picked. */
  place?: PlaceRef;
  onPlaceChange: (place: PlaceRef | undefined) => void;
  /** The user's places from the page, e.g. a board's or trip stops. */
  ownPlaces?: OwnPlace[];
  /** Offer to add typed text as a new board place. */
  onCreate?: (name: string) => void;
}) {
  const t = useTranslations("places");
  const locale = useLocale();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  // The add button shows only while the field is in use.
  const [focused, setFocused] = useState(false);
  // Until the user types, list their own places as a picker.
  const [filtering, setFiltering] = useState(false);
  // City data starts loading on first focus, and retries on later ones.
  const [focusCount, setFocusCount] = useState(0);
  const cities = useCityIndex(focusCount > 0, focusCount);
  const [recent, setRecent] = useState<PlaceRef[]>([]);

  const query = field.value.trim();
  const typed = filtering && query !== "";

  const own = useMemo(() => {
    const all: OwnPlace[] = [
      ...ownPlaces,
      ...recent.map((p): OwnPlace => ({ group: "recent", label: p.label, place: p })),
    ];
    // Each label once, in group order (board, then stops, then recent).
    const seen = new Set<string>();
    const unique = all.filter((p) => {
      const key = normalise(p.label);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return typed ? matchOwnPlaces(unique, query) : unique;
  }, [ownPlaces, recent, typed, query]);

  // Text that isn't a board place yet can be added as one. Matched like the
  // add handlers do ("Lisbon, Portugal" is Lisbon), so adding never no-ops.
  const canCreate =
    !!onCreate &&
    query !== "" &&
    !ownPlaces.some((p) => p.group === "board" && samePlace(p.label, query));

  const options: Option[] = useMemo(() => {
    const list: Option[] = [];
    for (const group of ["board", "stop", "recent"] as const) {
      own
        .filter((p) => p.group === group)
        .slice(0, MAX_PER_GROUP)
        .forEach((p) => list.push({ kind: "own", group, own: p }));
    }
    if (typed && cities) {
      const matches = searchCities(cities, query, {
        limit: MAX_PER_GROUP + own.length,
      })
        .filter((m) => !isOwnPlace(m.city, own, locale))
        .slice(0, MAX_PER_GROUP);
      const labels = cityLabels(cities, matches, locale);
      matches.forEach((match, i) =>
        list.push({ kind: "city", match, label: labels[i] }),
      );
    }
    if (canCreate) list.push({ kind: "create", name: query });
    return list;
  }, [own, typed, cities, query, locale, canCreate]);

  const active = Math.min(highlighted, Math.max(options.length - 1, 0));
  const showsCities = options.some((o) => o.kind === "city");

  const choose = (option: Option) => {
    if (option.kind === "create") {
      onCreate?.(option.name);
      field.onChange(option.name);
      // Keep a picked city's coordinates when its text is what's added.
      if (place?.label !== option.name) onPlaceChange(undefined);
    } else if (option.kind === "own") {
      field.onChange(option.own.label);
      onPlaceChange(option.own.place);
    } else {
      const ref = toPlaceRef(option.match.city, option.label, locale);
      field.onChange(ref.label);
      onPlaceChange(ref);
      setRecent(addRecentPlace(ref));
    }
    setFiltering(false);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (options.length === 0) return;
      const by = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((active + by + options.length) % options.length);
    } else if (event.key === "Enter") {
      // The form never submits; Enter picks the highlighted option.
      if (open && options[active]) {
        event.preventDefault();
        choose(options[active]);
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const showList = open && (options.length > 0 || typed);
  const showAdd = canCreate && focused;

  return (
    <div className="relative">
      <MapPin
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden
      />
      <Input
        id={field.id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && options[active] ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        required={field.required ?? true}
        aria-required={field.required ?? true}
        placeholder={field.placeholder}
        aria-invalid={field.invalid ? true : undefined}
        className={cn("pl-9", showAdd && "pr-10")}
        value={field.value}
        onChange={(e) => {
          const text = e.target.value;
          field.onChange(text);
          // The kept coordinates no longer describe edited text.
          if (place && text !== place.label) onPlaceChange(undefined);
          setFiltering(true);
          setHighlighted(0);
          setOpen(true);
        }}
        onFocus={() => {
          setFocused(true);
          setRecent(getRecentPlaces());
          setFocusCount((n) => n + 1);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setFocused(false);
          setOpen(false);
          setFiltering(false);
          field.onBlur();
        }}
        onKeyDown={onKeyDown}
        data-cy={field["data-cy"] ?? `search-${field.name}-input`}
        data-place={place ? `${place.lat},${place.lng}` : undefined}
      />
      {showAdd && (
        <TooltipProvider>
          <TooltipRoot>
            <TooltipTrigger
              type="button"
              // Pointer only: keyboard users add from the list's last row,
              // and a focused button would vanish (and drop focus) on add.
              tabIndex={-1}
              aria-label={t("addButtonTooltip", { name: query })}
              className="text-primary hover:bg-muted focus-visible:ring-ring/50 absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-[3px]"
              // Keep focus in the input so its blur doesn't reset the field.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose({ kind: "create", name: query })}
              data-cy={`${field.name}-create-button`}
            >
              <Plus className="size-4" aria-hidden />
            </TooltipTrigger>
            <TooltipContent>
              {t("addButtonTooltip", { name: query })}
            </TooltipContent>
          </TooltipRoot>
        </TooltipProvider>
      )}
      {showList && (
        <div
          className="bg-popover text-popover-foreground ring-foreground/5 absolute z-50 mt-1.5 w-full overflow-hidden rounded-2xl shadow-2xl ring-1"
          // Keep focus in the input so blur doesn't close the list first.
          onMouseDown={(e) => e.preventDefault()}
        >
          <ul
            id={listId}
            role="listbox"
            aria-label={t("listLabel")}
            className="max-h-72 overflow-y-auto p-1"
            data-cy={`${field.name}-options`}
          >
            {options.length === 0 ? (
              <li className="text-muted-foreground px-3 py-2 text-sm">
                {t("noMatches")}
              </li>
            ) : (
              options.map((option, index) => {
                const group = groupOf(option);
                const heading =
                  group !== "create" &&
                  (index === 0 || groupOf(options[index - 1]) !== group);
                return (
                  <Fragment key={optionKey(option)}>
                    {heading && (
                      <li
                        role="presentation"
                        className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-medium"
                      >
                        {t(`groups.${group}`)}
                      </li>
                    )}
                    <OptionRow
                      option={option}
                      id={`${listId}-${index}`}
                      active={index === active}
                      selected={
                        option.kind !== "create" &&
                        optionLabel(option) === field.value
                      }
                      name={field.name}
                      onChoose={() => choose(option)}
                      onHover={() => setHighlighted(index)}
                    />
                  </Fragment>
                );
              })
            )}
          </ul>
          {showsCities && (
            <p
              className="text-muted-foreground border-border border-t px-4 py-2 text-xs"
              data-cy="place-attribution"
            >
              {t.rich("attribution", {
                link: (chunks) => (
                  <a
                    href="https://www.geonames.org/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function optionLabel(option: Option): string {
  return option.kind === "own"
    ? option.own.label
    : option.kind === "city"
      ? option.label
      : option.name;
}

function optionKey(option: Option): string {
  return option.kind === "city"
    ? `city-${option.match.city.cc}-${option.match.city.lat}-${option.match.city.lng}`
    : `${option.kind === "own" ? option.group : "create"}-${optionLabel(option)}`;
}

function OptionRow({
  option,
  id,
  active,
  selected,
  name,
  onChoose,
  onHover,
}: {
  option: Option;
  id: string;
  active: boolean;
  selected: boolean;
  name: PlaceName;
  onChoose: () => void;
  onHover: () => void;
}) {
  const t = useTranslations("places");
  const locale = useLocale();
  const base = cn(
    "flex cursor-default items-center gap-2 rounded-xl px-3 py-2 text-sm",
    // Muted, not the accent: the add option's text is the primary colour.
    active && "bg-muted",
  );
  const common = {
    id,
    role: "option",
    "aria-selected": selected,
    onClick: onChoose,
    onMouseEnter: onHover,
  } as const;

  if (option.kind === "create") {
    return (
      <li
        {...common}
        className={cn(base, "text-primary font-medium")}
        data-cy={`${name}-create`}
      >
        <Plus className="size-4 shrink-0" aria-hidden />
        {t("addToBoard", { name: option.name })}
      </li>
    );
  }

  if (option.kind === "own") {
    const Icon = GROUP_ICON[option.group];
    return (
      <li
        {...common}
        className={base}
        data-cy={`${name}-option`}
        data-group={option.group}
      >
        <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{option.own.label}</span>
        {selected && <Check className="size-4 shrink-0" aria-hidden />}
      </li>
    );
  }

  const city = option.match.city;
  return (
    <li
      {...common}
      className={base}
      data-cy="place-option-city"
      data-field={name}
      data-label={option.label}
    >
      <Building2 className="text-muted-foreground size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{cityName(city, locale)}</span>
        <span className="text-muted-foreground block truncate text-xs">
          {option.label}
        </span>
      </span>
      {selected && <Check className="size-4 shrink-0" aria-hidden />}
    </li>
  );
}
