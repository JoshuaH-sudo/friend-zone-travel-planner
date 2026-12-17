import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

/*
 * Corgi Trip mascot artwork, redrawn from the brand concepts. The fur and the
 * face colours stay the same in both themes; parts that sit on the page (the
 * map pin, the dotted route) use `currentColor` so they follow the text colour.
 */

export const FUR = "#E8833A";
export const EAR = "#F6C9A8";
export const NAVY = "#1F2A44";
export const WHITE = "#FFFFFF";

type SvgProps = Omit<SVGProps<SVGSVGElement>, "viewBox">;

/** The corgi's face, drawn in a 100 × 100 box. */
export function HeadShapes({
  detail = "full",
  eyes = "open",
}: {
  detail?: "full" | "small";
  eyes?: "open" | "closed";
}) {
  return (
    <>
      <path d="M17 50 L21 6 L46 33 Z" fill={FUR} stroke={FUR} strokeWidth="6" strokeLinejoin="round" />
      <path d="M83 50 L79 6 L54 33 Z" fill={FUR} stroke={FUR} strokeWidth="6" strokeLinejoin="round" />
      {detail === "full" && (
        <>
          <path d="M25 42 L26 18 L39 33 Z" fill={EAR} />
          <path d="M75 42 L74 18 L61 33 Z" fill={EAR} />
        </>
      )}
      <ellipse cx="50" cy="58" rx="35" ry="31" fill={FUR} />
      <path d="M50 30 C45 40 35 52 33 66 C33 80 43 88 50 88 C57 88 67 80 67 66 C65 52 55 40 50 30 Z" fill={WHITE} />
      {eyes === "open" ? (
        <>
          <circle cx="37" cy="56" r={detail === "full" ? 4 : 4.5} fill={NAVY} />
          <circle cx="63" cy="56" r={detail === "full" ? 4 : 4.5} fill={NAVY} />
        </>
      ) : (
        <path d="M32 56 Q37 60 42 56 M58 56 Q63 60 68 56" fill="none" stroke={NAVY} strokeWidth="2.4" strokeLinecap="round" />
      )}
      {detail === "full" && (
        <>
          <ellipse cx="50" cy="69" rx="5.5" ry="4" fill={NAVY} />
          <path d="M50 73 Q46 79 41 76 M50 73 Q54 79 59 76" fill="none" stroke={NAVY} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </>
  );
}

/** The corgi's head on its own: tutorial, badges and hero art. */
export function CorgiHead({ className, ...props }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className} {...props}>
      <HeadShapes />
    </svg>
  );
}

/**
 * The logo: the corgi inside a map pin. The pin takes the text colour, so it
 * is navy on cream and cream on navy.
 */
export function CorgiPin({ className, ...props }: SvgProps) {
  return (
    <svg viewBox="0 0 100 120" aria-hidden className={className} {...props}>
      <path
        d="M50 116 C50 116 8 72 8 46 C8 21 27 4 50 4 C73 4 92 21 92 46 C92 72 50 116 50 116 Z"
        fill="currentColor"
      />
      <g transform="translate(17 12) scale(0.66)">
        <HeadShapes detail="small" />
      </g>
    </svg>
  );
}

/** The corgi trotting along a dotted route; the route takes the text colour. */
export function CorgiRunner({
  className,
  route = true,
  ...props
}: SvgProps & { route?: boolean }) {
  return (
    <svg
      viewBox={route ? "0 0 220 100" : "84 6 136 92"}
      aria-hidden
      className={className}
      {...props}
    >
      {route && (
        <>
          <path
            d="M4 92 C34 92 40 66 70 68"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="1 8"
            strokeLinecap="round"
          />
          <circle cx="6" cy="92" r="5" fill="currentColor" />
        </>
      )}
      <g transform="translate(56 6)">
        <rect x="38" y="62" width="11" height="24" rx="5" fill={FUR} />
        <rect x="56" y="62" width="11" height="20" rx="5" fill={FUR} />
        <rect x="96" y="62" width="11" height="24" rx="5" fill={FUR} />
        <rect x="112" y="62" width="11" height="20" rx="5" fill={FUR} />
        <rect x="38" y="80" width="11" height="6" rx="3" fill={WHITE} />
        <rect x="96" y="80" width="11" height="6" rx="3" fill={WHITE} />
        <rect x="30" y="38" width="96" height="36" rx="18" fill={FUR} />
        <ellipse cx="80" cy="69" rx="34" ry="6" fill={WHITE} />
        <circle cx="33" cy="50" r="11" fill="#FFE9D6" />
        <circle cx="128" cy="38" r="19" fill={FUR} />
        <path d="M114 28 L117 4 L130 22 Z" fill={FUR} stroke={FUR} strokeWidth="5" strokeLinejoin="round" />
        <path d="M126 22 L138 2 L144 26 Z" fill={FUR} stroke={FUR} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="145" cy="46" rx="11" ry="8" fill={WHITE} />
        <circle cx="155" cy="43" r="3.4" fill={NAVY} />
        <circle cx="133" cy="35" r="2.8" fill={NAVY} />
      </g>
    </svg>
  );
}

/** "corgitrip" in the heading font, with "trip" in the fur colour. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-heading text-foreground text-xl leading-none font-semibold tracking-tight",
        className,
      )}
    >
      corgi<span className="text-accent-strong">trip</span>
    </span>
  );
}

/**
 * Decoration for the navy-to-lagoon hero banners: a dotted route across the
 * bottom and the corgi peeking up from the corner. Purely visual.
 */
export function HeroBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg
        className="absolute bottom-0 left-0 h-28 w-full"
        viewBox="0 0 460 120"
        preserveAspectRatio="none"
      >
        <path
          d="M-10 100 C80 60 140 120 230 80 S380 40 470 70"
          fill="none"
          stroke="#4FA39C"
          strokeWidth="4"
          strokeDasharray="1 10"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <CorgiHead className="absolute -right-4 -bottom-16 hidden size-48 rotate-[-8deg] opacity-95 sm:block lg:size-56" />
    </div>
  );
}
