"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type {
  BoardDocument,
  SavedItemDocument,
  TripDocument,
} from "@/lib/rxdb-schema";
import { KIND_ORDER, placeSummaryOf, type ToDefault } from "@/lib/saved-items/sort";
import { useMoney } from "@/app/app/board/[boardId]/components/PlaceSummary";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/routes";

/**
 * A board in the Library: name, places (up to 3, then a count), item counts
 * by kind, and the leading place with its estimate when it has one.
 */
export function BoardCard({
  board,
  items,
  trip,
  toDefault,
  currency,
}: {
  board: BoardDocument;
  items: SavedItemDocument[];
  trip?: TripDocument;
  toDefault: ToDefault;
  currency: string;
}) {
  const t = useTranslations("library.card");
  const tr = useTranslations("research");
  const show = useMoney(currency);
  const leading = board.places.find((p) => p.id === board.leadingPlaceId);
  const leadingEstimate = leading
    ? placeSummaryOf(
        items.filter((i) => i.placeId === leading.id),
        board,
        toDefault,
      ).estimate
    : undefined;
  const counts = KIND_ORDER.map((kind) => ({
    kind,
    count: items.filter((i) => i.kind === kind).length,
  })).filter((c) => c.count > 0);
  const shownPlaces = board.places.slice(0, 3);
  const morePlaces = board.places.length - shownPlaces.length;

  const stage = trip
    ? { label: t("planned"), className: "bg-primary-muted text-primary" }
    : board.places.length >= 2
      ? {
          label: t("comparing", { count: board.places.length }),
          className: "bg-accent/15 text-accent-strong",
        }
      : {
          label: t("collecting"),
          className: "bg-primary-muted text-primary",
        };

  return (
    <Link
      href={routes.board(board.id)}
      className="bg-card hover:shadow-soft focus-visible:ring-ring/50 flex flex-col gap-2.5 rounded-2xl border p-4 transition-shadow outline-none focus-visible:ring-[3px]"
      data-cy="board-card"
      data-id={board.id}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
            stage.className,
          )}
        >
          {stage.label}
        </span>
        {board.travellers && (
          <span className="text-muted-foreground text-xs">
            {t("people", { count: board.travellers })}
          </span>
        )}
      </div>
      <h3
        className="flex items-center gap-2 font-heading text-[22px] leading-tight font-semibold"
        data-cy="board-card-name"
      >
        {board.color && (
          <span
            className="size-2.5 shrink-0 rounded-[3px]"
            style={{ background: board.color }}
            aria-hidden
          />
        )}
        <span className="min-w-0 break-words">{board.name}</span>
      </h3>
      {shownPlaces.length > 0 && (
        <ul className="flex gap-1.5" data-cy="board-card-places">
          {shownPlaces.map((place) => (
            <li
              key={place.id}
              className={cn(
                "flex h-8 min-w-0 flex-1 items-center justify-center truncate rounded-lg px-2 text-xs",
                place.id === board.leadingPlaceId
                  ? "bg-accent/15 text-accent-strong font-medium"
                  : "bg-secondary text-secondary-foreground",
              )}
            >
              <span className="truncate">{place.name}</span>
            </li>
          ))}
          {morePlaces > 0 && (
            <li className="bg-secondary flex h-8 items-center rounded-lg px-2 text-xs">
              {t("morePlaces", { count: morePlaces })}
            </li>
          )}
        </ul>
      )}
      <p className="text-sm" data-cy="board-card-counts">
        {counts.length === 0
          ? t("noItems")
          : counts
              .map(({ kind, count }) =>
                tr("sectionCount", { kind, count }),
              )
              .join(" · ")}
      </p>
      {(leading || trip) && (
        <p
          className="border-t pt-2.5 text-sm"
          data-cy="board-card-footer"
        >
          {trip ? (
            t.rich("linkedTrip", {
              name: trip.name,
              b: (chunks) => <strong>{chunks}</strong>,
            })
          ) : leadingEstimate !== undefined ? (
            t.rich("leadsFrom", {
              place: leading!.name,
              amount: show(leadingEstimate),
              b: (chunks) => <strong>{chunks}</strong>,
            })
          ) : (
            t("leads", { place: leading!.name })
          )}
        </p>
      )}
    </Link>
  );
}
