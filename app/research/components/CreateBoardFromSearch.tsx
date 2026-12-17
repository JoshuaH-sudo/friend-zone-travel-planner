"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BoardForm } from "@/components/boards/BoardForm";
import { useDatabase } from "@/lib/DatabaseProvider";
import { generateId } from "@/lib/rxdb-database";
import type { BoardDocument, SavedItemDocument } from "@/lib/rxdb-schema";
import { loadSavedStays, type SavedStay } from "./useSavedStays";
import { flightDates } from "@/lib/saved-items/flight";

/** A saved stay from /research as a board item in the board's first place. */
function itemFromStay(stay: SavedStay, board: BoardDocument): SavedItemDocument {
  const now = Date.now();
  const optional = {
    name: stay.name,
    notes: stay.notes,
    price: stay.price,
    currency: stay.price !== undefined ? stay.currency : undefined,
    priceBasis: stay.price !== undefined ? stay.priceBasis : undefined,
    startDate: flightDates(stay.flight).start ?? stay.checkIn,
    endDate: flightDates(stay.flight).end ?? stay.checkOut,
    flight: stay.flight,
    placeId: board.places[0]?.id,
  };
  return {
    id: generateId(),
    kind: stay.kind,
    status: "idea",
    url: stay.url,
    platform: stay.platform,
    boardId: board.id,
    ...Object.fromEntries(
      Object.entries(optional).filter(([, v]) => v !== undefined),
    ),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Start a board from what is being searched: the destination as its name
 * and first place, the guests as travellers, and, if wanted, a copy of the saved stays.
 */
export function CreateBoardFromSearch({
  destination,
  travellers,
}: {
  destination: string;
  travellers?: number;
}) {
  const t = useTranslations("search.toBoard");
  const db = useDatabase();
  const [open, setOpen] = useState(false);
  const [stays, setStays] = useState<SavedStay[]>([]);
  const [copyStays, setCopyStays] = useState(true);

  const start = () => {
    const saved = loadSavedStays();
    setStays(saved);
    setCopyStays(saved.length > 0);
    setOpen(true);
  };

  const copy = async (board: BoardDocument) => {
    if (!copyStays || stays.length === 0) return;
    await db.savedItems.bulkInsert(stays.map((stay) => itemFromStay(stay, board)));
  };

  const place = destination.trim();

  return (
    <div
      className="bg-secondary/60 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
      data-cy="search-to-board"
    >
      <p className="text-muted-foreground flex-1 text-sm">{t("hint")}</p>
      <Button variant="outline" onClick={start} data-cy="search-create-board">
        <LayoutGrid data-icon="inline-start" />
        {t("button")}
      </Button>
      {open && (
        <BoardForm
          open
          onOpenChange={setOpen}
          initial={{
            name: place,
            places: place ? [place] : [],
            travellers,
          }}
          onCreated={copy}
        >
          {stays.length > 0 && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={copyStays}
                onChange={(e) => setCopyStays(e.target.checked)}
                className="accent-primary mt-0.5 size-4"
                data-cy="search-copy-stays"
              />
              <span>
                {t("copyStays", { count: stays.length })}
                <span className="text-muted-foreground block text-xs">
                  {t("copyStaysHint")}
                </span>
              </span>
            </label>
          )}
        </BoardForm>
      )}
    </div>
  );
}
