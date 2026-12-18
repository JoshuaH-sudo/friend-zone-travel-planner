import { DatabaseProvider } from "@/lib/DatabaseProvider";
import { SettingsProvider } from "@/lib/SettingsProvider";
import { AppLayout } from "@/components/layout/AppLayout";
import { ImportListener } from "@/components/ImportListener";

/**
 * The app shell: the local database, settings, share-link imports and the
 * app navigation. Only pages under `/app` load it; the marketing page at `/`
 * does not.
 */
export default function AppShellLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <DatabaseProvider>
      <SettingsProvider>
        <ImportListener />
        <AppLayout>{children}</AppLayout>
      </SettingsProvider>
    </DatabaseProvider>
  );
}
