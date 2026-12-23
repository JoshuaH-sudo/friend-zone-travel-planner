"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CurrencySelect } from "@/components/ui/currency-select";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSettings } from "@/lib/SettingsProvider";
import { useDatabase } from "@/lib/DatabaseProvider";
import { flightPlaceId, placeOf, samePlace } from "@/lib/saved-items/place";
import { newPlace, patchBoard } from "@/lib/boards";
import { BOARD_MAX_PLACES } from "@/lib/rxdb-schema";
import { toast } from "sonner";
import {
  flightDates,
  flightDraft,
  flightFromDraft,
  type FlightDraft,
} from "@/lib/saved-items/flight";
import { useBoards } from "./hooks";
import { FlightFields } from "./FlightFields";
import type {
  SavedItemDocument,
  SavedItemKind,
  SavedItemPriceBasis,
} from "@/lib/rxdb-schema";

/** The fields the edit form changes; undefined clears a field. */
export type SavedItemChanges = Pick<
  SavedItemDocument,
  | "kind"
  | "name"
  | "notes"
  | "price"
  | "currency"
  | "priceBasis"
  | "startDate"
  | "endDate"
  | "boardId"
  | "placeId"
  | "placePinned"
  | "flight"
>;

const LINK_KINDS: Exclude<SavedItemKind, "note">[] = [
  "stay",
  "flight",
  "train",
  "activity",
  "link",
];

/** Price bases offered for a kind: per night for stays, else per person. */
export function basesFor(kind: SavedItemKind): SavedItemPriceBasis[] {
  return kind === "stay" ? ["night", "total"] : ["person", "total"];
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Dates in the shape the kind's pickers use. */
function datesFor(kind: SavedItemKind, start: string, end: string) {
  if (kind === "flight" || kind === "train") {
    const withTime = (v: string) => (DATE_ONLY.test(v) ? `${v}T12:00` : v);
    return { start: start && withTime(start), end: end && withTime(end) };
  }
  if (kind === "activity") return { start: start.slice(0, 10), end: "" };
  if (kind === "stay") {
    return { start: start.slice(0, 10), end: end.slice(0, 10) };
  }
  return { start: "", end: "" };
}

type Draft = {
  kind: SavedItemKind;
  name: string;
  notes: string;
  price: string;
  currency: string;
  priceBasis: SavedItemPriceBasis;
  start: string;
  end: string;
  /** "" for the Inbox. */
  boardId: string;
  /** "" for no place. */
  placeId: string;
  /** Flights only: times, zones and stops of each leg. */
  flight: FlightDraft;
};

export function SavedItemForm({
  item,
  open,
  onOpenChange,
  onSave,
}: {
  item: SavedItemDocument;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (changes: SavedItemChanges) => Promise<void>;
}) {
  const t = useTranslations("research");
  const { defaultCurrency, timezone } = useSettings();
  const db = useDatabase();
  const tb = useTranslations("boards.search");
  const boards = useBoards(db);
  const [draft, setDraft] = useState<Draft>(() => {
    const dates = datesFor(item.kind, item.startDate ?? "", item.endDate ?? "");
    return {
      kind: item.kind,
      name: item.name ?? "",
      notes: item.notes ?? "",
      price: item.price?.toString() ?? "",
      currency: item.currency ?? defaultCurrency,
      priceBasis: item.priceBasis ?? basesFor(item.kind)[0],
      start: dates.start,
      end: dates.end,
      boardId: item.boardId ?? "",
      placeId: item.placeId ?? "",
      flight: flightDraft(item.flight, timezone, {
        start: item.startDate,
        end: item.endDate,
      }),
    };
  });
  const board = boards.find((b) => b.id === draft.boardId);

  /** Add a place to the item's board from a flight's From or To. */
  const createPlace = (name: string) => {
    if (!board || board.places.length >= BOARD_MAX_PLACES) return;
    if (board.places.some((p) => samePlace(p.name, name))) return;
    patchBoard(db, board.id, { places: [...board.places, newPlace(name)] })
      .then(() => toast.success(tb("placeAdded", { name: name.trim() })))
      .catch((error) => {
        console.error(error);
        toast.error(tb("saveError"));
      });
  };
  const isNote = draft.kind === "note";

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const changeKind = (kind: SavedItemKind) =>
    setDraft((d) => {
      const dates = datesFor(kind, d.start, d.end);
      return {
        ...d,
        kind,
        priceBasis: basesFor(kind).includes(d.priceBasis)
          ? d.priceBasis
          : basesFor(kind)[0],
        start: dates.start,
        end: dates.end,
        // A flight starts from the dates the other kind had.
        flight:
          kind === "flight" && d.kind !== "flight"
            ? flightDraft(undefined, timezone, { start: d.start, end: d.end })
            : d.flight,
      };
    });

  /** A new board's place is matched from the link and name. */
  const changeBoard = (boardId: string) => {
    const next = boards.find((b) => b.id === boardId);
    setDraft((d) => ({
      ...d,
      boardId,
      placeId: next ? (placeOf(item, next.places) ?? "") : "",
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = (v: string) => v.trim() || undefined;
    const placeId =
      board && board.places.some((p) => p.id === draft.placeId)
        ? draft.placeId
        : undefined;
    // A place changed by hand on the same board is a choice; a new board's
    // matched place isn't.
    const placeChanged =
      (draft.boardId || undefined) === item.boardId &&
      (placeId ?? "") !== (item.placeId ?? "");
    const where: Pick<SavedItemChanges, "boardId" | "placeId" | "placePinned"> = {
      boardId: draft.boardId || undefined,
      placeId,
      placePinned: placeChanged
        ? true
        : (draft.boardId || undefined) === item.boardId
          ? item.placePinned
          : undefined,
    };
    if (isNote) {
      await onSave({ kind: "note", notes: text(draft.notes), ...where });
      onOpenChange(false);
      return;
    }
    const number = draft.price.trim() ? Number(draft.price) : NaN;
    const price =
      Number.isFinite(number) && number >= 0
        ? Math.round(number * 100) / 100
        : undefined;
    if (draft.kind === "flight") {
      const flight = flightFromDraft(draft.flight);
      const dates = flightDates(flight);
      // With no place chosen, a flight goes under the place it flies to.
      if (board && !where.placeId && !where.placePinned) {
        where.placeId = flightPlaceId(flight, board.places);
      }
      await onSave({
        kind: "flight",
        name: text(draft.name),
        notes: text(draft.notes),
        price,
        currency:
          price !== undefined ? draft.currency || defaultCurrency : undefined,
        priceBasis: price !== undefined ? draft.priceBasis : undefined,
        startDate: dates.start,
        endDate: dates.end,
        flight,
        ...where,
      });
      onOpenChange(false);
      return;
    }
    // A stay's check-out has to be after check-in; an arrival after departure.
    const end =
      draft.end && (!draft.start || draft.end > draft.start)
        ? draft.end
        : undefined;
    await onSave({
      kind: draft.kind,
      name: text(draft.name),
      notes: text(draft.notes),
      price,
      currency: price !== undefined ? draft.currency || defaultCurrency : undefined,
      priceBasis: price !== undefined ? draft.priceBasis : undefined,
      startDate: text(draft.start),
      endDate: draft.kind === "activity" ? undefined : end,
      flight: undefined,
      ...where,
    });
    onOpenChange(false);
  };

  const id = (key: string) => `saved-item-${item.id}-${key}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        data-cy="saved-item-form"
      >
        <DialogHeader>
          <DialogTitle>{t("form.editTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {isNote ? (
            <div className="space-y-1">
              <Label htmlFor={id("notes")}>{t("form.noteText")}</Label>
              <Textarea
                id={id("notes")}
                value={draft.notes}
                onChange={(e) => set("notes", e.target.value)}
                rows={4}
                data-cy="saved-item-form-notes"
              />
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <Label htmlFor={id("name")}>{t("form.name")}</Label>
                <Input
                  id={id("name")}
                  value={draft.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder={t("form.namePlaceholder")}
                  data-cy="saved-item-form-name"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("kind")}>{t("form.kind")}</Label>
                <NativeSelect
                  id={id("kind")}
                  value={draft.kind}
                  onChange={(e) => changeKind(e.target.value as SavedItemKind)}
                  data-cy="saved-item-form-kind"
                >
                  {LINK_KINDS.map((kind) => (
                    <NativeSelectOption key={kind} value={kind}>
                      {t(`kinds.${kind}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor={id("price")}>{t("form.price")}</Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id={id("price")}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={draft.price}
                    onChange={(e) => set("price", e.target.value)}
                    placeholder={t("form.pricePlaceholder")}
                    className="w-28"
                    data-cy="saved-item-form-price"
                  />
                  <div className="w-28" data-cy="saved-item-form-currency">
                    <CurrencySelect
                      name={id("currency")}
                      value={draft.currency}
                      onValueChange={(value) => value && set("currency", value)}
                      placeholder={t("form.currency")}
                    />
                  </div>
                  <NativeSelect
                    aria-label={t("form.basis")}
                    value={draft.priceBasis}
                    onChange={(e) =>
                      set("priceBasis", e.target.value as SavedItemPriceBasis)
                    }
                    data-cy="saved-item-form-basis"
                  >
                    {basesFor(draft.kind).map((basis) => (
                      <NativeSelectOption key={basis} value={basis}>
                        {t(
                          basis === "night"
                            ? "form.basisNight"
                            : basis === "person"
                              ? "form.basisPerson"
                              : "form.basisTotal",
                        )}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              {draft.kind === "stay" && (
                <div className="space-y-1">
                  <Label htmlFor={id("dates")}>{t("form.stayDates")}</Label>
                  <DateRangePicker
                    id={id("dates")}
                    from={draft.start}
                    to={draft.end}
                    onChange={({ from, to }) =>
                      setDraft((d) => ({ ...d, start: from, end: to }))
                    }
                    placeholder={t("form.datePlaceholder")}
                    data-cy="saved-item-form-dates"
                  />
                </div>
              )}
              {draft.kind === "flight" && (
                <FlightFields
                  idPrefix={id("flight")}
                  places={board?.places}
                  onCreatePlace={
                    board && board.places.length < BOARD_MAX_PLACES
                      ? createPlace
                      : undefined
                  }
                  value={draft.flight}
                  onChange={(flight) => set("flight", flight)}
                />
              )}
              {draft.kind === "train" && (
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="space-y-1">
                    <Label htmlFor={id("departure")}>
                      {t("form.departure")}
                    </Label>
                    <DateTimePicker
                      id={id("departure")}
                      value={draft.start || undefined}
                      onChange={(value) => set("start", value)}
                      placeholder={t("form.datePlaceholder")}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={id("arrival")}>{t("form.arrival")}</Label>
                    <DateTimePicker
                      id={id("arrival")}
                      value={draft.end || undefined}
                      onChange={(value) => set("end", value)}
                      placeholder={t("form.datePlaceholder")}
                    />
                  </div>
                </div>
              )}
              {draft.kind === "activity" && (
                <div className="space-y-1">
                  <Label htmlFor={id("date")}>{t("form.date")}</Label>
                  <DatePicker
                    id={id("date")}
                    value={draft.start}
                    onChange={(value) => set("start", value)}
                    placeholder={t("form.datePlaceholder")}
                    data-cy="saved-item-form-date"
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor={id("notes")}>{t("form.notes")}</Label>
                <Textarea
                  id={id("notes")}
                  value={draft.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder={t("form.notesPlaceholder")}
                  rows={3}
                  data-cy="saved-item-form-notes"
                />
              </div>
            </>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={id("board")}>{t("form.board")}</Label>
              <NativeSelect
                id={id("board")}
                value={draft.boardId}
                onChange={(e) => changeBoard(e.target.value)}
                className="w-full"
                data-cy="saved-item-form-board"
              >
                <NativeSelectOption value="">{t("form.inbox")}</NativeSelectOption>
                {boards.map((b) => (
                  <NativeSelectOption key={b.id} value={b.id}>
                    {b.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            {board && board.places.length > 0 && (
              <div className="space-y-1">
                <Label htmlFor={id("place")}>{t("form.place")}</Label>
                <NativeSelect
                  id={id("place")}
                  value={draft.placeId}
                  onChange={(e) => set("placeId", e.target.value)}
                  className="w-full"
                  data-cy="saved-item-form-place"
                >
                  <NativeSelectOption value="">{t("form.noPlace")}</NativeSelectOption>
                  {board.places.map((p) => (
                    <NativeSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="submit" data-cy="saved-item-form-save">
              {t("form.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("form.cancel")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
