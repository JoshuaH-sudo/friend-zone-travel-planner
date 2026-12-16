"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, MapPin, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PlaceFieldProps } from "@/app/research/components/TravelSearchForm";

type Option =
  | { kind: "place"; name: string }
  | { kind: "create"; name: string };

/**
 * A searchable place input (flight origin or destination) over a board's
 * places. Typing filters
 * the places; a name that is not one of them can be added to the board.
 */
export function DestinationCombobox({
  field,
  places,
  canCreate,
  onCreate,
}: {
  field: PlaceFieldProps;
  /** The board's place names, in order. */
  places: string[];
  /** Whether a new place can still be added (the board has room). */
  canCreate: boolean;
  /** Add a place with this name to the board. */
  onCreate: (name: string) => void;
}) {
  const t = useTranslations("boards.search");
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  // Show every place until the user types, so the list works as a picker.
  const [filtering, setFiltering] = useState(false);

  const query = field.value.trim();
  const lower = query.toLowerCase();
  const matches = filtering && query
    ? places.filter((name) => name.toLowerCase().includes(lower))
    : places;
  const exact = places.some((name) => name.toLowerCase() === lower);
  const options: Option[] = [
    ...matches.map((name): Option => ({ kind: "place", name })),
    ...(query && !exact && canCreate
      ? [{ kind: "create", name: query } as Option]
      : []),
  ];
  const active = Math.min(highlighted, options.length - 1);

  const choose = (option: Option) => {
    if (option.kind === "create") onCreate(option.name);
    field.onChange(option.name);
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

  return (
    <div className="relative">
      <MapPin
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden
      />
      <Input
        id={field.id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && options[active] ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        required
        aria-required
        placeholder={field.placeholder}
        aria-invalid={field.invalid ? true : undefined}
        className="pr-9 pl-9"
        value={field.value}
        onChange={(e) => {
          field.onChange(e.target.value);
          setFiltering(true);
          setHighlighted(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setFiltering(false);
          field.onBlur();
        }}
        onKeyDown={onKeyDown}
        data-cy={`search-${field.name}-input`}
      />
      <ChevronDown
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
        aria-hidden
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="bg-popover text-popover-foreground ring-foreground/5 absolute z-50 mt-1.5 max-h-72 w-full overflow-y-auto rounded-2xl p-1 shadow-2xl ring-1"
          data-cy={`${field.name}-options`}
        >
          {options.length === 0 ? (
            <li className="text-muted-foreground px-3 py-2 text-sm">
              {t("noPlaces")}
            </li>
          ) : (
            options.map((option, index) => {
              const selected =
                option.kind === "place" &&
                option.name.toLowerCase() === lower;
              return (
                <li
                  key={`${option.kind}-${option.name}`}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected}
                  // Keep focus in the input so blur doesn't close first.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(option)}
                  onMouseEnter={() => setHighlighted(index)}
                  className={cn(
                    "flex cursor-default items-center gap-2 rounded-xl px-3 py-2 text-sm",
                    // Muted, not the accent: the add option's text is the
                    // primary colour, which clashes with the accent.
                    index === active && "bg-muted",
                    option.kind === "create" && "text-primary font-medium",
                  )}
                  data-cy={
                    option.kind === "create"
                      ? `${field.name}-create`
                      : `${field.name}-option`
                  }
                >
                  {option.kind === "create" ? (
                    <>
                      <Plus className="size-4 shrink-0" aria-hidden />
                      {t("addToPlaces", { name: option.name })}
                    </>
                  ) : (
                    <>
                      <span className="flex-1 truncate">{option.name}</span>
                      {selected && (
                        <Check className="size-4 shrink-0" aria-hidden />
                      )}
                    </>
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
