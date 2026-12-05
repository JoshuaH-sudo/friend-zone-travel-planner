"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import posthog from "posthog-js";
import { Lightbulb } from "lucide-react";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useSettings } from "@/lib/SettingsProvider";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { convert } from "@/lib/format";
import { generateId } from "@/lib/rxdb-database";
import type {
  AccommodationDocumentType,
  SavedItemDocument,
  SavedItemDocumentType,
  SavedItemKind,
  SavedItemStatus,
  StopDocumentType,
  TransportDocumentType,
} from "@/lib/rxdb-schema";
import { parseStayUrl } from "@/lib/saved-stays/extract-url";
import { platformOf } from "@/lib/saved-stays/platform";
import { kindOf } from "@/lib/saved-items/kind";
import { estimateOf, sectionsOf } from "@/lib/saved-items/sort";
import { cn } from "@/lib/utils";
import { PasteBar } from "./PasteBar";
import { SavedItemRow } from "./SavedItemRow";
import { SavedItemForm, type SavedItemChanges } from "./SavedItemForm";
import { BookItemDialog, isBookable } from "./BookItemDialog";
import { money } from "./format";

type Filter = "all" | SavedItemKind;

export function ResearchTab({
  tripId,
  items: docs,
  stops,
  accommodationsByStop,
  transportsByStop,
}: {
  tripId: string;
  items: SavedItemDocumentType[];
  stops: StopDocumentType[];
  accommodationsByStop: Record<string, AccommodationDocumentType[]>;
  transportsByStop: Record<string, TransportDocumentType[]>;
}) {
  const t = useTranslations("research");
  const locale = useLocale();
  const db = useDatabase();
  const { defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [booking, setBooking] = useState<string | null>(null);

  const items = useMemo(
    () => docs.map((doc) => doc.toJSON() as SavedItemDocument),
    [docs],
  );
  const toDefault = (amount: number, currency: string) =>
    convert(amount, currency, defaultCurrency, rates);
  const sections = sectionsOf(items, toDefault);
  const estimate = estimateOf(items, toDefault);
  const activeFilter =
    filter !== "all" && sections.some((s) => s.kind === filter)
      ? filter
      : "all";

  const recordIds = useMemo(
    () =>
      [
        ...Object.values(accommodationsByStop).flat(),
        ...Object.values(transportsByStop).flat(),
      ]
        .map((r) => r.id)
        .sort()
        .join(","),
    [accommodationsByStop, transportsByStop],
  );
  const bookedRefs = items
    .filter((i) => i.status === "booked" && i.bookedRef)
    .map((i) => `${i.id}:${i.bookedRef!.id}`)
    .join(",");

  // A booked item whose accommodation or transport was deleted goes back to
  // the shortlist. Checked against the database, so records that are still
  // loading are not mistaken for deleted ones.
  useEffect(() => {
    if (!bookedRefs) return;
    let cancelled = false;
    (async () => {
      for (const doc of docs) {
        const ref = doc.bookedRef;
        if (doc.status !== "booked" || !ref) continue;
        const record = await db[ref.collection].findOne(ref.id).exec();
        if (record || cancelled) continue;
        await doc.incrementalModify((data) => {
          if (data.status === "booked" && data.bookedRef?.id === ref.id) {
            data.status = "shortlisted";
            delete data.bookedRef;
            data.updatedAt = Date.now();
          }
          return data;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // docs is read for the current documents; the ids say when to check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, bookedRefs, recordIds]);

  const docOf = (id: string) => docs.find((d) => d.id === id);

  const save = async (text: string) => {
    const url = parseStayUrl(text);
    const now = Date.now();
    const base = { id: generateId(), tripId, createdAt: now, updatedAt: now };
    if (url) {
      const kind = kindOf(url);
      await db.savedItems.insert({
        ...base,
        kind,
        status: "idea",
        url,
        platform: platformOf(url),
      });
      posthog.capture("saved_item_added", { trip_id: tripId, kind });
    } else {
      await db.savedItems.insert({
        ...base,
        kind: "note",
        status: "idea",
        notes: text.trim().slice(0, 2000),
      });
      posthog.capture("saved_item_added", { trip_id: tripId, kind: "note" });
    }
  };

  const edit = async (id: string, changes: SavedItemChanges) => {
    await docOf(id)?.incrementalModify((data) => {
      const next = { ...data, ...changes, updatedAt: Date.now() };
      for (const key of Object.keys(changes) as (keyof SavedItemChanges)[]) {
        if (changes[key] === undefined) delete next[key];
      }
      return next;
    });
  };

  const changeStatus = async (item: SavedItemDocument, status: SavedItemStatus) => {
    if (status === item.status) return;
    if (status === "booked" && isBookable(item)) {
      setBooking(item.id);
      return;
    }
    // Leaving Booked keeps the itinerary record; the item just stops
    // pointing at it.
    await docOf(item.id)?.incrementalModify((data) => {
      data.status = status;
      delete data.bookedRef;
      data.updatedAt = Date.now();
      return data;
    });
  };

  const remove = async (id: string) => {
    await docOf(id)?.remove();
  };

  const editingItem = items.find((i) => i.id === editing);
  const bookingItem = items.find((i) => i.id === booking);

  return (
    <div className="flex flex-col gap-6" data-cy="research-tab">
      <PasteBar onSave={save} />

      {items.length === 0 ? (
        <div
          className="bg-card flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center"
          data-cy="research-empty"
        >
          <Lightbulb className="text-muted-foreground h-6 w-6" aria-hidden />
          <p className="font-medium">{t("emptyTitle")}</p>
          <p className="text-muted-foreground max-w-md text-sm">{t("empty")}</p>
        </div>
      ) : (
        <>
          <section
            aria-labelledby="research-estimate-title"
            className="bg-card rounded-xl border p-4"
            data-cy="research-estimate"
          >
            <h3
              id="research-estimate-title"
              className="text-muted-foreground text-xs font-semibold tracking-wide uppercase"
            >
              {t("estimateTitle")}
            </h3>
            {estimate.ids.length > 0 && (
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
                <p
                  className="font-serif text-2xl font-semibold"
                  data-cy="research-estimate-total"
                >
                  ~{" "}
                  {t("estimateGroup", {
                    amount: money(estimate.total, defaultCurrency, locale, false),
                  })}
                </p>
                <p
                  className="text-muted-foreground text-sm"
                  data-cy="research-estimate-per-person"
                >
                  {t("estimatePerPerson", {
                    amount: money(
                      estimate.perPerson,
                      defaultCurrency,
                      locale,
                      false,
                    ),
                  })}
                </p>
              </div>
            )}
            <p
              className="text-muted-foreground mt-1 text-sm"
              data-cy="research-estimate-count"
            >
              {t("estimateItems", { count: estimate.ids.length })}
            </p>
            <p className="text-muted-foreground text-xs">{t("estimateNote")}</p>
          </section>

          <div
            role="group"
            aria-label={t("filterLabel")}
            className="flex flex-wrap gap-2"
            data-cy="research-filters"
          >
            {(["all", ...sections.map((s) => s.kind)] as Filter[]).map(
              (kind) => {
                const count =
                  kind === "all"
                    ? items.length
                    : sections.find((s) => s.kind === kind)!.items.length;
                const pressed = activeFilter === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => setFilter(kind)}
                    className={cn(
                      "focus-visible:ring-ring/50 rounded-full border px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]",
                      pressed
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card text-muted-foreground hover:text-foreground",
                    )}
                    data-cy={`research-filter-${kind}`}
                  >
                    {kind === "all" ? t("filterAll") : t(`sections.${kind}`)}{" "}
                    <span className="opacity-70">{count}</span>
                  </button>
                );
              },
            )}
          </div>

          {sections
            .filter((s) => activeFilter === "all" || s.kind === activeFilter)
            .map((section) => (
              <section
                key={section.kind}
                aria-labelledby={`research-section-${section.kind}`}
                data-cy="research-section"
                data-kind={section.kind}
              >
                <h3
                  id={`research-section-${section.kind}`}
                  className="text-muted-foreground mb-2 flex items-baseline justify-between text-xs font-semibold tracking-wide uppercase"
                >
                  <span>{t(`sections.${section.kind}`)}</span>
                  <span className="font-normal">{section.items.length}</span>
                </h3>
                <ul className="bg-card divide-y rounded-xl border">
                  {section.items.map(({ item, cheapest }) => (
                    <SavedItemRow
                      key={item.id}
                      item={item}
                      cheapest={cheapest}
                      onStatusChange={(status) => changeStatus(item, status)}
                      onEdit={() => setEditing(item.id)}
                      onDelete={() => remove(item.id)}
                    />
                  ))}
                </ul>
              </section>
            ))}
        </>
      )}

      {editingItem && (
        <SavedItemForm
          key={editingItem.id}
          item={editingItem}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          onSave={(changes) => edit(editingItem.id, changes)}
        />
      )}
      {bookingItem && (
        <BookItemDialog
          key={bookingItem.id}
          item={bookingItem}
          tripId={tripId}
          stops={stops}
          open
          onOpenChange={(open) => !open && setBooking(null)}
        />
      )}
    </div>
  );
}
