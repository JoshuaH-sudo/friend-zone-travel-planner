"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  MoreHorizontal,
  Pencil,
  Plane,
  Star,
  StarOff,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ItemCard } from "@/components/research/ItemCard";
import type {
  BoardPlace,
  SavedItemDocument,
} from "@/lib/rxdb-schema";
import {
  sectionsOf,
  type PlaceSummary as Summary,
  type ToDefault,
} from "@/lib/saved-items/sort";
import { cn } from "@/lib/utils";
import { PlaceSummary } from "./PlaceSummary";

export type PlaceActions = {
  rename: (name: string) => void;
  move: (by: -1 | 1) => void;
  toggleLeading: () => void;
  plan: () => void;
  remove: () => void;
};

/** Leading label, as on the board views and the Library card. */
export function LeadingBadge() {
  const t = useTranslations("boards");
  return (
    <span
      className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 text-xs font-medium"
      data-cy="place-leading"
    >
      {t("leading")}
    </span>
  );
}

/**
 * One place (or "No place") on a board: its summary, then its items grouped
 * by kind in the Research tab's order, with the same sorting and marks.
 */
export function PlaceColumn({
  place,
  places,
  items,
  summary,
  currency,
  toDefault,
  leading,
  isFirst,
  isLast,
  selectedId,
  onSelect,
  onMoveItem,
  actions,
  className,
}: {
  /** Null for the "No place" column. */
  place: BoardPlace | null;
  places: BoardPlace[];
  items: SavedItemDocument[];
  summary?: Summary;
  currency: string;
  toDefault: ToDefault;
  leading: boolean;
  isFirst: boolean;
  isLast: boolean;
  selectedId?: string;
  onSelect: (id: string) => void;
  onMoveItem: (item: SavedItemDocument, placeId: string | undefined) => void;
  actions?: PlaceActions;
  className?: string;
}) {
  const t = useTranslations("boards");
  const tr = useTranslations("research");
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(place?.name ?? "");
  const sections = sectionsOf(items, toDefault);
  const title = place?.name ?? t("noPlace");

  const submitRename = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) actions?.rename(name.trim());
    setRenaming(false);
  };

  return (
    <section
      aria-label={title}
      className={cn(
        "bg-secondary/70 flex flex-col gap-3 rounded-2xl border-2 border-transparent p-3",
        leading && "border-accent",
        className,
      )}
      data-cy="place-column"
      data-place={place?.name ?? ""}
    >
      <header className="flex min-h-9 items-center gap-2 px-1">
        {renaming ? (
          <form onSubmit={submitRename} className="flex flex-1 gap-2">
            <Input
              autoFocus
              aria-label={t("renamePlace")}
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              onBlur={submitRename}
              onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
              data-cy="place-rename-input"
            />
          </form>
        ) : (
          <h2
            className="min-w-0 truncate font-heading text-2xl font-semibold"
            data-cy="place-name"
          >
            {title}
          </h2>
        )}
        {leading && !renaming && <LeadingBadge />}
        <span className="text-muted-foreground ml-auto text-sm tabular-nums">
          {items.length}
        </span>
        {place && actions && !renaming && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("placeMenu", { name: place.name })}
                  data-cy="place-menu"
                />
              }
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem
                onClick={() => {
                  setName(place.name);
                  setRenaming(true);
                }}
                data-cy="place-rename"
              >
                <Pencil />
                {t("renamePlace")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={actions.toggleLeading}
                data-cy="place-toggle-leading"
              >
                {leading ? <StarOff /> : <Star />}
                {leading ? t("unmarkLeading") : t("markLeading")}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isFirst}
                onClick={() => actions.move(-1)}
                data-cy="place-move-left"
              >
                <ArrowLeft />
                {t("moveLeft")}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isLast}
                onClick={() => actions.move(1)}
                data-cy="place-move-right"
              >
                <ArrowRight />
                {t("moveRight")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={actions.plan} data-cy="place-plan">
                <Plane />
                {t("planPlace", { place: place.name })}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={actions.remove}
                data-cy="place-remove"
              >
                <Trash2 />
                {t("removePlace")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      {summary && (
        <PlaceSummary summary={summary} currency={currency} />
      )}

      {items.length === 0 ? (
        <p className="text-muted-foreground px-1 py-4 text-center text-sm">
          {t("emptyPlace")}
        </p>
      ) : (
        sections.map((section) => (
          <div key={section.kind} data-cy="place-section" data-kind={section.kind}>
            <h3 className="text-muted-foreground mb-2 px-1 text-xs font-semibold tracking-wide uppercase">
              {tr(`sections.${section.kind}`)} · {section.items.length}
            </h3>
            <ul className="flex flex-col gap-2">
              {section.items.map(({ item, cheapest }) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  cheapest={cheapest}
                  selected={item.id === selectedId}
                  places={places}
                  onSelect={() => onSelect(item.id)}
                  onMove={(placeId) => onMoveItem(item, placeId)}
                />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
