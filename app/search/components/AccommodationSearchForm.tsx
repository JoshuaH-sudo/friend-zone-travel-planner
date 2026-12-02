"use client";

import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { addDays } from "date-fns";
import { ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { useSettings } from "@/lib/SettingsProvider";
import {
  DatePicker,
  parseLocalDate,
  toLocalDateString,
} from "@/components/ui/date-picker";
import {
  ACCOMMODATION_LIMITS,
  PRICE_RANGE,
  buildAccommodationLinks,
  toAccommodationSearch,
  type AccommodationSearchInput,
} from "@/lib/booking-links";
import { cn } from "@/lib/utils";

const MAX_CHILDREN = ACCOMMODATION_LIMITS.children.max;

// Currency comes from Settings, not from the form.
type AccommodationSearchValues = Omit<AccommodationSearchInput, "currency">;

const defaultValues: AccommodationSearchValues = {
  destination: "",
  checkIn: "",
  checkOut: "",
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

export function AccommodationSearchForm() {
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
    return z
      .object({
        destination: z.string().trim().min(1, t("errors.destinationRequired")),
        // Dates are optional; links omit them until both are chosen.
        checkIn: z.string(),
        checkOut: z.string(),
        adults: count(1, 30, t("errors.adultsRange")),
        children: count(0, MAX_CHILDREN, t("errors.childrenRange")),
        rooms: count(1, 30, t("errors.roomsRange")),
        childAges: z.array(count(0, 17, t("errors.childAgeRequired"))),
        priceRange: z.tuple([z.number(), z.number()]),
      })
      .refine(
        (data) => {
          const checkIn = parseLocalDate(data.checkIn);
          const checkOut = parseLocalDate(data.checkOut);
          return !checkIn || !checkOut || checkOut > checkIn;
        },
        {
          message: t("errors.checkOutAfterCheckIn"),
          path: ["checkOut"],
          // Run even when other fields (e.g. an empty destination) fail.
          when: () => true,
        },
      );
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
    defaultValues,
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

  // Links are rebuilt on every change from whatever is currently valid.
  const values = watch();
  const links = buildAccommodationLinks(
    toAccommodationSearch({ ...values, currency: defaultCurrency }),
  );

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

  const checkIn = values.checkIn;
  const today = toLocalDateString(new Date());
  const checkInDate = parseLocalDate(checkIn);
  const minCheckOut = checkInDate
    ? toLocalDateString(addDays(checkInDate, 1))
    : toLocalDateString(addDays(new Date(), 1));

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
          <Label htmlFor="search-destination">{t("destination")}</Label>
          <Input
            id="search-destination"
            autoComplete="off"
            placeholder={t("destinationPlaceholder")}
            aria-invalid={errors.destination ? true : undefined}
            data-cy="search-destination-input"
            {...register("destination")}
          />
          <FieldError
            data-cy="search-destination-error"
            errors={[errors.destination]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="search-checkIn">{t("checkIn")}</Label>
            <Controller
              control={control}
              name="checkIn"
              rules={{ deps: ["checkOut"] }}
              render={({ field }) => (
                <DatePicker
                  id="search-checkIn"
                  value={field.value}
                  onChange={field.onChange}
                  min={today}
                  placeholder={t("pickDate")}
                  invalid={!!errors.checkIn}
                  data-cy="search-checkin-input"
                />
              )}
            />
            <FieldError
              data-cy="search-checkin-error"
              errors={[errors.checkIn]}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="search-checkOut">{t("checkOut")}</Label>
            <Controller
              control={control}
              name="checkOut"
              render={({ field }) => (
                <DatePicker
                  id="search-checkOut"
                  value={field.value}
                  onChange={field.onChange}
                  min={minCheckOut}
                  placeholder={t("pickDate")}
                  invalid={!!errors.checkOut}
                  data-cy="search-checkout-input"
                />
              )}
            />
            <FieldError
              data-cy="search-checkout-error"
              errors={[errors.checkOut]}
            />
          </div>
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

      <section
        aria-labelledby="search-results-title"
        className="space-y-3"
        data-cy="provider-links"
      >
        <div>
          <h3 id="search-results-title" className="text-lg font-semibold">
            {t("resultsTitle")}
          </h3>
          <p className="text-muted-foreground text-sm">
            {t("resultsDescription")}
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((link) => (
            <li key={link.id} className="flex flex-col gap-1">
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                data-cy={`provider-link-${link.id}`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "w-full justify-between",
                )}
              >
                <span>{t("openProvider", { provider: link.label })}</span>
                <ExternalLink className="h-4 w-4" aria-hidden />
                <span className="sr-only">{t("opensInNewTab")}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
