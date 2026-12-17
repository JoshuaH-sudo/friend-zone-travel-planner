import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  SUPPORT_EMAIL,
  footerColumns,
  legalLinks,
  supportMailto,
} from "./site";

const appDir = join(import.meta.dir, "..", "app");
/** App pages live in `app/app/…`; public pages in the `(marketing)` group. */
const pageExists = (href: string) =>
  [appDir, join(appDir, "(marketing)")].some((dir) =>
    existsSync(join(dir, href, "page.tsx")),
  );

describe("footerColumns", () => {
  const links = footerColumns.flatMap((column) => column.links);

  it("has the product, support and legal columns in order", () => {
    expect(footerColumns.map((column) => column.id)).toEqual([
      "product",
      "support",
      "legal",
    ]);
  });

  it("uses each data-cy hook once", () => {
    const hooks = links.map((link) => link.cy);
    expect(new Set(hooks).size).toBe(hooks.length);
  });

  it("points every link at a page that exists", () => {
    for (const link of links) {
      expect({ href: link.href, exists: pageExists(link.href) }).toEqual({
        href: link.href,
        exists: true,
      });
    }
  });

  it("links the terms, privacy and contact pages", () => {
    const hrefs = links.map((link) => link.href);
    expect(hrefs).toContain("/terms");
    expect(hrefs).toContain("/privacy");
    expect(hrefs).toContain("/contact");
    expect(legalLinks.map((link) => link.href)).toEqual(["/terms", "/privacy"]);
  });
});

describe("supportMailto", () => {
  it("links to the support address", () => {
    expect(supportMailto()).toBe(`mailto:${SUPPORT_EMAIL}`);
  });

  it("encodes the subject", () => {
    expect(supportMailto("Bug report: app")).toBe(
      `mailto:${SUPPORT_EMAIL}?subject=Bug%20report%3A%20app`,
    );
  });
});
