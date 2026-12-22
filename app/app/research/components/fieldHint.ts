import { cn } from "@/lib/utils";

/**
 * How a form field looks while a provider's link is hovered: a soft tinted
 * overlay when the provider's link carries it, greyed out when it doesn't.
 * The overlay ignores the pointer, and greyed-out fields stay usable: a
 * pointer passing over a link mustn't take focus from a field being typed
 * in. Nothing changes while no provider is hovered.
 */
export function fieldHintProps<F extends string>(
  used: ReadonlySet<string> | null,
  fields: readonly F[],
): {
  className?: string;
  "data-field-state"?: "used" | "unused";
} {
  if (!used) return {};
  return fields.some((field) => used.has(field))
    ? {
        className:
          "relative after:pointer-events-none after:absolute after:-inset-1.5 after:rounded-xl after:bg-primary/10 after:ring-1 after:ring-primary/20",
        "data-field-state": "used",
      }
    : {
        className: "opacity-40 transition-opacity",
        "data-field-state": "unused",
      };
}

/** Class names for the fields' wrappers, so `cn` can merge them. */
export const hintClass = (
  props: ReturnType<typeof fieldHintProps>,
  className?: string,
) => ({ ...props, className: cn(className, props.className) });
