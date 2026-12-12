"use client";

import { useTranslations } from "next-intl";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ExternalLink, RotateCw, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** A provider page to show in the drawer. */
export type ProviderPreview = {
  url: string;
  /** Shown in the toolbar, e.g. "Booking.com" or "Booking.com · 3–7 May". */
  title: string;
};

/**
 * A drawer from the right that shows a provider's results in an iframe,
 * with a toolbar to reload, open the page in a new tab, or close.
 *
 * Some sites refuse to be framed; the browser then shows an empty or
 * error frame, which we can't detect, so a hint points to the new-tab
 * button.
 */
export function ProviderDrawer({
  preview,
  onClose,
}: {
  preview: ProviderPreview | null;
  onClose: () => void;
}) {
  const t = useTranslations("search.drawer");
  // Bumped to remount the iframe, which reloads it.
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <DialogPrimitive.Root
      open={preview !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 fixed inset-0 z-50 bg-black/50 duration-200" />
        <DialogPrimitive.Popup
          className="data-open:animate-in data-closed:animate-out data-open:slide-in-from-right data-closed:slide-out-to-right bg-background fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l shadow-xl duration-200 outline-none sm:w-[min(90vw,64rem)]"
          data-cy="provider-drawer"
        >
          {preview && (
            <>
              <div
                className="flex items-center gap-2 border-b px-3 py-2"
                role="toolbar"
                aria-label={t("toolbar")}
                data-cy="provider-drawer-toolbar"
              >
                <div className="min-w-0 flex-1">
                  <DialogPrimitive.Title className="truncate text-sm font-semibold">
                    {preview.title}
                  </DialogPrimitive.Title>
                  <p
                    className="text-muted-foreground truncate text-xs"
                    title={preview.url}
                  >
                    {hostOf(preview.url)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("reload")}
                  title={t("reload")}
                  onClick={() => setReloadKey((key) => key + 1)}
                  data-cy="provider-drawer-reload"
                >
                  <RotateCw className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <a
                      href={preview.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      referrerPolicy="no-referrer"
                    />
                  }
                  nativeButton={false}
                  data-cy="provider-drawer-new-tab"
                >
                  <ExternalLink className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{t("openInNewTab")}</span>
                  <span className="sr-only sm:hidden">{t("openInNewTab")}</span>
                </Button>
                <DialogPrimitive.Close
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("close")}
                      title={t("close")}
                      data-cy="provider-drawer-close"
                    />
                  }
                >
                  <X className="size-4" aria-hidden />
                </DialogPrimitive.Close>
              </div>
              <DialogPrimitive.Description className="text-muted-foreground bg-muted/40 border-b px-3 py-1.5 text-xs">
                {t("blockedHint")}
              </DialogPrimitive.Description>
              <iframe
                key={`${preview.url}#${reloadKey}`}
                src={preview.url}
                title={preview.title}
                className="w-full flex-1 border-0 bg-white"
                referrerPolicy="no-referrer"
                data-cy="provider-drawer-frame"
              />
            </>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * Click handler for a provider link: a plain click opens the drawer,
 * while modified clicks (cmd/ctrl/shift/middle) keep the browser's
 * default of opening a new tab or window.
 */
export function openInDrawer(
  event: React.MouseEvent<HTMLAnchorElement>,
  open: () => void,
) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  open();
}
