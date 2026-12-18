import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

/**
 * The public site (home, contact, terms, privacy): its own top bar and the
 * shared site footer, no app shell or database.
 */
export default function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="bg-background flex min-h-screen flex-col overflow-x-clip">
      <MarketingHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter className="mt-0" />
    </div>
  );
}
