import { cn } from "@/lib/utils";

/*
 * Link styles for calls to action. The shared `buttonVariants` lives in a
 * client module, so server components use these instead.
 */
const base =
  "inline-flex items-center justify-center gap-2 rounded-4xl font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export const ctaClass = {
  primary: cn(
    base,
    "bg-accent text-accent-foreground shadow-elegant hover:bg-accent/90 h-12 px-6 text-base",
  ),
  secondary: cn(
    base,
    "border-border bg-card text-foreground hover:bg-secondary h-12 border px-6 text-base",
  ),
  small: cn(
    base,
    "bg-primary text-primary-foreground hover:bg-primary/85 h-9 px-4 text-sm",
  ),
};
