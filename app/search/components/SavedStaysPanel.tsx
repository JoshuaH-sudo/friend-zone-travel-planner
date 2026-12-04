"use client";

import { useState, type ClipboardEvent, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { differenceInCalendarDays, addDays } from "date-fns";
import { CalendarDays, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/ui/field";
import { CurrencySelect } from "@/components/ui/currency-select";
import {
  DatePicker,
  parseLocalDate,
  toLocalDateString,
} from "@/components/ui/date-picker";
import { useSettings } from "@/lib/SettingsProvider";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { convert } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSearchDates } from "./SearchDatesContext";
import {
  groupByPlatform,
  parseStayUrl,
  priceBreakdown,
  useSavedStays,
  type PriceBasis,
  type SavedStay,
  type StayDetails,
} from "./useSavedStays";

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
  const { perNight, total } = priceBreakdown(stay);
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
              stay.priceBasis ?? "night",
              money(stay.price, currency, locale),
            ),
          })}
        </p>
      )}
    </div>
  );
}

/** "10 – 14 Mar 2027 · 4 nights", or a single date when only one is set. */
function StayDatesText({
  checkIn,
  checkOut,
}: {
  checkIn?: string;
  checkOut?: string;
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
    text = `${format.formatRange(start, end)} · ${t("nights", {
      count: differenceInCalendarDays(end, start),
    })}`;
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

/** Paste accommodation links and keep them, grouped by platform. */
export function SavedStaysPanel() {
  const t = useTranslations("search.savedStays");
  const { stays, add, edit, remove } = useSavedStays();
  const { dates } = useSearchDates();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (text: string) => {
    const result = add(text, dates);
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
          {groupByPlatform(stays).map((group) => (
            <section
              key={group.platform}
              aria-labelledby={`stay-group-${group.platform}`}
              data-cy="saved-stay-group"
              data-platform={group.platform}
            >
              <h3
                id={`stay-group-${group.platform}`}
                className="text-muted-foreground mb-2 flex items-baseline justify-between text-xs font-semibold tracking-wide uppercase"
              >
                <span data-cy="saved-stay-group-name">{group.platform}</span>
                <span className="font-normal normal-case">
                  {t("count", { count: group.stays.length })}
                </span>
              </h3>
              <ul className="bg-card divide-y rounded-lg border">
                {group.stays.map((stay) => (
                  <StayRow
                    key={stay.id}
                    stay={stay}
                    onEdit={(details) => edit(stay.id, details)}
                    onRemove={() => remove(stay.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** Edit form values, all as typed. */
type Draft = Record<
  "name" | "price" | "currency" | "checkIn" | "checkOut" | "notes",
  string
> & { priceBasis: PriceBasis };

const emptyDraft: Draft = {
  name: "",
  price: "",
  currency: "",
  priceBasis: "night",
  checkIn: "",
  checkOut: "",
  notes: "",
};

function StayRow({
  stay,
  onEdit,
  onRemove,
}: {
  stay: SavedStay;
  onEdit: (details: StayDetails) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("search.savedStays");
  const { defaultCurrency } = useSettings();
  const { dates } = useSearchDates();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);

  const startEditing = () => {
    setDraft({
      name: stay.name ?? "",
      price: stay.price?.toString() ?? "",
      currency: stay.currency ?? defaultCurrency,
      priceBasis: stay.priceBasis ?? "night",
      // A link saved before dates were chosen picks up the search's dates.
      checkIn: stay.checkIn ?? (stay.checkOut ? "" : (dates.checkIn ?? "")),
      checkOut: stay.checkOut ?? (stay.checkIn ? "" : (dates.checkOut ?? "")),
      notes: stay.notes ?? "",
    });
    setEditing(true);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const price = draft.price.trim() ? Number(draft.price) : undefined;
    const start = parseLocalDate(draft.checkIn);
    const end = parseLocalDate(draft.checkOut);
    onEdit({
      ...draft,
      price: price !== undefined && Number.isFinite(price) ? price : undefined,
      // Drop a check-out that isn't after check-in.
      checkOut: end && (!start || end > start) ? draft.checkOut : undefined,
    });
    setEditing(false);
  };

  const id = (key: keyof Draft | "basis") => `stay-${stay.id}-${key}`;
  const change = (key: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));
  const checkInDate = parseLocalDate(draft.checkIn);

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
            <span className="truncate">{stay.name ?? shortUrl(stay.url)}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="sr-only">{t("opensInNewTab")}</span>
          </a>
          {!editing && (
            <div className="mt-0.5 space-y-0.5 text-sm">
              <StayPrice stay={stay} />
              <StayDatesText checkIn={stay.checkIn} checkOut={stay.checkOut} />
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
                  onClick={() => setDraft((d) => ({ ...d, priceBasis: basis }))}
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
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor={id("checkIn")} className="text-xs">
                {t("fields.checkIn")}
              </Label>
              <DatePicker
                id={id("checkIn")}
                value={draft.checkIn}
                onChange={(value) =>
                  setDraft((d) => ({ ...d, checkIn: value }))
                }
                placeholder={t("datePlaceholder")}
                data-cy="saved-stay-edit-checkin"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={id("checkOut")} className="text-xs">
                {t("fields.checkOut")}
              </Label>
              <DatePicker
                id={id("checkOut")}
                value={draft.checkOut}
                onChange={(value) =>
                  setDraft((d) => ({ ...d, checkOut: value }))
                }
                min={
                  checkInDate
                    ? toLocalDateString(addDays(checkInDate, 1))
                    : undefined
                }
                placeholder={t("datePlaceholder")}
                data-cy="saved-stay-edit-checkout"
              />
            </div>
          </div>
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
