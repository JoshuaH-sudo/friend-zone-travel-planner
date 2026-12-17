import { routes } from "@/lib/routes";

/**
 * Site-wide links and contact details shared by the footer and the public
 * pages. Paths come from `lib/routes.ts`.
 */

/** Placeholder support address. Replace with the real inbox before launch. */
export const SUPPORT_EMAIL = "support@corgitrip.app";

export type FooterLink = {
  href: string;
  /** Key in the `footer.links` messages. */
  labelKey: string;
  cy: string;
};

export type FooterColumn = {
  /** Key in the `footer.columns` messages. */
  id: "product" | "support" | "legal";
  links: FooterLink[];
};

export const legalLinks: FooterLink[] = [
  { href: routes.terms, labelKey: "terms", cy: "footer-link-terms" },
  { href: routes.privacy, labelKey: "privacy", cy: "footer-link-privacy" },
];

export const footerColumns: FooterColumn[] = [
  {
    id: "product",
    links: [
      { href: routes.app, labelKey: "library", cy: "footer-link-library" },
      { href: routes.inbox, labelKey: "inbox", cy: "footer-link-inbox" },
      { href: routes.trips, labelKey: "trips", cy: "footer-link-trips" },
      { href: routes.research, labelKey: "research", cy: "footer-link-research" },
    ],
  },
  {
    id: "support",
    links: [
      { href: routes.support, labelKey: "help", cy: "footer-link-help" },
      { href: routes.contact, labelKey: "contact", cy: "footer-link-contact" },
      { href: routes.settings, labelKey: "settings", cy: "footer-link-settings" },
    ],
  },
  { id: "legal", links: legalLinks },
];

/** A mailto: link to the support address with an optional subject. */
export const supportMailto = (subject?: string) =>
  `mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
