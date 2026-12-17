"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TutorialDialog } from "@/components/TutorialDialog";
import { CorgiRunner } from "@/components/brand/Corgi";
import { useCreateBoard } from "@/components/boards/useCreateBoard";
import { BoardCard } from "@/components/library/BoardCard";
import { SaveBox } from "@/components/library/SaveBox";
import { ItemTile } from "@/components/research/ItemCard";
import {
  useAllItems,
  useBoards,
  useConverter,
} from "@/components/research/hooks";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useRxQuery } from "@/lib/useRxQuery";
import type { SavedItemKind, TripDocument } from "@/lib/rxdb-schema";
import { KIND_ORDER } from "@/lib/saved-items/sort";
import { cn } from "@/lib/utils";

type Filter = "all" | SavedItemKind;

/** How many items Recently saved shows. */
const RECENT_LIMIT = 24;

/**
 * The home page: a save box, the user's boards, and everything saved across
 * boards and the Inbox, newest first, with a filter for each kind present.
 */
export default function LibraryPage() {
  const t = useTranslations("library");
  const tr = useTranslations("research");
  const db = useDatabase();
  const router = useRouter();
  const boards = useBoards(db);
  const items = useAllItems(db);
  const trips = useRxQuery<TripDocument>(db.trips.find());
  const { toDefault, currency } = useConverter();
  const [filter, setFilter] = useState<Filter>("all");
  const createBoard = useCreateBoard();

  const itemsByBoard = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      if (!item.boardId) continue;
      map.set(item.boardId, [...(map.get(item.boardId) ?? []), item]);
    }
    return map;
  }, [items]);

  const kinds = KIND_ORDER.filter((kind) => items.some((i) => i.kind === kind));
  const activeFilter =
    filter !== "all" && kinds.includes(filter) ? filter : "all";
  const recent = items
    .filter((i) => activeFilter === "all" || i.kind === activeFilter)
    .slice(0, RECENT_LIMIT);
  const firstVisit = boards.length === 0 && items.length === 0;

  return (
    <div
      className="container flex max-w-6xl flex-col gap-8 py-6 sm:py-8"
      data-cy="library"
    >
      <TutorialDialog />
      <h1 className="sr-only">{t("title")}</h1>
      <SaveBox boards={boards} />

      {firstVisit ? (
        <section
          className="bg-card flex flex-col items-center gap-3 rounded-3xl border border-dashed p-10 text-center"
          data-cy="library-empty"
        >
          <CorgiRunner className="h-24 w-auto" />
          <p className="text-accent text-xs font-semibold tracking-[0.12em] uppercase">
            {t("tagline")}
          </p>
          <h2 className="font-serif text-2xl font-semibold">
            {t("emptyTitle")}
          </h2>
          <p className="text-muted-foreground max-w-md">{t("empty")}</p>
          <Button onClick={createBoard} data-cy="library-first-board">
            <Plus data-icon="inline-start" />
            {t("firstBoard")}
          </Button>
        </section>
      ) : (
        <>
          <section
            aria-labelledby="library-boards"
            className="flex flex-col gap-3.5"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="library-boards"
                className="font-serif text-[26px] font-semibold"
              >
                {t("boards")}
              </h2>
              <button
                type="button"
                onClick={createBoard}
                className="text-primary text-sm underline underline-offset-4"
                data-cy="library-new-board"
              >
                {t("newBoard")}
              </button>
            </div>
            {boards.length === 0 ? (
              <p
                className="text-muted-foreground text-sm"
                data-cy="library-no-boards"
              >
                {t("noBoards")}
              </p>
            ) : (
              <div
                className="grid [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))] gap-3.5"
                data-cy="library-board-cards"
              >
                {boards.map((board) => (
                  <BoardCard
                    key={board.id}
                    board={board}
                    items={itemsByBoard.get(board.id) ?? []}
                    trip={trips.find((trip) => trip.id === board.tripId)}
                    toDefault={toDefault}
                    currency={currency}
                  />
                ))}
              </div>
            )}
          </section>

          <section
            aria-labelledby="library-recent"
            className="flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="library-recent"
                className="mr-3 font-serif text-[26px] font-semibold"
              >
                {t("recent")}
              </h2>
              {kinds.length > 0 && (
                <div
                  role="group"
                  aria-label={tr("filterLabel")}
                  className="flex flex-wrap gap-2"
                  data-cy="library-filters"
                >
                  {(["all", ...kinds] as Filter[]).map((kind) => {
                    const pressed = activeFilter === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={pressed}
                        onClick={() => setFilter(kind)}
                        className={cn(
                          "focus-visible:ring-ring/50 h-8 rounded-full border px-3 text-[13px] font-medium outline-none focus-visible:ring-[3px]",
                          pressed
                            ? "bg-foreground text-background border-foreground"
                            : "bg-card text-muted-foreground hover:text-foreground",
                        )}
                        data-cy={`library-filter-${kind}`}
                      >
                        {kind === "all"
                          ? tr("filterAll")
                          : tr(`sections.${kind}`)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {recent.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                {t("nothingSaved")}
              </p>
            ) : (
              <div
                className="grid [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))] gap-3.5"
                data-cy="library-recent"
              >
                {recent.map((item) => {
                  const board = boards.find((b) => b.id === item.boardId);
                  const place = board?.places.find(
                    (p) => p.id === item.placeId,
                  );
                  return (
                    <ItemTile
                      key={item.id}
                      item={item}
                      unsorted={!board}
                      where={
                        board
                          ? [board.name, place?.name]
                              .filter(Boolean)
                              .join(" · ")
                          : t("inboxNotSorted")
                      }
                      onOpen={() =>
                        router.push(board ? `/board/${board.id}` : "/inbox")
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
