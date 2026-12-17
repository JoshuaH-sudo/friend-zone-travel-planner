"use client";

import { useLocale, useTranslations } from "next-intl";
import { MoreHorizontal, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSettings } from "@/lib/SettingsProvider";
import { useExchangeRates } from "@/lib/useExchangeRates";
import { convert } from "@/lib/format";
import { priceBreakdown } from "@/lib/saved-items/price";
import type {
  BoardPlace,
  SavedItemDocument,
  SavedItemKind,
} from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";
import { displayName, money } from "./format";
import { FlightSummary } from "./FlightFields";

/** Source line colour and tile tint per kind, as in the Library design. */
export const KIND_STYLE: Record<SavedItemKind, { text: string; tint: string }> =
  {
    stay: {
      text: "text-rose-800 dark:text-rose-300",
      tint: "bg-[#E8E2D6] dark:bg-stone-800",
    },
    flight: {
      text: "text-blue-900 dark:text-blue-300",
      tint: "bg-[#E1E8F0] dark:bg-slate-800",
    },
    train: {
      text: "text-teal-900 dark:text-teal-300",
      tint: "bg-[#DDEBE7] dark:bg-teal-950",
    },
    activity: {
      text: "text-green-800 dark:text-green-300",
      tint: "bg-[#F1E3D3] dark:bg-amber-950",
    },
    link: {
      text: "text-violet-900 dark:text-violet-300",
      tint: "bg-[#E7E4F0] dark:bg-violet-950",
    },
    note: {
      text: "text-yellow-800 dark:text-yellow-300",
      tint: "bg-[#FFFBEF] dark:bg-yellow-950/40",
    },
  };

/** "AIRBNB · STAY", or just the kind without a platform. */
export function SourceLine({ item }: { item: SavedItemDocument }) {
  const t = useTranslations("research");
  return (
    <span
      className={cn(
        "text-[11px] font-semibold tracking-wider uppercase",
        KIND_STYLE[item.kind].text,
      )}
      data-cy="item-source"
    >
      {[item.platform, t(`kinds.${item.kind}`)].filter(Boolean).join(" · ")}
    </span>
  );
}

/** "€142 / night", "€58 pp" or "€300 total", in the user's currency. */
export function useShortPrice() {
  const t = useTranslations("boards");
  const locale = useLocale();
  const { defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  return (item: SavedItemDocument) => {
    if (item.kind === "note" || item.price === undefined || !item.currency) {
      return undefined;
    }
    const show = (amount: number) =>
      money(
        convert(amount, item.currency!, defaultCurrency, rates),
        defaultCurrency,
        locale,
        item.currency === defaultCurrency,
      );
    const { perNight } = priceBreakdown({
      price: item.price,
      priceBasis: item.priceBasis,
      checkIn: item.startDate,
      checkOut: item.endDate,
    });
    if (item.kind === "stay" && perNight !== undefined) {
      return t("perNight", { amount: show(perNight) });
    }
    if (item.priceBasis === "total") {
      return t("total", { amount: show(item.price) });
    }
    return t("perPerson", { amount: show(item.price) });
  };
}

/** A tile in the Library's Recently saved grid. */
export function ItemTile({
  item,
  where,
  unsorted,
  onOpen,
}: {
  item: SavedItemDocument;
  /** "Board · Place" or "Inbox · not sorted". */
  where: string;
  unsorted: boolean;
  onOpen?: () => void;
}) {
  const price = useShortPrice()(item);
  const isNote = item.kind === "note";
  const body = (
    <>
      {!isNote && (
        <div className={cn("h-24 shrink-0", KIND_STYLE[item.kind].tint)} />
      )}
      <div className="flex flex-col gap-1 p-3 text-left">
        <SourceLine item={item} />
        <p
          className={cn(
            "line-clamp-3 text-sm break-words",
            isNote ? "leading-snug whitespace-pre-line" : "font-semibold",
          )}
          data-cy="item-tile-name"
        >
          {displayName(item)}
        </p>
        {price && <p className="text-sm">{price}</p>}
        {!isNote && item.notes && (
          <p className="text-muted-foreground line-clamp-2 text-sm">
            “{item.notes}”
          </p>
        )}
        <p
          className={cn(
            "text-xs",
            unsorted ? "text-accent-strong font-medium" : "text-muted-foreground",
          )}
          data-cy="item-tile-where"
        >
          {where}
        </p>
      </div>
    </>
  );
  const className = cn(
    "bg-card flex flex-col overflow-hidden rounded-2xl border transition-shadow hover:shadow-soft",
    isNote && "border-yellow-200 dark:border-yellow-900",
    isNote && KIND_STYLE.note.tint,
  );
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={cn(className, "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]")}
      data-cy="item-tile"
      data-id={item.id}
      data-kind={item.kind}
    >
      {body}
    </button>
  ) : (
    <div className={className} data-cy="item-tile" data-id={item.id}>
      {body}
    </div>
  );
}

/** A compact item in a board column; selecting it opens the item panel. */
export function ItemCard({
  item,
  cheapest,
  selected,
  places,
  onSelect,
  onMove,
}: {
  item: SavedItemDocument;
  cheapest: boolean;
  selected: boolean;
  places: BoardPlace[];
  onSelect: () => void;
  onMove: (placeId: string | undefined) => void;
}) {
  const t = useTranslations("boards");
  const tr = useTranslations("research");
  const price = useShortPrice()(item);
  const name = displayName(item);
  const isNote = item.kind === "note";

  return (
    <li
      className={cn(
        "bg-card relative rounded-xl border-2 border-transparent shadow-[0_0_0_1px_var(--border)] transition-colors",
        selected && "border-primary shadow-none",
      )}
      data-cy="board-item"
      data-id={item.id}
      data-kind={item.kind}
      data-status={isNote ? undefined : item.status}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="focus-visible:ring-ring/50 flex w-full flex-col gap-0.5 rounded-xl p-3 pr-10 text-left outline-none focus-visible:ring-[3px]"
        data-cy="board-item-select"
      >
        <SourceLine item={item} />
        <span
          className={cn(
            "line-clamp-3 text-sm break-words",
            isNote ? "whitespace-pre-line" : "font-semibold",
          )}
          data-cy="board-item-name"
        >
          {name}
        </span>
        {item.kind === "flight" && item.flight && (
          <FlightSummary flight={item.flight} compact className="text-xs" />
        )}
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
          {price ? (
            <span data-cy="board-item-price">{price}</span>
          ) : (
            !isNote && (
              <span className="text-muted-foreground">{t("noPrice")}</span>
            )
          )}
          {!isNote && item.status !== "idea" && (
            <span
              className="bg-primary-muted text-primary rounded-full px-2 py-0.5 text-xs font-medium"
              data-cy="board-item-status"
            >
              {tr(`statuses.${item.status}`)}
            </span>
          )}
          {cheapest && (
            <span
              className="bg-accent/15 text-accent-strong inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
              data-cy="saved-item-cheapest"
            >
              <Trophy className="size-3" aria-hidden />
              {tr("cheapest")}
            </span>
          )}
        </span>
      </button>
      {places.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-2 right-2"
                aria-label={t("itemMenu", { name })}
                data-cy="board-item-menu"
              />
            }
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={item.placeId ?? ""}
                onValueChange={(value) => onMove((value as string) || undefined)}
              >
                {places.map((place) => (
                  <DropdownMenuRadioItem
                    key={place.id}
                    value={place.id}
                    data-cy="board-item-move"
                    data-place={place.name}
                  >
                    {place.name}
                  </DropdownMenuRadioItem>
                ))}
                <DropdownMenuRadioItem
                  value=""
                  data-cy="board-item-move"
                  data-place=""
                >
                  {t("noPlace")}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}
