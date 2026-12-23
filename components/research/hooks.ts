"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { newPlace, patchBoard } from "@/lib/boards";
import { samePlace } from "@/lib/saved-items/place";
import { BOARD_MAX_PLACES } from "@/lib/rxdb-schema";
import { useSettings } from "@/lib/SettingsProvider";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { convert } from "@/lib/format";
import type { MangoQuery } from "rxdb";
import type { MyDatabase } from "@/lib/rxdb-database";
import type { BoardDocument, SavedItemDocument } from "@/lib/rxdb-schema";

/** Saved items matching a selector, newest first, as plain objects. */
export function useItems(
  db: MyDatabase,
  selector: MangoQuery<SavedItemDocument>["selector"] | null,
) {
  const [items, setItems] = useState<SavedItemDocument[]>([]);
  const key = JSON.stringify(selector);

  useEffect(() => {
    if (selector === null) return;
    const subscription = db.savedItems
      .find({ selector })
      .sort({ createdAt: "desc", id: "asc" })
      .$.subscribe((docs) =>
        setItems(docs.map((doc) => doc.toJSON() as SavedItemDocument)),
      );
    return () => subscription.unsubscribe();
    // The selector is compared by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);

  return items;
}

/** Every saved item, newest first. */
export const useAllItems = (db: MyDatabase) => useItems(db, {});

/** Items with no board, newest first. */
export const useInboxItems = (db: MyDatabase) =>
  useItems(db, { boardId: { $exists: false } });

/** Boards, most recently changed first. */
export function useBoards(db: MyDatabase) {
  const [boards, setBoards] = useState<BoardDocument[]>([]);
  useEffect(() => {
    const subscription = db.boards
      .find()
      .sort({ updatedAt: "desc" })
      .$.subscribe((docs) =>
        setBoards(docs.map((doc) => doc.toJSON() as BoardDocument)),
      );
    return () => subscription.unsubscribe();
  }, [db]);
  return boards;
}

/** One board, undefined while loading and null when it doesn't exist. */
export function useBoard(db: MyDatabase, boardId: string) {
  const [board, setBoard] = useState<BoardDocument | null | undefined>();
  useEffect(() => {
    const subscription = db.boards
      .findOne(boardId)
      .$.subscribe((doc) =>
        setBoard(doc ? (doc.toJSON() as BoardDocument) : null),
      );
    return () => subscription.unsubscribe();
  }, [db, boardId]);
  return board;
}

/** Converts an amount to the user's currency, with that currency's code. */
export function useConverter() {
  const { defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  const toDefault = useCallback(
    (amount: number, currency: string) =>
      convert(amount, currency, defaultCurrency, rates),
    [defaultCurrency, rates],
  );
  return { toDefault, currency: defaultCurrency };
}

/**
 * Add a place to a board from a flight's From or To, unless the board
 * already has it. Undefined without a board or when the board is full, so
 * the fields offer no add button.
 */
export function useCreateBoardPlace(
  db: MyDatabase,
  board: Pick<BoardDocument, "id" | "places"> | undefined,
) {
  const t = useTranslations("boards.search");
  if (!board || board.places.length >= BOARD_MAX_PLACES) return undefined;
  return (name: string) => {
    if (board.places.some((p) => samePlace(p.name, name))) return;
    patchBoard(db, board.id, { places: [...board.places, newPlace(name)] })
      .then(() => toast.success(t("placeAdded", { name: name.trim() })))
      .catch((error) => {
        console.error(error);
        toast.error(t("saveError"));
      });
  };
}
