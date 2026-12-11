"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { BedDouble, Bookmark } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useDatabase } from "@/lib/DatabaseProvider";
import { patchSavedItem, savedItemFromText } from "@/lib/boards";
import type { BoardDocument, SavedItemDocument } from "@/lib/rxdb-schema";
import { AccommodationSearchForm } from "@/app/research/components/AccommodationSearchForm";
import {
  SavedStaysList,
  type SavedStaysSource,
} from "@/app/research/components/SavedStaysPanel";
import { SearchDatesProvider } from "@/app/research/components/SearchDatesContext";
import {
  parseStayUrl,
  type SavedStay,
} from "@/app/research/components/useSavedStays";

/** A board item with a link, as the saved stays list shows it. */
function stayOf(item: SavedItemDocument & { url: string }): SavedStay {
  return {
    id: item.id,
    url: item.url,
    platform: item.platform ?? new URL(item.url).hostname,
    name: item.name,
    price: item.price,
    currency: item.currency,
    // The list knows per-night and total prices; per-person reads as a total.
    priceBasis:
      item.price === undefined
        ? undefined
        : item.priceBasis === "night"
          ? "night"
          : "total",
    checkIn: item.startDate,
    checkOut: item.endDate,
    notes: item.notes,
  };
}

/** The links saved to one place of a board, newest first, as a source. */
function useBoardStays(
  board: BoardDocument,
  items: SavedItemDocument[],
  placeId: string | undefined,
  placeName: string | undefined,
): SavedStaysSource {
  const t = useTranslations("boards.search");
  const db = useDatabase();

  const stays = useMemo(() => {
    const known = new Set(board.places.map((p) => p.id));
    return items
      .filter((item): item is SavedItemDocument & { url: string } =>
        Boolean(item.url) &&
        (placeId
          ? item.placeId === placeId
          : !item.placeId || !known.has(item.placeId)),
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(stayOf);
  }, [items, board.places, placeId]);

  return {
    stays,
    add: (input, dates = {}) => {
      const url = parseStayUrl(input);
      if (!url) return "invalid";
      if (stays.some((stay) => stay.url === url)) return "duplicate";
      const item = savedItemFromText(url, { board, placeId });
      if (dates.checkIn && dates.checkOut) {
        item.startDate = dates.checkIn;
        item.endDate = dates.checkOut;
      }
      db.savedItems
        .insert(item)
        .then(() => {
          posthog.capture("saved_item_added", {
            board: true,
            kind: item.kind,
            from_search: true,
          });
          toast.success(
            placeName ? t("savedTo", { place: placeName }) : t("saved"),
          );
        })
        .catch((error) => {
          console.error(error);
          toast.error(t("saveError"));
        });
      return "added";
    },
    edit: (id, details) => {
      void patchSavedItem(db, id, {
        name: details.name,
        price: details.price,
        currency: details.currency,
        priceBasis: details.priceBasis,
        startDate: details.checkIn,
        endDate: details.checkOut,
        notes: details.notes,
      });
    },
    remove: (id) => {
      void db.savedItems
        .findOne(id)
        .exec()
        .then((doc) => doc?.remove());
    },
  };
}

/**
 * The /research page inside a board: the same saved links and search, one
 * place at a time, with the board's travellers as guests and dates kept per
 * board. Saved links are the place's items.
 */
export function BoardSearch({
  board,
  items,
}: {
  board: BoardDocument;
  /** All of the board's items; the chosen place's links are listed. */
  items: SavedItemDocument[];
}) {
  const t = useTranslations("boards.search");
  const ts = useTranslations("search");
  const places = board.places;
  const [chosen, setChosen] = useState<string>();
  const placeId = places.some((p) => p.id === chosen)
    ? chosen
    : (board.leadingPlaceId ?? places[0]?.id);
  const place = places.find((p) => p.id === placeId);
  const source = useBoardStays(board, items, place?.id, place?.name);

  return (
    <SearchDatesProvider storageKey={`fzt-search-dates:${board.id}`}>
      <div
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        data-cy="board-search"
      >
        <Card
          className="shadow-soft rounded-2xl border"
          data-cy="board-search-saved"
        >
          <CardHeader className="flex flex-row items-center gap-3">
            <Bookmark className="text-primary" aria-hidden />
            <CardTitle>
              <h2 className="text-xl font-semibold">
                {place
                  ? t("savedTitlePlace", { place: place.name })
                  : ts("savedStays.title")}
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SavedStaysList source={source} />
          </CardContent>
        </Card>

        <Card
          className="shadow-soft rounded-2xl border"
          data-cy="accommodation-search-section"
        >
          <CardHeader className="flex flex-row items-center gap-3">
            <BedDouble className="text-primary" aria-hidden />
            <CardTitle>
              <h2 className="text-xl font-semibold">
                {ts("accommodationTitle")}
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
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
                ...(board.travellers
                  ? { adults: Math.min(board.travellers, 30) }
                  : {}),
              }}
            />
          </CardContent>
        </Card>
      </div>
    </SearchDatesProvider>
  );
}
