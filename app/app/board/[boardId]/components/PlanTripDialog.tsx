"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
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
import { generateId } from "@/lib/rxdb-database";
import { patchBoard, patchSavedItem } from "@/lib/boards";
import { generateRandomBannerColor } from "@/lib/banner-color";
import type { BoardDocument, SavedItemDocument } from "@/lib/rxdb-schema";
import { routes } from "@/lib/routes";

/** Shortlisted and booked items of a place, or of the whole board. */
export function chosenItems(items: SavedItemDocument[], placeId?: string) {
  return items.filter(
    (i) =>
      (i.status === "shortlisted" || i.status === "booked") &&
      i.kind !== "note" &&
      (placeId === undefined || i.placeId === placeId),
  );
}

/** Earliest start day among the items, as "YYYY-MM-DD". */
export function earliestDay(items: SavedItemDocument[]) {
  return items
    .map((i) => i.startDate?.slice(0, 10))
    .filter((d): d is string => !!d)
    .sort()[0];
}

/**
 * Turn a board, or one of its places, into a trip: named after the board
 * (or "board — place"), starting on the earliest chosen item, with one stop
 * for the place. The board and the chosen items are linked to the trip, and
 * the user lands on its Research tab.
 */
export function PlanTripDialog({
  board,
  items,
  initialPlaceId,
  open,
  onOpenChange,
}: {
  board: BoardDocument;
  items: SavedItemDocument[];
  initialPlaceId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("boards.plan");
  const db = useDatabase();
  const router = useRouter();
  const nameFor = (placeId?: string) => {
    const place = board.places.find((p) => p.id === placeId);
    return place ? `${board.name} — ${place.name}` : board.name;
  };
  const [placeId, setPlaceId] = useState(initialPlaceId ?? "");
  const [name, setName] = useState(() => nameFor(initialPlaceId));
  const [startDate, setStartDate] = useState(
    () => earliestDay(chosenItems(items, initialPlaceId)) ?? "",
  );
  const [saving, setSaving] = useState(false);
  const chosen = chosenItems(items, placeId || undefined);

  const changePlace = (next: string) => {
    setPlaceId(next);
    setName(nameFor(next || undefined));
    setStartDate(earliestDay(chosenItems(items, next || undefined)) ?? "");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const place = board.places.find((p) => p.id === placeId);
    const now = Date.now();
    const tripId = generateId();
    const stopId = generateId();
    let tripCreated = false;
    let stopCreated = false;
    const linked: string[] = [];
    setSaving(true);
    try {
      await db.trips.insert({
        id: tripId,
        name: name.trim() || nameFor(placeId || undefined),
        ...(startDate ? { startDate } : {}),
        ...(board.origin ? { startLocation: board.origin } : {}),
        bannerColor: board.color ?? generateRandomBannerColor(),
        createdAt: now,
        updatedAt: now,
      });
      tripCreated = true;
      if (place) {
        await db.stops.insert({
          id: stopId,
          name: place.name,
          tripId,
          createdAt: now,
          updatedAt: now,
        });
        stopCreated = true;
      }
      await patchBoard(db, board.id, { tripId });
      for (const item of chosen) {
        await patchSavedItem(db, item.id, { tripId });
        linked.push(item.id);
      }
    } catch (error) {
      console.error(error);
      // Undo what was done, so a failure leaves no half-made trip.
      for (const id of linked) {
        const before = items.find((i) => i.id === id)?.tripId;
        await patchSavedItem(db, id, { tripId: before }).catch(() => {});
      }
      await patchBoard(db, board.id, { tripId: board.tripId }).catch(() => {});
      if (stopCreated) {
        await (await db.stops.findOne(stopId).exec())?.remove().catch(() => {});
      }
      if (tripCreated) {
        await (await db.trips.findOne(tripId).exec())?.remove().catch(() => {});
      }
      toast.error(t("error"));
      setSaving(false);
      return;
    }
    posthog.capture("board_planned_as_trip", {
      has_place: Boolean(place),
      item_count: chosen.length,
    });
    onOpenChange(false);
    router.push(`${routes.trip(tripId)}?tab=research`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-cy="plan-trip-dialog">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {board.places.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="plan-trip-place">{t("place")}</Label>
              <NativeSelect
                id="plan-trip-place"
                className="w-full"
                value={placeId}
                onChange={(e) => changePlace(e.target.value)}
                data-cy="plan-trip-place"
              >
                <NativeSelectOption value="">{t("wholeBoard")}</NativeSelectOption>
                {board.places.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="plan-trip-name">{t("name")}</Label>
            <Input
              id="plan-trip-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-cy="plan-trip-name"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="plan-trip-start">{t("startDate")}</Label>
            <Input
              id="plan-trip-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              data-cy="plan-trip-start"
            />
          </div>
          <p className="text-muted-foreground text-sm" data-cy="plan-trip-items">
            {t("items", { count: chosen.length })}
          </p>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving} data-cy="plan-trip-submit">
              {t("submit")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
