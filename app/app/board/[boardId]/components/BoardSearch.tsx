"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { Bookmark } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDatabase } from "@/lib/DatabaseProvider";
import {
  newPlace,
  patchBoard,
  patchSavedItem,
  savedItemFromText,
} from "@/lib/boards";
import {
  BOARD_MAX_PLACES,
  type BoardDocument,
  type SavedItemDocument,
} from "@/lib/rxdb-schema";
import { TravelSearchForm } from "@/app/app/research/components/TravelSearchForm";
import {
  SavedStaysList,
  type SavedStaysSource,
} from "@/app/app/research/components/SavedStaysPanel";
import { SearchDatesProvider } from "@/app/app/research/components/SearchDatesContext";
import {
  cleanStayDetails,
  parseStayUrl,
  type SavedStay,
} from "@/app/app/research/components/useSavedStays";
import { flightDates, flightFromSearch } from "@/lib/saved-items/flight";
import {
  boardPlaceNamed,
  flightPlaceId,
  placeIdsOf,
} from "@/lib/saved-items/place";

/** A board item with a link, as the saved stays list shows it. */
function stayOf(item: SavedItemDocument & { url: string }): SavedStay {
  return {
    id: item.id,
    url: item.url,
    // Items with a link are never notes.
    kind: item.kind === "note" ? "link" : item.kind,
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
    // A flight's dates carry times; the list groups by day.
    checkIn: item.flight ? item.startDate?.slice(0, 10) : item.startDate,
    checkOut: item.flight ? item.endDate?.slice(0, 10) : item.endDate,
    notes: item.notes,
    flight: item.flight,
  };
}

/** The board's links, newest first, saved to `placeId` when added. */
function useBoardStays(
  board: BoardDocument,
  items: SavedItemDocument[],
  placeId: string | undefined,
  placeName: string | undefined,
): SavedStaysSource {
  const t = useTranslations("boards.search");
  const tb = useTranslations("boards");
  const db = useDatabase();

  // A flight is under its own place and the places at both its ends.
  const { stays, placesOf } = useMemo(() => {
    const placesOf = new Map<string, string[]>();
    const stays = items
      .filter((item): item is SavedItemDocument & { url: string } =>
        Boolean(item.url),
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((item) => {
        const ids = placeIdsOf(item, board.places);
        placesOf.set(item.id, ids.length > 0 ? ids : [""]);
        return stayOf(item);
      });
    return { stays, placesOf };
  }, [items, board.places]);

  return {
    stays,
    destinations: [
      ...board.places.map((p) => ({ key: p.id, name: p.name })),
      { key: "", name: tb("noPlace") },
    ],
    destinationOf: (stay) => placesOf.get(stay.id) ?? [""],
    // Boards group by destination unless changed; kept apart from /research.
    places: board.places,
    grouping: {
      storageKey: "fzt-saved-stays-group:board",
      initial: "destination",
    },
    add: (input, dates = {}, places) => {
      const url = parseStayUrl(input);
      if (!url) return "invalid";
      // A link is kept once per place.
      if (
        stays.some(
          (stay) =>
            stay.url === url &&
            (placesOf.get(stay.id) ?? [""]).includes(placeId ?? ""),
        )
      ) {
        return "duplicate";
      }
      const item = savedItemFromText(url, { board, placeId });
      if (dates.checkIn && dates.checkOut) {
        item.startDate = dates.checkIn;
        item.endDate = dates.checkOut;
      }
      // A flight takes the search's airports, leaving on its dates.
      const flight =
        item.kind === "flight" && places
          ? flightFromSearch(places, dates)
          : undefined;
      if (flight) {
        item.flight = flight;
        // A flight belongs to the board place it goes to.
        const to = flightPlaceId(flight, board.places);
        if (to) item.placeId = to;
        const times = flightDates(flight);
        item.startDate = times.start;
        item.endDate = times.end;
        if (!item.startDate) delete item.startDate;
        if (!item.endDate) delete item.endDate;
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
    edit: (id, edited) => {
      // Blank fields are removed, not saved as "" (a blank name hid the link).
      const details = cleanStayDetails(edited);
      // A flight keeps its times in its dates, and belongs to the board
      // place it goes to once it goes to one, unless its place was chosen
      // by hand.
      const times = flightDates(details.flight);
      const current = items.find((item) => item.id === id);
      const to = current?.placePinned
        ? undefined
        : flightPlaceId(details.flight, board.places);
      void patchSavedItem(db, id, {
        ...(details.kind ? { kind: details.kind } : {}),
        name: details.name,
        price: details.price,
        currency: details.currency,
        priceBasis: details.priceBasis,
        startDate: times.start ?? details.checkIn,
        endDate: times.end ?? details.checkOut,
        notes: details.notes,
        flight: details.flight,
        ...(to ? { placeId: to } : {}),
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

/** The board place `name` is: "Tokyo, Japan" is "Tokyo" (`samePlace`). */
function placeNamed(board: BoardDocument, name: string) {
  return boardPlaceNamed(board.places, name);
}

/**
 * The /research page inside a board: the same saved links and search, with
 * the board's travellers as guests and dates kept per board. The
 * destination is one of the board's places, or a new one added from the
 * search; links are saved to it.
 */
export function BoardSearch({
  board,
  items,
}: {
  board: BoardDocument;
  /** All of the board's items, grouped by place in the saved list. */
  items: SavedItemDocument[];
}) {
  const t = useTranslations("boards.search");
  const ts = useTranslations("search");
  const db = useDatabase();
  const places = board.places;
  const leading =
    places.find((p) => p.id === board.leadingPlaceId) ?? places[0];
  const [destination, setDestination] = useState(leading?.name ?? "");
  const boardPlaceNames = useMemo(() => places.map((p) => p.name), [places]);
  const place = placeNamed(board, destination);
  const source = useBoardStays(board, items, place?.id, place?.name);

  // Airports chosen for places on this board come back for that place.
  const savedCodeFor = useCallback(
    (name: string) => placeNamed(board, name)?.airportCode,
    [board],
  );
  // From and To both pick board places, so a code is the place's either way.
  const saveAirportCode = (
    _which: "origin" | "destination",
    name: string,
    code: string,
  ) => {
    const target = placeNamed(board, name);
    if (!target || (target.airportCode ?? "") === code) return;
    patchBoard(db, board.id, {
      places: places.map((p) => {
        if (p.id !== target.id) return p;
        const { airportCode: _old, ...rest } = p;
        return code ? { ...rest, airportCode: code } : rest;
      }),
    }).catch((error) => {
      console.error(error);
      toast.error(t("saveError"));
    });
  };

  const createPlace = (name: string) => {
    if (placeNamed(board, name) || places.length >= BOARD_MAX_PLACES) return;
    patchBoard(db, board.id, { places: [...places, newPlace(name)] })
      .then(() => {
        posthog.capture("board_place_added", { from_search: true });
        toast.success(t("placeAdded", { name: name.trim() }));
      })
      .catch((error) => {
        console.error(error);
        toast.error(t("saveError"));
      });
  };

  // A full board can't take more places, so fields stop offering to add one.
  const onCreatePlace =
    places.length < BOARD_MAX_PLACES ? createPlace : undefined;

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
            <SavedStaysList
              source={{
                ...source,
                createPlace: onCreatePlace,
              }}
            />
          </CardContent>
        </Card>

        <Card
          className="shadow-soft rounded-2xl border"
          data-cy="accommodation-search-section"
        >
          <CardContent className="space-y-4">
            <h2 className="sr-only">{ts("searchTitle")}</h2>
            <TravelSearchForm
              initialValues={{
                destination: leading?.name ?? "",
                ...(board.origin ? { origin: board.origin } : {}),
                ...(board.travellers
                  ? { adults: Math.min(board.travellers, 30) }
                  : {}),
              }}
              savedCodeFor={savedCodeFor}
              onCodeChosen={saveAirportCode}
              boardPlaces={boardPlaceNames}
              onCreatePlace={onCreatePlace}
              onPlaceTextChange={(which, value) => {
                // Saved stays follow the destination, not the origin.
                if (which === "destination") setDestination(value);
              }}
            />
          </CardContent>
        </Card>
      </div>
    </SearchDatesProvider>
  );
}
