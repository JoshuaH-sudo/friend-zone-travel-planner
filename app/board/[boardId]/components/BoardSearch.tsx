"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { Label } from "@/components/ui/label";
import { PasteBar } from "@/components/research/PasteBar";
import { useDatabase } from "@/lib/DatabaseProvider";
import { savedItemFromText } from "@/lib/boards";
import type { BoardDocument } from "@/lib/rxdb-schema";
import { AccommodationSearchForm } from "@/app/search/components/AccommodationSearchForm";
import {
  SearchDatesProvider,
  useSearchDates,
} from "@/app/search/components/SearchDatesContext";

/** Saves a found link into the place being searched, with the search dates. */
function SaveFound({
  board,
  placeId,
  placeName,
}: {
  board: BoardDocument;
  placeId?: string;
  placeName?: string;
}) {
  const t = useTranslations("boards.search");
  const db = useDatabase();
  const { dates } = useSearchDates();

  const save = async (text: string) => {
    const item = savedItemFromText(text, { board, placeId });
    if (item.url && dates.checkIn && dates.checkOut) {
      item.startDate = dates.checkIn;
      item.endDate = dates.checkOut;
    }
    await db.savedItems.insert(item);
    posthog.capture("saved_item_added", {
      board: true,
      kind: item.kind,
      from_search: true,
    });
    toast.success(
      placeName ? t("savedTo", { place: placeName }) : t("saved"),
    );
  };

  return (
    <div className="bg-secondary/60 space-y-2 rounded-2xl p-4" data-cy="board-search-save">
      <p className="text-sm font-medium">
        {placeName ? t("saveTitle", { place: placeName }) : t("saveTitleNoPlace")}
      </p>
      <PasteBar onSave={save} placeholder={t("savePlaceholder")} />
    </div>
  );
}

/**
 * The accommodation search inside a board: one place at a time, the board's
 * travellers as guests, and dates kept per board.
 */
export function BoardSearch({ board }: { board: BoardDocument }) {
  const t = useTranslations("boards.search");
  const places = board.places;
  const [chosen, setChosen] = useState<string>();
  const placeId = places.some((p) => p.id === chosen)
    ? chosen
    : (board.leadingPlaceId ?? places[0]?.id);
  const place = places.find((p) => p.id === placeId);

  return (
    <SearchDatesProvider storageKey={`fzt-search-dates:${board.id}`}>
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" data-cy="board-search">
        <div className="bg-card shadow-soft space-y-4 rounded-2xl border p-5">
          {places.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="board-search-place">{t("place")}</Label>
              <select
                id="board-search-place"
                value={placeId}
                onChange={(e) => setChosen(e.target.value)}
                className="border-input bg-background h-9 w-full rounded-lg border px-3 text-sm"
                data-cy="board-search-place"
              >
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <AccommodationSearchForm
            key={placeId ?? "none"}
            initialValues={{
              destination: place?.name ?? "",
              ...(board.travellers ? { adults: Math.min(board.travellers, 30) } : {}),
            }}
          />
        </div>
        <div className="space-y-3 lg:sticky lg:top-6">
          <SaveFound board={board} placeId={place?.id} placeName={place?.name} />
          <p className="text-muted-foreground text-sm">{t("hint")}</p>
        </div>
      </div>
    </SearchDatesProvider>
  );
}
