"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, Pencil, Trash2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  KIND_STYLE,
  SourceLine,
  useShortPrice,
} from "@/components/research/ItemCard";
import { FlightSummary } from "@/components/research/FlightFields";
import { displayName } from "@/components/research/format";
import {
  SavedItemForm,
  type SavedItemChanges,
} from "@/components/research/SavedItemForm";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import {
  SAVED_ITEM_STATUSES,
  type BoardDocument,
  type SavedItemDocument,
  type SavedItemStatus,
} from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";

export type ItemPanelActions = {
  edit: (changes: SavedItemChanges) => Promise<void>;
  setStatus: (status: SavedItemStatus) => Promise<void>;
  moveTo: (boardId: string | undefined, placeId: string | undefined) => Promise<void>;
  remove: () => Promise<void>;
};

function ItemDetails({
  item,
  board,
  boards,
  actions,
  onClose,
}: {
  item: SavedItemDocument;
  board: BoardDocument;
  boards: BoardDocument[];
  actions: ItemPanelActions;
  onClose: () => void;
}) {
  const t = useTranslations("boards.panel");
  const tr = useTranslations("research");
  const locale = useLocale();
  const price = useShortPrice()(item);
  const [editing, setEditing] = useState(false);
  const name = displayName(item);
  const isNote = item.kind === "note";
  const day = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      ...(value.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(new Date(value.length > 10 ? value : `${value}T00:00`));
  const dates = item.startDate
    ? [item.startDate, item.endDate].filter(Boolean).map((d) => day(d!)).join(" – ")
    : undefined;

  return (
    <div className="flex flex-col" data-cy="item-panel">
      {!isNote && (
        <div
          className={cn("relative h-28 rounded-t-2xl", KIND_STYLE[item.kind].tint)}
        />
      )}
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <SourceLine item={item} />
            <h2
              className={cn(
                "text-xl leading-snug font-semibold break-words",
                isNote && "text-base font-normal whitespace-pre-line",
              )}
              data-cy="item-panel-name"
            >
              {name}
            </h2>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label={t("close")}
            className="hidden lg:inline-flex"
          >
            <X />
          </Button>
        </div>

        {!isNote && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted-foreground">{t("price")}</dt>
              <dd className="font-semibold" data-cy="item-panel-price">
                {price ?? t("noPrice")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("dates")}</dt>
              <dd className="font-semibold">{dates ?? t("noDates")}</dd>
            </div>
            {item.kind === "flight" && item.flight && (
              <div className="col-span-2">
                <dt className="sr-only">{tr("kinds.flight")}</dt>
                <dd>
                  <FlightSummary flight={item.flight} />
                </dd>
              </div>
            )}
          </dl>
        )}

        <div className="grid grid-cols-2 gap-3">
          {!isNote && (
            <div className="col-span-2 space-y-1">
              <Label htmlFor="item-panel-status">{t("status")}</Label>
              <NativeSelect
                id="item-panel-status"
                className="w-full"
                value={item.status}
                onChange={(e) => actions.setStatus(e.target.value as SavedItemStatus)}
                data-cy="item-panel-status"
              >
                {SAVED_ITEM_STATUSES.map((status) => (
                  <NativeSelectOption key={status} value={status}>
                    {tr(`statuses.${status}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="item-panel-board">{t("board")}</Label>
            <NativeSelect
              id="item-panel-board"
              className="w-full"
              value={item.boardId ?? ""}
              onChange={(e) => actions.moveTo(e.target.value || undefined, undefined)}
              data-cy="item-panel-board"
            >
              <NativeSelectOption value="">{tr("form.inbox")}</NativeSelectOption>
              {boards.map((b) => (
                <NativeSelectOption key={b.id} value={b.id}>
                  {b.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          {board.places.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="item-panel-place">{t("place")}</Label>
              <NativeSelect
                id="item-panel-place"
                className="w-full"
                value={item.placeId ?? ""}
                onChange={(e) => actions.moveTo(board.id, e.target.value || undefined)}
                data-cy="item-panel-place"
              >
                {board.places.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.name}
                  </NativeSelectOption>
                ))}
                <NativeSelectOption value="">{tr("form.noPlace")}</NativeSelectOption>
              </NativeSelect>
            </div>
          )}
        </div>

        {!isNote && (
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">{t("notes")}</p>
            <p
              className="bg-background min-h-16 rounded-xl border p-3 whitespace-pre-line"
              data-cy="item-panel-notes"
            >
              {item.notes || (
                <span className="text-muted-foreground">{t("noNotes")}</span>
              )}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className={buttonVariants({ variant: "outline" })}
              data-cy="item-panel-open"
            >
              {item.platform ? t("openOn", { site: item.platform }) : tr("open")}
              <ExternalLink data-icon="inline-end" aria-hidden />
              <span className="sr-only">{tr("opensInNewTab")}</span>
            </a>
          )}
          <Button
            variant="outline"
            onClick={() => setEditing(true)}
            data-cy="item-panel-edit"
          >
            <Pencil data-icon="inline-start" />
            {tr("edit")}
          </Button>
          <ConfirmationDialog
            trigger={
              <Button
                variant="ghost"
                className="text-destructive"
                data-cy="item-panel-delete"
              >
                <Trash2 data-icon="inline-start" />
                {tr("delete")}
              </Button>
            }
            title={tr("deleteTitle")}
            description={tr("deleteDescription")}
            confirmLabel={tr("deleteConfirm")}
            cancelLabel={tr("cancel")}
            onConfirm={actions.remove}
          />
        </div>
      </div>

      {editing && (
        <SavedItemForm
          key={item.id}
          item={item}
          open
          onOpenChange={setEditing}
          onSave={actions.edit}
        />
      )}
    </div>
  );
}

/**
 * The selected item's details beside the columns on wide screens, or in a
 * dialog on narrow ones. Only one of the two is rendered.
 */
export function ItemPanel(props: {
  item: SavedItemDocument | undefined;
  board: BoardDocument;
  boards: BoardDocument[];
  actions: ItemPanelActions;
  onClose: () => void;
}) {
  const t = useTranslations("boards.panel");
  const narrow = useMediaQuery("(max-width: 1023px)");
  const { item, onClose } = props;
  if (!item) return null;

  if (narrow) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          className="top-auto bottom-0 max-h-[90dvh] max-w-none translate-y-0 overflow-y-auto rounded-b-none p-0 sm:max-w-none"
          data-cy="item-sheet"
        >
          <DialogTitle className="sr-only">{t("title")}</DialogTitle>
          <ItemDetails {...props} item={item} />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <aside
      aria-label={t("title")}
      className="bg-card sticky top-24 w-[340px] shrink-0 self-start overflow-hidden rounded-2xl border"
      data-cy="item-aside"
    >
      <ItemDetails {...props} item={item} />
    </aside>
  );
}
