import type { ReactNode, SVGProps } from "react";
import { EAR, FUR, HeadShapes, NAVY, WHITE } from "@/components/brand/Corgi";

/*
 * Corgi scenes for the marketing page, in the same palette as the logo. Fur,
 * face and props keep their colours in both themes; ground shadows, routes,
 * paw prints and clouds use `currentColor`, so they follow the text colour.
 *
 * Pass `title` for artwork that carries meaning; without it the artwork is
 * hidden from assistive technology.
 */

const LAGOON = "#2F7F7A";
const CREAM = "#FFF7EE";
const RUST = "#B35219";

type SceneProps = Omit<SVGProps<SVGSVGElement>, "viewBox" | "children"> & {
  title?: string;
};

function Svg({
  viewBox,
  title,
  children,
  ...props
}: SceneProps & { viewBox: string; children: ReactNode }) {
  return (
    <svg
      viewBox={viewBox}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      {...props}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** A soft shadow under a character. */
function Ground({ cx = 100, cy = 190, rx = 66 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry="7" fill="currentColor" opacity="0.12" />;
}

/**
 * A corgi sitting, facing us, in a 200 × 200 box. `leftPaw` replaces the
 * standing front-left leg (for waving or holding things).
 */
function SittingCorgi({
  leftPaw,
  rightPaw,
  eyes,
}: {
  leftPaw?: ReactNode;
  rightPaw?: ReactNode;
  eyes?: "open" | "closed";
}) {
  return (
    <g>
      {/* Tail fluff peeking out behind */}
      <circle cx="152" cy="168" r="12" fill={FUR} />
      <circle cx="158" cy="164" r="6" fill={WHITE} />
      {/* Back legs */}
      <ellipse cx="62" cy="178" rx="20" ry="11" fill={FUR} />
      <ellipse cx="138" cy="178" rx="20" ry="11" fill={FUR} />
      {/* Body and bib */}
      <ellipse cx="100" cy="142" rx="50" ry="46" fill={FUR} />
      <path d="M100 98 C80 112 74 140 78 160 C82 178 118 178 122 160 C126 140 120 112 100 98 Z" fill={WHITE} />
      {/* Front legs */}
      {leftPaw ?? (
        <g>
          <rect x="76" y="148" width="17" height="38" rx="8.5" fill={FUR} />
          <rect x="76" y="176" width="17" height="10" rx="5" fill={WHITE} />
        </g>
      )}
      {rightPaw ?? (
        <g>
          <rect x="107" y="148" width="17" height="38" rx="8.5" fill={FUR} />
          <rect x="107" y="176" width="17" height="10" rx="5" fill={WHITE} />
        </g>
      )}
      {/* Head */}
      <g transform="translate(55 14) scale(0.9)">
        <HeadShapes eyes={eyes} />
      </g>
    </g>
  );
}

/** Hero: a corgi sitting next to a packed suitcase covered in stickers. */
export function CorgiSuitcase(props: SceneProps) {
  return (
    <Svg viewBox="0 0 260 200" {...props}>
      <Ground cx={130} rx={110} />
      <g transform="translate(-6 0)">
        <SittingCorgi />
      </g>
      {/* Suitcase */}
      <g transform="translate(168 96)">
        <path d="M24 0 h24 a6 6 0 0 1 6 6 v12 h-8 v-10 h-20 v10 h-8 v-12 a6 6 0 0 1 6 -6 Z" fill={NAVY} />
        <rect x="0" y="16" width="72" height="76" rx="10" fill={LAGOON} />
        <rect x="14" y="16" width="6" height="76" fill={NAVY} opacity="0.25" />
        <rect x="52" y="16" width="6" height="76" fill={NAVY} opacity="0.25" />
        <circle cx="38" cy="44" r="11" fill={EAR} />
        <path d="M32 44 l4 4 l8 -9" fill="none" stroke={RUST} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="24" y="64" width="30" height="14" rx="4" fill={CREAM} transform="rotate(-8 39 71)" />
        <circle cx="12" cy="98" r="5" fill={NAVY} />
        <circle cx="60" cy="98" r="5" fill={NAVY} />
      </g>
    </Svg>
  );
}

/** Compare: a corgi peering through binoculars. */
export function CorgiBinoculars(props: SceneProps) {
  const arm = (from: number, to: number) => (
    <path d={`M${from} 150 L${to} 92`} stroke={FUR} strokeWidth="17" strokeLinecap="round" />
  );
  return (
    <Svg viewBox="0 0 200 200" {...props}>
      <Ground />
      <SittingCorgi leftPaw={arm(86, 82)} rightPaw={arm(114, 118)} />
      {/* Binoculars over the eyes */}
      <g>
        <rect x="76" y="56" width="20" height="26" rx="7" fill={NAVY} />
        <rect x="104" y="56" width="20" height="26" rx="7" fill={NAVY} />
        <rect x="94" y="62" width="12" height="10" rx="3" fill={NAVY} />
        <circle cx="86" cy="58" r="8" fill={LAGOON} stroke={NAVY} strokeWidth="3" />
        <circle cx="114" cy="58" r="8" fill={LAGOON} stroke={NAVY} strokeWidth="3" />
        <circle cx="83" cy="55" r="2.4" fill={WHITE} opacity="0.85" />
        <circle cx="111" cy="55" r="2.4" fill={WHITE} opacity="0.85" />
      </g>
      {/* Paws holding them */}
      <ellipse cx="80" cy="88" rx="10" ry="8" fill={WHITE} />
      <ellipse cx="120" cy="88" rx="10" ry="8" fill={WHITE} />
    </Svg>
  );
}

/** Plan: a corgi holding an unfolded map with a dotted route on it. */
export function CorgiMap(props: SceneProps) {
  return (
    <Svg viewBox="0 0 200 200" {...props}>
      <Ground />
      <SittingCorgi />
      <g transform="translate(46 118)">
        <path d="M0 6 L36 0 L72 6 L108 0 L108 60 L72 66 L36 60 L0 66 Z" fill={CREAM} stroke={NAVY} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M36 0 V60 M72 6 V66" stroke={NAVY} strokeWidth="1.5" opacity="0.3" />
        <path d="M16 50 C30 30 48 46 60 30 S88 20 94 14" fill="none" stroke={RUST} strokeWidth="3" strokeDasharray="1 6" strokeLinecap="round" />
        <circle cx="16" cy="50" r="4" fill={LAGOON} />
        <path d="M94 4 C88 4 86 9 86 11 C86 16 94 24 94 24 C94 24 102 16 102 11 C102 9 100 4 94 4 Z" fill={RUST} />
        <circle cx="94" cy="11" r="2.6" fill={CREAM} />
      </g>
      {/* Paws on the map edges */}
      <ellipse cx="48" cy="150" rx="9" ry="8" fill={WHITE} stroke={FUR} strokeWidth="3" />
      <ellipse cx="152" cy="150" rx="9" ry="8" fill={WHITE} stroke={FUR} strokeWidth="3" />
    </Svg>
  );
}

/** Privacy: a corgi asleep on a cushion, with a little "z z". */
export function CorgiSleeping(props: SceneProps) {
  return (
    <Svg viewBox="0 0 220 140" {...props}>
      <ellipse cx="110" cy="122" rx="96" ry="14" fill={LAGOON} />
      <ellipse cx="110" cy="116" rx="92" ry="12" fill={LAGOON} opacity="0.65" />
      {/* Curled body */}
      <ellipse cx="124" cy="94" rx="70" ry="28" fill={FUR} />
      <ellipse cx="128" cy="104" rx="52" ry="14" fill={WHITE} />
      <circle cx="190" cy="92" r="10" fill={FUR} />
      <rect x="44" y="100" width="40" height="12" rx="6" fill={FUR} />
      <rect x="40" y="100" width="12" height="12" rx="6" fill={WHITE} />
      {/* Head resting on the paws */}
      <g transform="translate(12 42) scale(0.62)">
        <HeadShapes eyes="closed" />
      </g>
      <g fill="currentColor" fontFamily="Fredoka, sans-serif" fontWeight="600">
        <text x="76" y="44" fontSize="18">z</text>
        <text x="92" y="30" fontSize="13" opacity="0.7">z</text>
      </g>
    </Svg>
  );
}

/** Closing call to action: a corgi waving one paw. */
export function CorgiWave(props: SceneProps) {
  const waving = (
    <g>
      <path d="M84 132 L50 98" stroke={FUR} strokeWidth="17" strokeLinecap="round" />
      <circle cx="47" cy="95" r="9.5" fill={WHITE} />
      <path d="M30 84 q-6 9 0 18 M20 78 q-10 15 0 30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
    </g>
  );
  return (
    <Svg viewBox="0 0 200 200" {...props}>
      <Ground />
      <SittingCorgi leftPaw={waving} />
    </Svg>
  );
}

/** One paw print, centred on 0,0, about 20 units wide. */
function Paw({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <ellipse cx="0" cy="4" rx="7" ry="6" />
      <circle cx="-7" cy="-5" r="3" />
      <circle cx="-2.5" cy="-9" r="3" />
      <circle cx="2.5" cy="-9" r="3" />
      <circle cx="7" cy="-5" r="3" />
    </g>
  );
}

/** A trail of paw prints walking up and to the right. Decorative. */
export function PawTrail({ className }: { className?: string }) {
  const steps = [
    [14, 120, 60],
    [40, 104, 70],
    [62, 82, 55],
    [90, 70, 65],
    [112, 46, 50],
    [140, 34, 62],
  ] as const;
  return (
    <svg viewBox="0 0 160 140" aria-hidden className={className} fill="currentColor">
      {steps.map(([x, y, r], i) => (
        <g key={i} opacity={0.35 + i * 0.1}>
          <Paw x={x} y={y} rotate={r} />
        </g>
      ))}
    </svg>
  );
}

/** Two soft clouds. Decorative. */
export function Clouds({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 80" aria-hidden className={className} fill="currentColor">
      <path d="M20 56 a14 14 0 0 1 6 -27 a20 20 0 0 1 37 -6 a15 15 0 0 1 20 16 a12 12 0 0 1 -3 23 Z" />
      <path d="M118 70 a10 10 0 0 1 4 -19 a15 15 0 0 1 28 -4 a11 11 0 0 1 15 12 a9 9 0 0 1 -2 17 Z" opacity="0.7" />
    </svg>
  );
}

/** A dotted route that stretches to fill its box. Decorative. */
export function RouteLine({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 80" aria-hidden className={className} preserveAspectRatio="none">
      <path
        d="M14 60 C80 10 130 80 190 40 S270 20 286 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="1 9"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
