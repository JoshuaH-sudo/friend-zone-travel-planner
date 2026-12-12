"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { useSettings } from "@/lib/SettingsProvider";
import { toLocalDateString } from "@/components/ui/date-picker";
import {
  ACCOMMODATION_LIMITS,
  PRICE_RANGE,
  toAccommodationSearch,
  type AccommodationSearchInput,
} from "@/lib/booking-links";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { useSearchDates } from "./SearchDatesContext";
import { DateOptionChips } from "./DateOptionChips";
import { ProviderLinks } from "./ProviderLinks";
import { CreateBoardFromSearch } from "./CreateBoardFromSearch";

const MAX_CHILDREN = ACCOMMODATION_LIMITS.children.max;

// Currency comes from Settings and dates from the date options, not from
// the form.
export type AccommodationSearchValues = Omit<
  AccommodationSearchInput,
  "currency" | "checkIn" | "checkOut"
>;

const defaultValues: AccommodationSearchValues = {
  destination: "",
  adults: 2,
  children: 0,
  rooms: 1,
  childAges: [],
  priceRange: [PRICE_RANGE.min, PRICE_RANGE.max],
};

/** Clamp a possibly-NaN child count into the renderable range. */
function childCount(value: number): number {
  if (!Number.isInteger(value)) return 0;
  return Math.min(Math.max(value, 0), MAX_CHILDREN);
}

/** What a custom destination input gets from the form. */
export type DestinationFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid: boolean;
  placeholder: string;
};

export function AccommodationSearchForm({
  initialValues,
  createBoard = false,
  renderDestination,
}: {
  /** Replace the destination text input, e.g. with a board's places. */
  renderDestination?: (field: DestinationFieldProps) => ReactNode;
  /** Starting values, e.g. a board's place and travellers. */
  initialValues?: Partial<AccommodationSearchValues>;
  /** Offer to start a board from this search. */
  createBoard?: boolean;
} = {}) {
  const t = useTranslations("search");
  const locale = useLocale();
  const { defaultCurrency } = useSettings();

  const schema = useMemo(() => {
    const count = (min: number, max: number, message: string) =>
      z
        .number({ error: message })
        .int(message)
        .min(min, message)
        .max(max, message);
    return z.object({
      destination: z.string().trim().min(1, t("errors.destinationRequired")),
      adults: count(1, 30, t("errors.adultsRange")),
      children: count(0, MAX_CHILDREN, t("errors.childrenRange")),
      rooms: count(1, 30, t("errors.roomsRange")),
      childAges: z.array(count(0, 17, t("errors.childAgeRequired"))),
      priceRange: z.tuple([z.number(), z.number()]),
    });
  }, [t]);

  const {
    register,
    control,
    watch,
    setValue,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<AccommodationSearchValues>({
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

  const { active, validOptions, activeError, updateActive } = useSearchDates();

  // Links are rebuilt on every change from whatever is currently valid.
  const values = watch();
  const searchFor = (dates: { checkIn: string; checkOut: string }) =>
    toAccommodationSearch({
      ...values,
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      currency: defaultCurrency,
    });
  const search = searchFor(active);
  const optionSearches = validOptions.map((option) => ({
    option,
    search: searchFor(option),
  }));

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

  return (
    <div className="flex flex-col gap-6">
      <form
        noValidate
        onSubmit={(e) => e.preventDefault()}
        className="space-y-4"
        data-cy="accommodation-search-form"
      >
        <div className="space-y-2">
          <Label htmlFor="search-destination">
            {t("destination")}
            <span className="text-destructive" aria-hidden>
              *
            </span>
            <span className="sr-only">({t("required")})</span>
          </Label>
          {renderDestination ? (
            <Controller
              control={control}
              name="destination"
              render={({ field }) => (
                <>
                  {renderDestination({
                    id: "search-destination",
                    value: field.value ?? "",
                    onChange: field.onChange,
                    onBlur: field.onBlur,
                    invalid: !!errors.destination,
                    placeholder: t("destinationPlaceholder"),
                  })}
                </>
              )}
            />
          ) : (
            <Input
              id="search-destination"
              autoComplete="off"
              required
              aria-required
              placeholder={t("destinationPlaceholder")}
              aria-invalid={errors.destination ? true : undefined}
              data-cy="search-destination-input"
              {...register("destination")}
            />
          )}
          <FieldError
            data-cy="search-destination-error"
            errors={[errors.destination]}
          />
        </div>

        <div className="space-y-2">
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
          <FieldError data-cy="search-dates-error">
            {activeError === "duplicate"
              ? t("errors.duplicateDates")
              : activeError === "checkOutAfterCheckIn"
                ? t("errors.checkOutAfterCheckIn")
                : null}
          </FieldError>
          <DateOptionChips />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {numberField("adults", 1, 30)}
          {numberField("children", 0, MAX_CHILDREN)}
          {numberField("rooms", 1, 30)}
        </div>

        {children > 0 && (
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
        )}

        <div className="space-y-3">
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
        <ProviderLinks search={search} optionSearches={optionSearches} />
      ) : (
        <p
          className="text-muted-foreground bg-secondary/60 rounded-xl p-4 text-sm"
          data-cy="provider-links-need-destination"
        >
          {t("needDestination")}
        </p>
      )}

      {createBoard && (
        <CreateBoardFromSearch
          destination={values.destination ?? ""}
          travellers={
            Number.isInteger(values.adults) && values.adults >= 1
              ? values.adults + (Number.isInteger(values.children) ? values.children : 0)
              : undefined
          }
          nights={validOptions.find((o) => o.id === active.id)?.nights}
        />
      )}
    </div>
  );
}
