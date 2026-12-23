"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Inbox } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { SourceLine, useShortPrice } from "@/components/research/ItemCard";
import { displayName } from "@/components/research/format";
import { SavedItemForm } from "@/components/research/SavedItemForm";
import type { SavedItemChanges } from "@/lib/saved-items/changes";
import { useBoards, useInboxItems } from "@/components/research/hooks";
import { SaveBox } from "@/components/library/SaveBox";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { useDatabase } from "@/lib/DatabaseProvider";
import { moveItemToBoard, patchSavedItem } from "@/lib/boards";
import type { BoardDocument, SavedItemDocument } from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";

function InboxRow({
  item,
  boards,
  onEdit,
}: {
  item: SavedItemDocument;
  boards: BoardDocument[];
  onEdit: () => void;
}) {
  const t = useTranslations("inbox");
  const tr = useTranslations("research");
  const db = useDatabase();
  const price = useShortPrice()(item);
  const name = displayName(item);
  const pickerId = `inbox-board-${item.id}`;

  return (
    <li
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
      data-cy="inbox-item"
      data-id={item.id}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <SourceLine item={item} />
        <p
          className={cn(
            "break-words",
            item.kind === "note" ? "whitespace-pre-line" : "font-semibold",
          )}
          data-cy="inbox-item-name"
        >
          {name}
        </p>
        {price && <p className="text-sm">{price}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Label htmlFor={pickerId} className="sr-only">
          {t("moveLabel", { name })}
        </Label>
        <NativeSelect
          id={pickerId}
          size="sm"
          value=""
          onChange={(e) =>
            moveItemToBoard(
              db,
              item,
              boards.find((b) => b.id === e.target.value),
            )
          }
          disabled={boards.length === 0}
          data-cy="inbox-item-board"
        >
          <NativeSelectOption value="" disabled>
            {t("moveTo")}
          </NativeSelectOption>
          {boards.map((board) => (
            <NativeSelectOption key={board.id} value={board.id}>
              {board.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="hover:bg-muted inline-flex size-8 items-center justify-center rounded-4xl"
          >
            <ExternalLink className="size-4" aria-hidden />
            <span className="sr-only">
              {tr("open")} {tr("opensInNewTab")}
            </span>
          </a>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tr("edit")}
          onClick={onEdit}
          data-cy="inbox-item-edit"
        >
          <Pencil />
        </Button>
        <ConfirmationDialog
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={tr("delete")}>
              <Trash2 />
            </Button>
          }
          title={tr("deleteTitle")}
          description={tr("deleteDescription")}
          confirmLabel={tr("deleteConfirm")}
          cancelLabel={tr("cancel")}
          onConfirm={async () => {
            await (await db.savedItems.findOne(item.id).exec())?.remove();
          }}
        />
      </div>
    </li>
  );
}

/** Items with no board, newest first, each with a board picker to sort it. */
export default function InboxPage() {
  const t = useTranslations("inbox");
  const db = useDatabase();
  const items = useInboxItems(db);
  const boards = useBoards(db);
  const [editing, setEditing] = useState<string | null>(null);
  const editingItem = items.find((i) => i.id === editing);

  const edit = (id: string, changes: SavedItemChanges) =>
    patchSavedItem(db, id, changes);

  return (
    <div className="container flex max-w-4xl flex-col gap-6 py-6 sm:py-8" data-cy="inbox-page">
      <div>
        <h1 className="font-heading text-4xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground mt-1">{t("description")}</p>
      </div>
      <SaveBox boards={boards} />
      {items.length === 0 ? (
        <div
          className="bg-card flex flex-col items-center gap-2 rounded-2xl border border-dashed p-10 text-center"
          data-cy="inbox-empty"
        >
          <Inbox className="text-muted-foreground size-6" aria-hidden />
          <p className="font-medium">{t("emptyTitle")}</p>
          <p className="text-muted-foreground text-sm">{t("empty")}</p>
        </div>
      ) : (
        <ul className="bg-card divide-y rounded-2xl border" data-cy="inbox-list">
          {items.map((item) => (
            <InboxRow key={item.id} item={item} boards={boards} onEdit={() => setEditing(item.id)} />
          ))}
        </ul>
      )}
      {editingItem && (
        <SavedItemForm
          key={editingItem.id}
          item={editingItem}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          onSave={(changes) => edit(editingItem.id, changes)}
        />
      )}
    </div>
  );
}
