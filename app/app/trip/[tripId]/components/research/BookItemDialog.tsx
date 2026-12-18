"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useSettings } from "@/lib/SettingsProvider";
import { generateId } from "@/lib/rxdb-database";
import type {
  SavedItemDocument,
  StopDocumentType,
} from "@/lib/rxdb-schema";
import { totalOf } from "@/lib/saved-items/sort";
import { allCurrencyCodes } from "@/lib/constants/currencies";
import {
  AccommodationForm,
  type AccommodationFormValues,
} from "../accommodation/AccommodationForm";
import {
  TransportForm,
  type TransportFormValues,
} from "../transport/TransportForm";
import { localDay } from "@/components/research/format";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const at = (value: string | undefined, time: string, fallback: string) =>
  !value ? `${fallback}T${time}` : DATE_ONLY.test(value) ? `${value}T${time}` : value;

/** Item kinds that become an itinerary record when booked. */
export function isBookable(item: SavedItemDocument) {
  return item.kind === "stay" || item.kind === "flight" || item.kind === "train";
}

/**
 * Pick a stop (or name a new one when the trip has none), then save the
 * existing accommodation or transport form, filled in from the item. Saving
 * marks the item booked and links it to the new record; cancelling leaves
 * the item as it was.
 */
export function BookItemDialog({
  item,
  tripId,
  stops,
  open,
  onOpenChange,
}: {
  item: SavedItemDocument;
  tripId: string;
  stops: StopDocumentType[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("research");
  const db = useDatabase();
  const { defaultCurrency, timezone } = useSettings();
  const [stopId, setStopId] = useState(stops[0]?.id ?? "");
  const [newStopName, setNewStopName] = useState("");
  const [stopError, setStopError] = useState(false);
  const isStay = item.kind === "stay";

  const price = totalOf(item) ?? 0;
  const currency =
    item.currency && allCurrencyCodes.includes(item.currency)
      ? item.currency
      : defaultCurrency;
  const name = item.name ?? item.platform ?? "";
  const today = localDay();

  /** The chosen stop's id, creating the stop first when the trip has none. */
  const resolveStop = async (): Promise<string | null> => {
    if (stops.length > 0) return stopId || stops[0].id;
    const stopName = newStopName.trim();
    if (!stopName) {
      setStopError(true);
      return null;
    }
    const id = generateId();
    await db.stops.insert({
      id,
      name: stopName,
      tripId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    posthog.capture("stop_added", { trip_id: tripId });
    return id;
  };

  const markBooked = async (
    collection: "accommodations" | "transports",
    id: string,
  ) => {
    const doc = await db.savedItems.findOne(item.id).exec();
    await doc?.incrementalPatch({
      status: "booked",
      bookedRef: { collection, id },
      updatedAt: Date.now(),
    });
    posthog.capture("saved_item_booked", { trip_id: tripId, kind: item.kind });
    toast.success(t("book.booked"));
    onOpenChange(false);
  };

  const saveStay = async (data: AccommodationFormValues) => {
    const stop = await resolveStop();
    if (!stop) return;
    const id = generateId();
    await db.accommodations.insert({
      id,
      stopId: stop,
      ...data,
      currency: data.currency || defaultCurrency,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await markBooked("accommodations", id);
  };

  const saveTransport = async (data: TransportFormValues) => {
    const stop = await resolveStop();
    if (!stop) return;
    const id = generateId();
    await db.transports.insert({
      id,
      stopId: stop,
      ...data,
      currency: data.currency || defaultCurrency,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await markBooked("transports", id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        data-cy="book-item-dialog"
      >
        <DialogHeader>
          <DialogTitle>{t("book.title")}</DialogTitle>
          <DialogDescription>
            {t(isStay ? "book.descriptionStay" : "book.descriptionTransport")}
          </DialogDescription>
        </DialogHeader>
        {stops.length > 0 ? (
          <div className="space-y-1">
            <Label htmlFor="book-item-stop">{t("book.stop")}</Label>
            <NativeSelect
              id="book-item-stop"
              value={stopId}
              onChange={(e) => setStopId(e.target.value)}
              data-cy="book-item-stop"
            >
              {stops.map((stop) => (
                <NativeSelectOption key={stop.id} value={stop.id}>
                  {stop.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="book-item-new-stop">{t("book.newStop")}</Label>
            <Input
              id="book-item-new-stop"
              value={newStopName}
              onChange={(e) => {
                setNewStopName(e.target.value);
                setStopError(false);
              }}
              placeholder={t("book.newStopPlaceholder")}
              aria-invalid={stopError || undefined}
              data-cy="book-item-new-stop"
            />
            {stopError && (
              <p className="text-destructive text-sm">
                {t("book.newStopRequired")}
              </p>
            )}
          </div>
        )}
        {isStay ? (
          <AccommodationForm
            initialValues={{
              name,
              price,
              currency,
              checkIn: at(item.startDate, "14:00", today),
              checkOut: at(item.endDate ?? item.startDate, "11:00", today),
              timezone,
            }}
            onSubmit={saveStay}
            onCancel={() => onOpenChange(false)}
            submitLabel={t("book.saveStay")}
            cancelLabel={t("book.cancel")}
          />
        ) : (
          <TransportForm
            initialValues={{
              name,
              type: item.kind === "train" ? "train" : "flight",
              price,
              currency,
              // A saved flight books its outbound leg.
              departureDateTime: at(
                item.flight?.outbound.depart ?? item.startDate,
                "12:00",
                today,
              ),
              arrivalDateTime: item.flight
                ? item.flight.outbound.arrive &&
                  at(item.flight.outbound.arrive, "12:00", today)
                : item.endDate
                  ? at(item.endDate, "12:00", today)
                  : undefined,
              timezone: item.flight?.outbound.departZone ?? timezone,
            }}
            onSubmit={saveTransport}
            onCancel={() => onOpenChange(false)}
            submitLabel={t("book.saveTransport")}
            cancelLabel={t("book.cancel")}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
