import { cn } from "@/lib/utils";
import type { TrainField } from "@/lib/train-links";

/**
 * How a form field looks while a provider's link is hovered: outlined when
 * the provider's link carries it, greyed out and inert when it doesn't.
 * Nothing changes while no provider is hovered.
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

/** Class names for the fields' wrappers, so `cn` can merge them. */
export const hintClass = (
  props: ReturnType<typeof fieldHintProps>,
  className?: string,
) => ({ ...props, className: cn(className, props.className) });
