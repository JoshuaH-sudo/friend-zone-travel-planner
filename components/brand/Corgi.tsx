import { cn } from "@/lib/utils";

/**
 * The Corgiroam mascot and logo, drawn as inline SVG so they follow the
 * theme. Fur, ear and outline colours come from the --corgi-* tokens in
 * app/globals.css.
 */

type SvgProps = { className?: string; title?: string };

const FUR = "var(--corgi-fur)";
const EAR = "var(--corgi-ear)";
const INK = "var(--corgi-ink)";
const BLAZE = "var(--corgi-blaze)";

function a11y(title?: string) {
  return title
    ? ({ role: "img", "aria-label": title } as const)
    : ({ "aria-hidden": true } as const);
}

/** The corgi's face, used on its own and inside the pin. */
function HeadShapes({ details = true }: { details?: boolean }) {
  return (
    <>
      <path
        d="M17 50 L21 6 L46 33 Z"
        fill={FUR}
        stroke={FUR}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M83 50 L79 6 L54 33 Z"
        fill={FUR}
        stroke={FUR}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {details && (
        <>
          <path d="M25 42 L26 18 L39 33 Z" fill={EAR} />
          <path d="M75 42 L74 18 L61 33 Z" fill={EAR} />
        </>
      )}
      <ellipse cx="50" cy="58" rx="35" ry="31" fill={FUR} />
      <path
        d="M50 30 C45 40 35 52 33 66 C33 80 43 88 50 88 C57 88 67 80 67 66 C65 52 55 40 50 30 Z"
        fill={BLAZE}
      />
      <circle cx="37" cy="56" r="4" fill="#1F2A44" />
      <circle cx="63" cy="56" r="4" fill="#1F2A44" />
      <ellipse cx="50" cy="69" rx="5.5" ry="4" fill="#1F2A44" />
      {details && (
        <path
          d="M50 73 Q46 79 41 76 M50 73 Q54 79 59 76"
          fill="none"
          stroke="#1F2A44"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </>
  );
}

/** The corgi's head on its own: empty states, the welcome dialog. */
export function CorgiHead({ className, title }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" className={className} {...a11y(title)}>
      <HeadShapes />
    </svg>
  );
}

/** The app mark: the corgi inside a map pin. */
export function CorgiPin({ className, title }: SvgProps) {
  return (
    <svg viewBox="0 0 100 120" className={className} {...a11y(title)}>
      <path
        d="M50 116 C50 116 8 72 8 46 C8 21 27 4 50 4 C73 4 92 21 92 46 C92 72 50 116 50 116 Z"
        fill={INK}
      />
      <g transform="translate(17 12) scale(0.66)">
        <HeadShapes details={false} />
      </g>
    </svg>
  );
}

/** The corgi trotting along a dotted route. */
export function CorgiRunner({ className, title }: SvgProps) {
  return (
    <svg viewBox="0 0 220 110" className={className} {...a11y(title)}>
      <path
        d="M4 96 C34 96 40 70 70 72"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeDasharray="1 8"
        strokeLinecap="round"
      />
      <circle cx="6" cy="96" r="5" fill={INK} />
      <g transform="translate(56 6)">
        <rect x="38" y="62" width="11" height="24" rx="5" fill={FUR} />
        <rect x="56" y="62" width="11" height="20" rx="5" fill={FUR} />
        <rect x="96" y="62" width="11" height="24" rx="5" fill={FUR} />
        <rect x="112" y="62" width="11" height="20" rx="5" fill={FUR} />
        <rect x="38" y="80" width="11" height="6" rx="3" fill={BLAZE} />
        <rect x="96" y="80" width="11" height="6" rx="3" fill={BLAZE} />
        <rect x="30" y="38" width="96" height="36" rx="18" fill={FUR} />
        <ellipse cx="80" cy="69" rx="34" ry="6" fill={BLAZE} />
        <circle cx="33" cy="50" r="11" fill={EAR} />
        <circle cx="128" cy="38" r="19" fill={FUR} />
        <path
          d="M114 28 L117 4 L130 22 Z"
          fill={FUR}
          stroke={FUR}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M126 22 L138 2 L144 26 Z"
          fill={FUR}
          stroke={FUR}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <ellipse cx="145" cy="46" rx="11" ry="8" fill={BLAZE} />
        <circle cx="155" cy="43" r="3.4" fill="#1F2A44" />
        <circle cx="133" cy="35" r="2.8" fill="#1F2A44" />
      </g>
    </svg>
  );
}

/** "corgiroam" set in the display face. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-display text-foreground text-lg font-semibold tracking-tight",
        className,
      )}
    >
      corgi<span className="text-accent">roam</span>
    </span>
  );
}
