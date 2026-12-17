"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { ArrowLeft, ArrowRight, Plus, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasteBar } from "@/components/research/PasteBar";
import { SavedItemRow } from "@/components/research/SavedItemRow";
import {
  useBoard,
  useBoards,
  useConverter,
  useItems,
} from "@/components/research/hooks";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import { useDatabase } from "@/lib/DatabaseProvider";
import {
  deleteBoard,
  moveItemToBoard,
  newPlace,
  patchBoard,
  patchSavedItem,
  removePlace,
  savedItemFromText,
} from "@/lib/boards";
import { placeIdsOf, totalsPlaceIdOf } from "@/lib/saved-items/place";
import { copyBoardShareLink } from "@/lib/share";
import {
  BOARD_MAX_PLACES,
  type BoardDocument,
  type SavedItemDocument,
  type SavedItemStatus,
  type TripDocument,
} from "@/lib/rxdb-schema";
import {
  compareOf,
  placeSummaryOf,
  sectionsOf,
} from "@/lib/saved-items/sort";
import { cn } from "@/lib/utils";
import { PlaceColumn, type PlaceActions } from "./components/PlaceColumn";
import { CompareView } from "./components/CompareView";
import { ItemPanel, type ItemPanelActions } from "./components/ItemPanel";
import { PlanTripDialog } from "./components/PlanTripDialog";
import { BoardSearch } from "./components/BoardSearch";
import { BoardHeader } from "./components/BoardHeader";
import { paths } from "@/lib/paths";
import { BoardRoutes } from "@/components/routes/BoardRoutes";

type View = "research" | "columns" | "compare" | "routes";

const VIEWS: View[] = ["research", "columns", "compare", "routes"];

/** The dashed "+ Add a place" column. */
function AddPlace({ onAdd }: { onAdd: (name: string) => Promise<void> }) {
  const t = useTranslations("boards");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    await onAdd(name);
    setName("");
  };
  return (
    <div className="border-border flex min-h-40 w-[260px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3">
      {adding ? (
        <form onSubmit={submit} className="flex w-full flex-col gap-2">
          <Input
            autoFocus
            aria-label={t("placeName")}
            placeholder={t("placeNamePlaceholder")}
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            data-cy="add-place-input"
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" data-cy="add-place-save">
              {t("addPlaceSave")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setAdding(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          variant="ghost"
          onClick={() => setAdding(true)}
          data-cy="add-place"
        >
          <Plus data-icon="inline-start" />
          {t("addPlace")}
        </Button>
      )}
    </div>
  );
}

export default function BoardPage() {
  const params = useParams();
  const boardId = params.boardId as string;
  const t = useTranslations("boards");
  const tForm = useTranslations("boards.form");
  const tr = useTranslations("research");
  const db = useDatabase();
  const board = useBoard(db, boardId);
  const boards = useBoards(db);
  const items = useItems(db, { boardId });
  const { toDefault, currency } = useConverter();
  const narrow = useMediaQuery("(max-width: 767px)");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The view lives in the URL (?view=columns) so reloads and links keep it;
  // Research is the default.
  const requested = searchParams.get("view") as View | null;
  const view: View = requested && VIEWS.includes(requested) ? requested : "research";
  const setView = (next: View) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "research") params.delete("view");
    else params.set("view", next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  const [selectedId, setSelectedId] = useState<string>();
  const [planning, setPlanning] = useState<{ placeId?: string } | null>(null);
  const [mobilePlace, setMobilePlace] = useState<string>();
  const [trip, setTrip] = useState<TripDocument | null>(null);

  useEffect(() => {
    if (!board?.tripId) {
      setTrip(null);
      return;
    }
    const subscription = db.trips
      .findOne(board.tripId)
      .$.subscribe((doc) => setTrip(doc ? (doc.toJSON() as TripDocument) : null));
    return () => subscription.unsubscribe();
  }, [db, board?.tripId]);

  // A flight shows under each board place it flies from or to, as well as
  // its own; items under none are in "No place".
  const byPlace = useMemo(() => {
    const map = new Map<string, SavedItemDocument[]>();
    for (const item of items) {
      const keys = placeIdsOf(item, board?.places ?? []);
      for (const key of keys.length > 0 ? keys : [""]) {
        map.set(key, [...(map.get(key) ?? []), item]);
      }
    }
    return map;
  }, [items, board?.places]);

  if (board === undefined) {
    return (
      <div className="container py-8">
        <div className="bg-muted h-10 w-1/3 animate-pulse rounded-lg" />
      </div>
    );
  }
  if (board === null) {
    return (
      <div className="container flex flex-col items-start gap-4 py-12" data-cy="board-missing">
        <h1 className="font-heading text-3xl font-semibold">{t("missingTitle")}</h1>
        <p className="text-muted-foreground">{t("missing")}</p>
        <Link href={paths.app} className="text-primary underline">
          {t("backToLibrary")}
        </Link>
      </div>
    );
  }

  const places = board.places;
  const leading = places.find((p) => p.id === board.leadingPlaceId);
  const unplaced = byPlace.get("") ?? [];
  const selected = items.find((i) => i.id === selectedId);

  const save = async (text: string) => {
    const item = savedItemFromText(text, { board });
    await db.savedItems.insert(item);
    posthog.capture("saved_item_added", { board: true, kind: item.kind });
  };

  // A place chosen by hand is the only one a flight is filed under.
  const moveItem = (item: SavedItemDocument, placeId: string | undefined) =>
    patchSavedItem(db, item.id, { placeId, placePinned: true });

  const placeActions = (index: number): PlaceActions => {
    const place = places[index];
    return {
      rename: (name) =>
        patchBoard(db, board.id, {
          places: places.map((p) =>
            p.id === place.id ? { ...p, name: name.slice(0, 100) } : p,
          ),
        }),
      move: (by) => {
        const next = [...places];
        const [moved] = next.splice(index, 1);
        next.splice(index + by, 0, moved);
        void patchBoard(db, board.id, { places: next });
      },
      toggleLeading: () =>
        patchBoard(db, board.id, {
          leadingPlaceId:
            board.leadingPlaceId === place.id ? undefined : place.id,
        }),
      plan: () => setPlanning({ placeId: place.id }),
      remove: () => removePlace(db, board, place.id),
    };
  };

  const addPlace = async (name: string) => {
    if (places.length >= BOARD_MAX_PLACES) return;
    await patchBoard(db, board.id, { places: [...places, newPlace(name)] });
  };

  const panelActions: ItemPanelActions | undefined = selected && {
    edit: async (changes) => {
      await patchSavedItem(db, selected.id, changes);
    },
    setStatus: async (status: SavedItemStatus) => {
      await patchSavedItem(db, selected.id, { status, bookedRef: undefined });
    },
    moveTo: async (nextBoardId, placeId) => {
      if (nextBoardId === board.id) {
        await patchSavedItem(db, selected.id, { placeId, placePinned: true });
        return;
      }
      await moveItemToBoard(
        db,
        selected,
        boards.find((b) => b.id === nextBoardId),
      );
      setSelectedId(undefined);
    },
    remove: async () => {
      await (await db.savedItems.findOne(selected.id).exec())?.remove();
      setSelectedId(undefined);
    },
  };

  const share = async () => {
    try {
      await copyBoardShareLink(db, board.id);
      toast.success(t("shareCopied"));
    } catch (error) {
      console.error(error);
      toast.error(t("shareError"));
    }
  };

  const columnProps = {
    places,
    currency,
    toDefault,
    selectedId,
    onSelect: setSelectedId,
    onMoveItem: moveItem,
  };

  const placeColumn = (index: number, className?: string) => {
    const place = places[index];
    const placeItems = byPlace.get(place.id) ?? [];
    return (
      <PlaceColumn
        key={place.id}
        {...columnProps}
        place={place}
        items={placeItems}
        summary={placeSummaryOf(
          // Totals count a flight only for where it goes.
          placeItems.filter((i) => totalsPlaceIdOf(i, places) === place.id),
          board,
          toDefault,
        )}
        leading={place.id === board.leadingPlaceId}
        isFirst={index === 0}
        isLast={index === places.length - 1}
        actions={placeActions(index)}
        className={className}
      />
    );
  };

  const noPlaceColumn = (className?: string) => (
    <PlaceColumn
      key="none"
      {...columnProps}
      place={null}
      items={unplaced}
      leading={false}
      isFirst
      isLast
      className={className}
    />
  );

  const shownMobile =
    mobilePlace === "" || places.some((p) => p.id === mobilePlace)
      ? mobilePlace
      : (leading?.id ?? places[0]?.id);

  const columns =
    places.length === 0 ? (
      // A board with no places reads like a trip's Research tab.
      <div className="flex max-w-3xl flex-1 flex-col gap-6" data-cy="board-sections">
        {items.length === 0 ? (
          <p className="bg-card text-muted-foreground rounded-2xl border border-dashed p-8 text-center" data-cy="board-empty">
            {t("emptyBoard")}
          </p>
        ) : (
          sectionsOf(items, toDefault).map((section) => (
            <section key={section.kind} data-cy="research-section" data-kind={section.kind}>
              <h3 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
                {tr(`sections.${section.kind}`)} · {section.items.length}
              </h3>
              <ul className="bg-card divide-y rounded-xl border">
                {section.items.map(({ item, cheapest }) => (
                  <SavedItemRow
                    key={item.id}
                    item={item}
                    cheapest={cheapest}
                    onStatusChange={(status) =>
                      patchSavedItem(db, item.id, { status, bookedRef: undefined })
                    }
                    onEdit={() => setSelectedId(item.id)}
                    onDelete={async () => {
                      await (await db.savedItems.findOne(item.id).exec())?.remove();
                    }}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
        <AddPlace onAdd={addPlace} />
      </div>
    ) : narrow ? (
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div
          role="group"
          aria-label={t("placesLabel")}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
          data-cy="place-chips"
        >
          {places.map((place) => {
            const pressed = shownMobile === place.id;
            return (
              <button
                key={place.id}
                type="button"
                aria-pressed={pressed}
                onClick={() => setMobilePlace(place.id)}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2 text-sm font-medium",
                  pressed
                    ? "bg-foreground text-background border-foreground"
                    : "bg-card",
                )}
                data-cy="place-chip"
              >
                {place.name}{" "}
                <span className="opacity-70">
                  {(byPlace.get(place.id) ?? []).length}
                </span>
              </button>
            );
          })}
          {unplaced.length > 0 && (
            <button
              type="button"
              aria-pressed={shownMobile === ""}
              onClick={() => setMobilePlace("")}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-medium",
                shownMobile === ""
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card",
              )}
              data-cy="place-chip"
            >
              {t("noPlace")} <span className="opacity-70">{unplaced.length}</span>
            </button>
          )}
        </div>
        {shownMobile === ""
          ? noPlaceColumn()
          : placeColumn(places.findIndex((p) => p.id === shownMobile))}
        {places.length < BOARD_MAX_PLACES && <AddPlace onAdd={addPlace} />}
      </div>
    ) : (
      <div className="flex min-w-0 flex-1 gap-4 overflow-x-auto pb-4" data-cy="board-columns">
        {places.map((_, index) => placeColumn(index, "w-[300px] shrink-0"))}
        {unplaced.length > 0 && noPlaceColumn("w-[300px] shrink-0")}
        {places.length < BOARD_MAX_PLACES && <AddPlace onAdd={addPlace} />}
      </div>
    );

  return (
    <div className="container flex flex-col gap-6 py-6 sm:py-8" data-cy="board-page">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href={paths.app}
            className="text-primary mb-2 inline-flex items-center gap-1.5 text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t("backToLibrary")}
          </Link>
          <BoardHeader board={board} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={share} data-cy="board-share">
            <Share2 data-icon="inline-start" />
            {t("share")}
          </Button>
          {trip ? (
            <Link
              href={`${paths.trip(trip.id)}?tab=research`}
              className="bg-primary-muted text-primary inline-flex h-9 items-center gap-1.5 rounded-4xl px-4 text-sm font-medium"
              data-cy="board-trip-link"
            >
              {t("linkedTrip", { name: trip.name })}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <Button
              onClick={() => setPlanning({ placeId: leading?.id })}
              data-cy="board-plan"
            >
              {leading ? t("planPlace", { place: leading.name }) : t("planBoard")}
              <ArrowRight data-icon="inline-end" />
            </Button>
          )}
          <ConfirmationDialog
            trigger={
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label={tForm("delete")}
                title={tForm("delete")}
                data-cy="board-delete"
              >
                <Trash2 />
              </Button>
            }
            title={tForm("deleteTitle")}
            description={tForm("deleteDescription")}
            confirmLabel={tForm("deleteConfirm")}
            cancelLabel={tForm("cancel")}
            onConfirm={async () => {
              await deleteBoard(db, board.id);
              router.push(paths.app);
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div
            role="group"
            aria-label={t("viewLabel")}
            className="bg-secondary inline-flex self-start rounded-xl p-1"
            data-cy="board-view-switch"
          >
            {VIEWS.filter((v) => v !== "compare" || places.length > 0).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "rounded-lg px-4 py-1.5 text-sm font-medium",
                  view === v ? "bg-card shadow-soft" : "text-muted-foreground",
                )}
                data-cy={`board-view-${v}`}
              >
                {t(`views.${v}`)}
              </button>
            ))}
          </div>
        {view !== "research" && (
          <>
            <p className="text-muted-foreground hidden text-sm xl:block">
              {view === "routes"
                ? t("routesHint")
                : places.length > 0
                  ? t("columnsHint")
                  : t("noPlacesHint")}
            </p>
            <div className="lg:ml-auto lg:w-[420px]">
              <PasteBar onSave={save} placeholder={t("pastePlaceholder")} />
            </div>
          </>
        )}
      </div>

      {view === "research" ? (
        <BoardSearch board={board} items={items} />
      ) : view === "routes" ? (
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <BoardRoutes
              board={board}
              items={items}
              toDefault={toDefault}
              currency={currency}
              onSelectItem={setSelectedId}
            />
          </div>
          {selected && panelActions && (
            <ItemPanel
              item={selected}
              board={board}
              boards={boards}
              actions={panelActions}
              onClose={() => setSelectedId(undefined)}
            />
          )}
        </div>
      ) : view === "compare" && places.length > 0 ? (
        <CompareView
          rows={compareOf(board, items, toDefault)}
          leadingPlaceId={board.leadingPlaceId}
          currency={currency}
        />
      ) : (
        <div className="flex items-start gap-4">
          {columns}
          {selected && panelActions && (
            <ItemPanel
              item={selected}
              board={board}
              boards={boards}
              actions={panelActions}
              onClose={() => setSelectedId(undefined)}
            />
          )}
        </div>
      )}

      {planning && (
        <PlanTripDialog
          board={board}
          items={items}
          initialPlaceId={planning.placeId}
          open
          onOpenChange={(open) => !open && setPlanning(null)}
        />
      )}
    </div>
  );
}
