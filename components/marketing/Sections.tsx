import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  ChevronDown,
  Gift,
  Inbox,
  LayoutGrid,
  Map,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { CorgiHead } from "@/components/brand/Corgi";
import {
  Clouds,
  CorgiBinoculars,
  CorgiMap,
  CorgiSleeping,
  CorgiSuitcase,
  CorgiWave,
  PawTrail,
  RouteLine,
} from "@/components/brand/CorgiScenes";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { ctaClass } from "./cta";

function SectionHeading({
  eyebrow,
  title,
  lead,
  id,
  align = "center",
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  id: string;
  /** "start" centres on phones and aligns left from `lg` up. */
  align?: "center" | "start";
}) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-2xl flex-col items-center gap-3 text-center",
        align === "start" && "lg:mx-0 lg:items-start lg:text-left",
      )}
    >
      <p className="text-accent-strong text-sm font-semibold tracking-wide uppercase">
        {eyebrow}
      </p>
      <h2 id={id} className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {lead && <p className="text-muted-foreground text-base sm:text-lg">{lead}</p>}
    </div>
  );
}

export async function Hero() {
  const t = await getTranslations("marketing.hero");
  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden"
      data-cy="marketing-hero"
    >
      <Clouds className="text-lagoon/15 absolute top-10 -left-10 w-56 sm:w-72" />
      <Clouds className="text-accent/10 absolute top-24 -right-16 hidden w-64 lg:block" />
      <div className="container grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:py-24">
        <div className="relative flex flex-col items-start gap-6">
          <p className="bg-primary-muted text-accent-strong rounded-full px-3 py-1 text-sm font-medium">
            {t("eyebrow")}
          </p>
          <h1
            id="hero-title"
            className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl"
          >
            {t("title")}
          </h1>
          <p className="text-muted-foreground max-w-xl text-lg">{t("lead")}</p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href={routes.app} className={ctaClass.primary} data-cy="cta-hero">
              {t("cta")}
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <a href="#how-it-works" className={ctaClass.secondary}>
              {t("secondary")}
            </a>
          </div>
          <p className="text-muted-foreground text-sm">{t("note")}</p>
        </div>
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="gradient-warm absolute inset-x-6 top-8 bottom-4 rounded-[3rem] opacity-25 blur-2xl" aria-hidden />
          <RouteLine className="text-foreground/30 absolute top-2 left-0 h-16 w-full" />
          <CorgiSuitcase
            title={t("art")}
            className="text-foreground animate-float relative w-full"
          />
          <PawTrail className="text-accent/40 absolute -bottom-6 -left-4 w-24 sm:w-28" />
        </div>
      </div>
    </section>
  );
}

export async function PromiseStrip() {
  const t = await getTranslations("marketing.promises");
  const promises: { key: string; Icon: LucideIcon }[] = [
    { key: "free", Icon: Gift },
    { key: "account", Icon: UserX },
    { key: "private", Icon: ShieldCheck },
  ];
  return (
    <section aria-label={t("label")} className="border-y bg-sidebar" data-cy="marketing-promises">
      <ul className="container grid gap-6 py-8 sm:grid-cols-3">
        {promises.map(({ key, Icon }) => (
          <li key={key} className="flex items-start gap-3">
            <span className="bg-primary-muted text-accent-strong flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-heading font-semibold">{t(`${key}.title`)}</p>
              <p className="text-muted-foreground text-sm">{t(`${key}.body`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function Features() {
  const t = await getTranslations("marketing.features");
  const items: { key: string; Icon: LucideIcon }[] = [
    { key: "boards", Icon: LayoutGrid },
    { key: "compare", Icon: Scale },
    { key: "inbox", Icon: Inbox },
    { key: "search", Icon: Search },
    { key: "plan", Icon: Map },
    { key: "share", Icon: Share2 },
  ];
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="container scroll-mt-20 py-16 sm:py-24"
      data-cy="marketing-features"
    >
      <SectionHeading
        id="features-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
      />
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ key, Icon }) => (
          <li
            key={key}
            className="bg-card shadow-soft flex flex-col gap-3 rounded-3xl border p-6"
          >
            <span className="bg-lagoon/10 text-lagoon flex size-11 items-center justify-center rounded-2xl">
              <Icon className="size-5" aria-hidden />
            </span>
            <h3 className="text-lg font-semibold">{t(`items.${key}.title`)}</h3>
            <p className="text-muted-foreground text-sm">{t(`items.${key}.body`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function HowItWorks() {
  const t = await getTranslations("marketing.how");
  const steps = [
    { key: "save", Art: CorgiSuitcase },
    { key: "compare", Art: CorgiBinoculars },
    { key: "go", Art: CorgiMap },
  ] as const;
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="bg-sidebar scroll-mt-16 border-y py-16 sm:py-24"
      data-cy="marketing-how"
    >
      <div className="container">
        <SectionHeading id="how-title" eyebrow={t("eyebrow")} title={t("title")} />
        <ol className="mt-12 grid gap-10 md:grid-cols-3">
          {steps.map(({ key, Art }, i) => (
            <li key={key} className="flex flex-col items-center gap-3 text-center">
              <Art className="text-foreground h-36 w-auto" />
              <span className="bg-primary text-primary-foreground font-heading flex size-8 items-center justify-center rounded-full text-sm font-semibold">
                {i + 1}
              </span>
              <h3 className="text-xl font-semibold">{t(`steps.${key}.title`)}</h3>
              <p className="text-muted-foreground max-w-xs text-sm">
                {t(`steps.${key}.body`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type PreviewItem = { kind: "flight" | "stay" | "activity"; name: string; price: string };
type PreviewPlace = {
  name: string;
  estimate: string;
  leading?: boolean;
  cheapest?: boolean;
  items: PreviewItem[];
};

/** Example data for the illustrated board. Not real prices. */
const PREVIEW: PreviewPlace[] = [
  {
    name: "Lisbon",
    estimate: "€412",
    leading: true,
    items: [
      { kind: "flight", name: "BER → LIS", price: "€138" },
      { kind: "stay", name: "Alfama flat", price: "€96/night" },
      { kind: "activity", name: "Tram 28 tour", price: "€18" },
    ],
  },
  {
    name: "Porto",
    estimate: "€356",
    cheapest: true,
    items: [
      { kind: "flight", name: "BER → OPO", price: "€122" },
      { kind: "stay", name: "Ribeira loft", price: "€78/night" },
    ],
  },
  {
    name: "Seville",
    estimate: "€448",
    items: [
      { kind: "flight", name: "BER → SVQ", price: "€164" },
      { kind: "stay", name: "Patio house", price: "€92/night" },
    ],
  },
];

export async function ProductPreview() {
  const t = await getTranslations("marketing.preview");
  const kindStyle = {
    flight: "bg-lagoon/15 text-lagoon",
    stay: "bg-accent/15 text-accent-strong",
    activity: "bg-ear/40 text-foreground",
  } as const;
  return (
    <section
      aria-labelledby="preview-title"
      className="container py-16 sm:py-24"
      data-cy="marketing-preview"
    >
      <SectionHeading
        id="preview-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
      />
      <figure className="relative mx-auto mt-12 max-w-5xl">
        <PawTrail className="text-accent/30 absolute -top-14 -right-2 hidden w-28 rotate-12 sm:block" />
        <div
          aria-hidden
          className="bg-card shadow-elegant overflow-hidden rounded-3xl border"
        >
          <div className="gradient-hero flex items-center justify-between gap-4 px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <CorgiHead className="size-9" />
              <div>
                <p className="font-heading text-lg font-semibold">{t("board")}</p>
                <p className="text-xs text-white/80">{t("meta")}</p>
              </div>
            </div>
            <div className="hidden gap-1.5 sm:flex">
              <span className="size-2.5 rounded-full bg-white/40" />
              <span className="size-2.5 rounded-full bg-white/40" />
              <span className="size-2.5 rounded-full bg-white/40" />
            </div>
          </div>
          <div className="grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
            {PREVIEW.map((place) => (
              <div
                key={place.name}
                className={cn(
                  "bg-background flex flex-col gap-3 rounded-2xl border p-4",
                  place.leading && "ring-accent/60 ring-2",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading text-lg font-semibold">{place.name}</p>
                  {place.leading && (
                    <span className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                      {t("leading")}
                    </span>
                  )}
                  {place.cheapest && (
                    <span className="bg-lagoon text-lagoon-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                      {t("cheapest")}
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground text-sm">
                  {t("perPerson", { amount: place.estimate })}
                </p>
                <ul className="flex flex-col gap-2">
                  {place.items.map((item) => (
                    <li
                      key={item.name}
                      className="bg-card flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", kindStyle[item.kind])}>
                          {t(item.kind)}
                        </span>
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-medium tabular-nums">{item.price}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <figcaption className="text-muted-foreground mt-3 text-center text-xs">
          {t("caption")}
        </figcaption>
      </figure>
    </section>
  );
}

export async function Faq() {
  const t = await getTranslations("marketing.faq");
  const keys = ["free", "account", "data", "share", "book", "devices"];
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="container scroll-mt-20 py-16 sm:py-24"
      data-cy="marketing-faq"
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div className="flex flex-col items-center gap-6 lg:items-start">
          <SectionHeading
            id="faq-title"
            eyebrow={t("eyebrow")}
            title={t("title")}
            align="start"
          />
          <CorgiSleeping className="text-foreground w-56" />
        </div>
        <div className="flex flex-col gap-3">
          {keys.map((key) => (
            <details
              key={key}
              className="group bg-card rounded-2xl border px-5 py-4 open:shadow-soft"
              data-cy={`faq-${key}`}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                {t(`items.${key}.q`)}
                <ChevronDown
                  className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="text-muted-foreground mt-3 text-sm">{t(`items.${key}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function FinalCta() {
  const t = await getTranslations("marketing.final");
  return (
    <section aria-labelledby="final-title" className="container pb-16 sm:pb-24" data-cy="marketing-final">
      <div className="gradient-hero shadow-elegant relative overflow-hidden rounded-[2rem] px-6 py-12 text-white sm:px-12 sm:py-16">
        <RouteLine className="absolute inset-x-0 bottom-4 h-16 w-full text-white/30" />
        <PawTrail className="absolute top-4 right-6 w-20 text-white/20" />
        <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col items-start gap-5">
            <h2 id="final-title" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {t("title")}
            </h2>
            <p className="max-w-lg text-white/85 sm:text-lg">{t("lead")}</p>
            <Link href={routes.app} className={ctaClass.primary} data-cy="cta-final">
              {t("cta")}
              <ArrowRight className="size-5" aria-hidden />
            </Link>
          </div>
          <CorgiWave title={t("art")} className="animate-float mx-auto w-48 text-white sm:w-56" />
        </div>
      </div>
    </section>
  );
}
