"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import { placeOf } from "@/lib/saved-items/place";
import {
  flightDraft,
  flightFromDraft,
  type FlightDraft,
} from "@/lib/saved-items/flight";
import {
  LINK_KINDS,
  basesFor,
  basisFor,
  dateChanges,
  datesFor,
  flightChanges,
  priceChanges,
  text,
  type SavedItemChanges,
} from "@/lib/saved-items/changes";
import { useBoards, useCreateBoardPlace } from "./hooks";
import { FlightFields } from "./FlightFields";
import { ItemDateFields } from "./ItemDateFields";
import { PriceFields } from "./PriceFields";
import type {
  SavedItemDocument,
  SavedItemKind,
  SavedItemPriceBasis,
} from "@/lib/rxdb-schema";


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

  const createPlace = useCreateBoardPlace(db, board);
  const isNote = draft.kind === "note";

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const changeKind = (kind: SavedItemKind) =>
    setDraft((d) => {
      const dates = datesFor(kind, d.start, d.end);
      return {
        ...d,
        kind,
        priceBasis: basisFor(kind, d.priceBasis),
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
    const price = priceChanges(
      draft.price,
      draft.currency,
      draft.priceBasis,
      defaultCurrency,
    );
    const dates =
      draft.kind === "flight"
        ? flightChanges(flightFromDraft(draft.flight), where, board?.places)
        : { flight: undefined, ...dateChanges(draft.kind, draft.start, draft.end) };
    await onSave({
      kind: draft.kind,
      name: text(draft.name),
      notes: text(draft.notes),
      ...price,
      ...where,
      ...dates,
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
                <PriceFields
                  id={id("price")}
                  kind={draft.kind}
                  value={{
                    amount: draft.price,
                    currency: draft.currency,
                    basis: draft.priceBasis,
                  }}
                  onChange={(price) =>
                    setDraft((d) => ({
                      ...d,
                      price: price.amount,
                      currency: price.currency,
                      priceBasis: price.basis,
                    }))
                  }
                  dataCy="saved-item-form"
                />
              </div>
              {(draft.kind === "stay" || draft.kind === "activity") && (
                <div className="space-y-1">
                  <Label htmlFor={id("dates")}>
                    {t(draft.kind === "stay" ? "form.stayDates" : "form.date")}
                  </Label>
                  <ItemDateFields
                    id={id("dates")}
                    kind={draft.kind}
                    value={{ start: draft.start, end: draft.end }}
                    onChange={(dates) => setDraft((d) => ({ ...d, ...dates }))}
                    dataCy={
                      draft.kind === "stay"
                        ? "saved-item-form-dates"
                        : "saved-item-form-date"
                    }
                  />
                </div>
              )}
              {draft.kind === "train" && (
                <ItemDateFields
                  id={id("dates")}
                  kind="train"
                  value={{ start: draft.start, end: draft.end }}
                  onChange={(dates) => setDraft((d) => ({ ...d, ...dates }))}
                />
              )}
              {draft.kind === "flight" && (
                <FlightFields
                  idPrefix={id("flight")}
                  places={board?.places}
                  onCreatePlace={createPlace}
                  value={draft.flight}
                  onChange={(flight) => set("flight", flight)}
                />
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
