import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  Bug,
  LifeBuoy,
  Mail,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HeroBackdrop } from "@/components/brand/Corgi";
import { publicPageMetadata } from "@/components/legal/pageMetadata";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/site";
import { routes } from "@/lib/routes";

export function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("contact");
}

const inlineLink =
  "text-primary font-medium underline-offset-2 hover:underline";

// Matches the outline button. `buttonVariants` lives in a client module, so
// this server page cannot call it.
const emailButton =
  "border-border bg-input/30 hover:bg-input/50 text-foreground focus-visible:ring-ring/50 mt-auto inline-flex h-9 w-fit items-center gap-1.5 rounded-4xl border pr-3 pl-2.5 text-sm font-medium transition-all outline-none focus-visible:ring-[3px] [&_svg]:size-4";

function ContactCard({
  icon: Icon,
  title,
  cy,
  children,
  subject,
  emailLabel,
}: {
  icon: LucideIcon;
  title: string;
  cy: string;
  children: ReactNode;
  subject: string;
  emailLabel: string;
}) {
  return (
    <Card className="shadow-soft rounded-2xl border" data-cy={cy}>
      <CardHeader className="flex flex-row items-center gap-3">
        <Icon className="text-primary" aria-hidden />
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-muted-foreground flex flex-1 flex-col gap-4 text-sm">
        <div className="flex flex-col gap-2">{children}</div>
        <a
          href={supportMailto(subject)}
          className={emailButton}
          data-cy={`${cy}-email`}
        >
          <Mail data-icon="inline-start" aria-hidden />
          {emailLabel}
        </a>
      </CardContent>
    </Card>
  );
}

export default async function ContactPage() {
  const t = await getTranslations("contact");
  const bugItems = t.raw("bugs.items") as string[];

  return (
    <div className="container flex flex-col gap-8 py-8 sm:py-12">
      <section className="gradient-hero shadow-elegant relative overflow-hidden rounded-3xl p-8 pb-12 text-white sm:p-10 sm:pb-14">
        <HeroBackdrop />
        <div className="relative flex flex-col gap-4 sm:pr-40">
          <Badge className="w-fit border-white/40 bg-white/10 text-white">
            {t("badge")}
          </Badge>
          <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-sm text-white/90 sm:text-base">
            {t("intro")}
          </p>
          <a
            href={supportMailto()}
            className="w-fit font-medium text-white underline underline-offset-4"
            data-cy="contact-email"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <ContactCard
          icon={LifeBuoy}
          title={t("general.title")}
          cy="contact-general"
          subject={t("general.subject")}
          emailLabel={t("emailLabel")}
        >
          <p>{t("general.body")}</p>
        </ContactCard>
        <ContactCard
          icon={Bug}
          title={t("bugs.title")}
          cy="contact-bugs"
          subject={t("bugs.subject")}
          emailLabel={t("emailLabel")}
        >
          <p>{t("bugs.body")}</p>
          <ul className="list-disc space-y-1 pl-5">
            {bugItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </ContactCard>
        <ContactCard
          icon={ShieldCheck}
          title={t("privacy.title")}
          cy="contact-privacy"
          subject={t("privacy.subject")}
          emailLabel={t("emailLabel")}
        >
          <p>{t("privacy.body")}</p>
          <Link href={routes.privacy} className={inlineLink}>
            {t("privacy.policyLink")}
          </Link>
        </ContactCard>
      </section>

      <section className="border-border bg-muted/40 rounded-2xl border p-6 text-sm">
        <p className="text-muted-foreground" data-cy="contact-faq">
          {t.rich("faq", {
            link: (chunks: ReactNode) => (
              <Link href={routes.support} className={inlineLink}>
                {chunks}
              </Link>
            ),
          })}
        </p>
      </section>
    </div>
  );
}
