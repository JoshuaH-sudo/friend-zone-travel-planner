"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Plane } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  searchAirports,
  type AirportIndex,
  type AirportOption,
} from "@/lib/places/airports";
import { normalise } from "@/lib/places/normalise";

/** The city an option is for: a city code's name or an airport's town. */
export function optionCity(option: AirportOption): string {
  return option.kind === "city" ? option.name : option.municipality;
}

/** "London – all airports (LON)" or "London Heathrow (LHR)". */
export function useAirportLabel() {
  const t = useTranslations("search.flights.airport");
  return (option: AirportOption) =>
    option.kind === "city"
      ? `${t("metroOption", { city: option.name })} (${option.code})`
      : `${option.name} (${option.code})`;
}

function OptionText({ option }: { option: AirportOption }) {
  const t = useTranslations("search.flights.airport");
  if (option.kind === "city") {
    return (
      <span className="min-w-0 flex-1 truncate font-medium">
        {t("metroOption", { city: option.name })}
      </span>
    );
  }
  // Add the city when the airport's name doesn't say it.
  const city = option.municipality;
  const showCity = !normalise(option.name).includes(normalise(city));
  return (
    <span className="min-w-0 flex-1 truncate">
      {option.name}
      {showCity && <span className="text-muted-foreground"> · {city}</span>}
    </span>
  );
}

type BaseProps = {
  id: string;
  index: AirportIndex | null;
  invalid?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "data-cy"?: string;
  className?: string;
};

type CodeProps = BaseProps & {
  /** A 3-letter box whose text is the code itself. */
  variant?: "code";
  value: string;
  /** "typed" for keystrokes, "picked" for a choice from the list. */
  onChange: (code: string, how: "typed" | "picked") => void;
  onBlur?: () => void;
  /** Shown before the user types: the matches for the place. */
  suggestions: AirportOption[];
};

type SearchProps = BaseProps & {
  /** A wide search box: type a city, name or code, then pick. */
  variant: "search";
  onPick: (option: AirportOption) => void;
};

/**
 * An airport code input with a list of airports and city codes. The list
 * starts with the matches for the place typed beside it; typing searches
 * all airports by code, city or name.
 */
export function AirportCodeCombobox(props: CodeProps | SearchProps) {
  const t = useTranslations("search.flights.airport");
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  // Code boxes show the place's matches until the user types.
  const [filtering, setFiltering] = useState(false);
  const [query, setQuery] = useState("");

  const isSearch = props.variant === "search";
  const text = isSearch ? query : props.value;
  let options: AirportOption[] = [];
  if (props.index) {
    if (isSearch || (filtering && text.trim())) {
      options = searchAirports(props.index, text);
    } else if ("suggestions" in props) {
      options = props.suggestions;
    }
  }
  const active = Math.min(highlighted, Math.max(options.length - 1, 0));
  const selectedCode = isSearch ? undefined : props.value.trim().toUpperCase();

  const choose = (option: AirportOption) => {
    if (props.variant === "search") {
      props.onPick(option);
      setQuery("");
    } else {
      props.onChange(option.code, "picked");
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
      event.preventDefault();
      if (open && options[active]) choose(options[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const showList =
    open && (options.length > 0 || (filtering && Boolean(text.trim())));

  let list: ReactNode = null;
  if (showList) {
    list = (
      <ul
        id={listId}
        role="listbox"
        aria-label={t("listLabel")}
        className={cn(
          "bg-popover text-popover-foreground ring-foreground/5 absolute top-full z-50 mt-1.5 max-h-72 overflow-y-auto rounded-2xl p-1 shadow-2xl ring-1",
          isSearch ? "left-0 w-full" : "right-0 w-72 max-w-[calc(100vw-2rem)]",
        )}
        data-cy={`${props["data-cy"] ?? "airport"}-options`}
      >
        {options.length === 0 ? (
          <li className="text-muted-foreground px-3 py-2 text-sm">
            {t("noResults")}
          </li>
        ) : (
          options.map((option, index) => {
            const selected = option.code === selectedCode;
            return (
              <li
                key={`${option.kind}-${option.code}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={selected}
                // Keep focus in the input so blur doesn't close first.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(option)}
                onMouseEnter={() => setHighlighted(index)}
                className={cn(
                  "flex cursor-default items-center gap-2 rounded-xl px-3 py-2 text-sm",
                  index === active && "bg-muted",
                )}
                data-cy="airport-option"
                data-code={option.code}
              >
                <OptionText option={option} />
                <span className="text-muted-foreground font-mono text-xs">
                  {option.code}
                </span>
                {selected && <Check className="size-4 shrink-0" aria-hidden />}
              </li>
            );
          })
        )}
      </ul>
    );
  }

  return (
    <div className={cn("relative", props.className)}>
      {isSearch && (
        <Plane
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden
        />
      )}
      <Input
        id={props.id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && options[active] ? `${listId}-${active}` : undefined
        }
        aria-label={props["aria-label"]}
        aria-describedby={props["aria-describedby"]}
        aria-invalid={props.invalid ? true : undefined}
        autoComplete="off"
        spellCheck={false}
        maxLength={isSearch ? 100 : 3}
        placeholder={props.placeholder}
        className={cn(isSearch ? "pl-9" : "uppercase")}
        value={text}
        onChange={(e) => {
          if (props.variant === "search") {
            setQuery(e.target.value);
          } else {
            props.onChange(e.target.value.toUpperCase(), "typed");
          }
          setFiltering(true);
          setHighlighted(0);
          // A whole code is done: close the list so it doesn't cover the
          // fields below. Arrow keys or a click open it again.
          setOpen(isSearch || e.target.value.trim().length < 3);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setFiltering(false);
          if (props.variant !== "search") props.onBlur?.();
        }}
        onKeyDown={onKeyDown}
        data-cy={props["data-cy"]}
      />
      {list}
    </div>
  );
}
