"use client";

import { useLocale, useTranslations } from "next-intl";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PopoverContent,
  PopoverRoot,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { TRAIN_FIELDS, type TrainField } from "@/lib/train-links";

/**
 * How a form field looks while a provider's hint is open: outlined when
 * the provider's link carries it, greyed out and inert when it doesn't.
 * Nothing changes while no hint is open.
 */
export function fieldHintProps(
  used: ReadonlySet<TrainField> | null,
  fields: readonly TrainField[],
): {
  className?: string;
  inert?: boolean;
  "data-field-state"?: "used" | "unused";
} {
  if (!used) return {};
  return fields.some((field) => used.has(field))
    ? {
        className:
          "outline-primary rounded-md outline-2 outline-offset-4 transition-[outline-color]",
        "data-field-state": "used",
      }
    : {
        className: "opacity-40 transition-opacity",
        inert: true,
        "data-field-state": "unused",
      };
}

/**
 * Helper text and one info button per provider, above the provider links.
 * Opening a provider's info lists the fields its link fills in and those
 * the user enters on its site; the form highlights them meanwhile.
 */
export function ProviderFieldHints({
  providers,
  fieldsFor,
  openId,
  onOpenChange,
}: {
  /** The providers shown, in the order they are listed. */
  providers: { id: string; label: string }[];
  /** The fields a provider's link carries. */
  fieldsFor: (id: string) => readonly TrainField[];
  /** The provider whose info is open, if any. */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
}) {
  const t = useTranslations("search.trains.fieldHints");
  const tn = useTranslations("search.trains.fieldNames");
  const locale = useLocale();
  const list = (fields: readonly TrainField[]) =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(
      fields.map((field) => tn(field)),
    );

  if (providers.length === 0) return null;

  return (
    <div className="space-y-2" data-cy="provider-field-hints">
      <p
        className="text-muted-foreground text-xs"
        data-cy="train-providers-note"
      >
        {t("intro")}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {providers.map((provider) => {
          const fields = fieldsFor(provider.id);
          const missing = TRAIN_FIELDS.filter((f) => !fields.includes(f));
          const open = openId === provider.id;
          return (
            <li key={provider.id}>
              <PopoverRoot
                open={open}
                onOpenChange={(next) => onOpenChange(next ? provider.id : null)}
              >
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant={open ? "secondary" : "outline"}
                      size="xs"
                      title={t("button", { provider: provider.label })}
                      data-cy={`provider-field-hint-${provider.id}`}
                      data-missing={missing.length || undefined}
                    />
                  }
                >
                  <Info aria-hidden />
                  {provider.label}
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="max-w-72 space-y-2 p-3 text-sm"
                  data-cy={`provider-field-hint-popup-${provider.id}`}
                >
                  <p className="font-medium">
                    {t("uses", { provider: provider.label })}
                  </p>
                  <p>{list(fields)}</p>
                  {missing.length > 0 && (
                    <>
                      <p className="font-medium">
                        {t("skips", { provider: provider.label })}
                      </p>
                      <p>{list(missing)}</p>
                    </>
                  )}
                  <p className="text-muted-foreground text-xs">
                    {t("legend")}
                  </p>
                </PopoverContent>
              </PopoverRoot>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Class names for the fields' wrappers, so `cn` can merge them. */
export const hintClass = (
  props: ReturnType<typeof fieldHintProps>,
  className?: string,
) => ({ ...props, className: cn(className, props.className) });
