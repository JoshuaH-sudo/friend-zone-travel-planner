"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, Trash2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { FlightFields, FlightSummary } from "@/components/research/FlightFields";
import { InlineField, type InlineEditor } from "@/components/research/InlineField";
import { ItemDateFields, type DatesDraft } from "@/components/research/ItemDateFields";
import { PriceFields, type PriceDraft } from "@/components/research/PriceFields";
import { displayName } from "@/components/research/format";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import { useSettings } from "@/lib/SettingsProvider";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useCreateBoardPlace } from "@/components/research/hooks";
import {
  LINK_KINDS,
  basesFor,
  dateChanges,
  datesFor,
  flightChanges,
  kindChanges,
  priceChanges,
  text,
  type SavedItemChanges,
} from "@/lib/saved-items/changes";
import { flightDraft, flightFromDraft } from "@/lib/saved-items/flight";
import {
  SAVED_ITEM_STATUSES,
  type BoardDocument,
  type SavedItemDocument,
  type SavedItemStatus,
} from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";

export type ItemPanelActions = {
  edit: (changes: Partial<SavedItemChanges>) => Promise<void>;
  setStatus: (status: SavedItemStatus) => Promise<void>;
  moveTo: (boardId: string | undefined, placeId: string | undefined) => Promise<void>;
  remove: () => Promise<void>;
};

/**
 * A dropdown editor that saves as soon as a value is picked. Arrow and
 * letter keys on a closed select change its value on some platforms, so a
 * change from the keyboard only updates the draft; Enter, Tab or clicking
 * away saves it.
 */
function SelectEditor({
  draft,
  setDraft,
  save,
  label,
  options,
  dataCy,
}: InlineEditor<string> & {
  label: string;
  options: { value: string; label: string }[];
  dataCy?: string;
}) {
  const keyed = useRef(false);
  return (
    <NativeSelect
      autoFocus
      aria-label={label}
      className="w-full"
      value={draft}
      onPointerDown={() => (keyed.current = false)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Tab" && e.key !== "Escape") {
          keyed.current = true;
        }
      }}
      onChange={(e) =>
        keyed.current ? setDraft(e.target.value) : save(e.target.value)
      }
      data-cy={dataCy}
    >
      {options.map((option) => (
        <NativeSelectOption key={option.value} value={option.value}>
          {option.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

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
  const { defaultCurrency, timezone } = useSettings();
  const createPlace = useCreateBoardPlace(useDatabase(), board);
  const price = useShortPrice()(item);
  // One field is open at a time.
  const [openId, setOpenId] = useState<string | null>(null);
  const name = displayName(item);
  const isNote = item.kind === "note";
  const id = (key: string) => `item-panel-${item.id}-${key}`;
  const field = { openId, onOpenChange: setOpenId };
  const day = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      ...(value.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(new Date(value.length > 10 ? value : `${value}T00:00`));
  const dates = item.startDate
    ? [item.startDate, item.endDate].filter(Boolean).map((d) => day(d!)).join(" – ")
    : undefined;
  const boardName = item.boardId
    ? boards.find((b) => b.id === item.boardId)?.name
    : tr("form.inbox");
  const placeName =
    board.places.find((p) => p.id === item.placeId)?.name ?? tr("form.noPlace");
  const selectEditor =
    (label: string, options: { value: string; label: string }[], dataCy?: string) =>
    (editor: InlineEditor<string>) => (
      <SelectEditor {...editor} label={label} options={options} dataCy={dataCy} />
    );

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
            <InlineField<string>
              {...field}
              id="name"
              label={isNote ? tr("form.noteText") : tr("form.name")}
              labelHidden
              display={
                <h2
                  className={cn(
                    "text-xl leading-snug font-semibold break-words",
                    isNote && "text-base font-normal whitespace-pre-line",
                  )}
                  data-cy="item-panel-name"
                >
                  {name}
                </h2>
              }
              initial={() => (isNote ? item.notes : item.name) ?? ""}
              onSave={(value) =>
                actions.edit(isNote ? { notes: text(value) } : { name: text(value) })
              }
              editor={({ draft, setDraft }) =>
                isNote ? (
                  <Textarea
                    autoFocus
                    aria-label={tr("form.noteText")}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={4}
                  />
                ) : (
                  <Input
                    autoFocus
                    aria-label={tr("form.name")}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={tr("form.namePlaceholder")}
                  />
                )
              }
            />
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

        <div className="grid grid-cols-2 gap-3 text-sm">
          {!isNote && (
            <>
              <InlineField<string>
                {...field}
                id="kind"
                label={tr("form.kind")}
                display={<span className="font-semibold">{tr(`kinds.${item.kind}`)}</span>}
                initial={() => item.kind}
                onSave={(kind) =>
                  actions.edit(
                    kindChanges(item, kind as (typeof LINK_KINDS)[number], timezone, board.places),
                  )
                }
                editor={selectEditor(
                  tr("form.kind"),
                  LINK_KINDS.map((kind) => ({ value: kind, label: tr(`kinds.${kind}`) })),
                )}
              />
              <InlineField<string>
                {...field}
                id="status"
                label={t("status")}
                display={
                  <span className="font-semibold" data-cy="item-panel-status">
                    {tr(`statuses.${item.status}`)}
                  </span>
                }
                initial={() => item.status}
                onSave={(status) => actions.setStatus(status as SavedItemStatus)}
                editor={selectEditor(
                  t("status"),
                  SAVED_ITEM_STATUSES.map((status) => ({
                    value: status,
                    label: tr(`statuses.${status}`),
                  })),
                )}
              />
              <InlineField<PriceDraft>
                {...field}
                id="price"
                label={t("price")}
                className="col-span-2"
                display={
                  <span className="font-semibold" data-cy="item-panel-price">
                    {price ?? t("noPrice")}
                  </span>
                }
                initial={() => ({
                  amount: item.price?.toString() ?? "",
                  currency: item.currency ?? defaultCurrency,
                  basis: item.priceBasis ?? basesFor(item.kind)[0],
                })}
                onSave={(d) =>
                  actions.edit(priceChanges(d.amount, d.currency, d.basis, defaultCurrency))
                }
                editor={({ draft, setDraft }) => (
                  <PriceFields
                    id={id("price")}
                    kind={item.kind}
                    value={draft}
                    onChange={setDraft}
                    autoFocus
                    dataCy="item-panel-edit"
                  />
                )}
              />
              {item.kind !== "link" && item.kind !== "flight" && (
                <InlineField<DatesDraft>
                  {...field}
                  id="dates"
                  label={t("dates")}
                  className="col-span-2"
                  display={
                    <span className="font-semibold" data-cy="item-panel-dates">
                      {dates ?? t("noDates")}
                    </span>
                  }
                  initial={() => datesFor(item.kind, item.startDate ?? "", item.endDate ?? "")}
                  onSave={(d) => actions.edit(dateChanges(item.kind, d.start, d.end))}
                  editor={({ draft, setDraft }) => (
                    <ItemDateFields
                      id={id("dates")}
                      kind={item.kind}
                      value={draft}
                      onChange={setDraft}
                      dataCy="item-panel-dates-input"
                    />
                  )}
                />
              )}
              {item.kind === "flight" && (
                <InlineField
                  {...field}
                  id="flight"
                  label={tr("kinds.flight")}
                  className="col-span-2"
                  display={
                    item.flight ? (
                      <FlightSummary flight={item.flight} />
                    ) : (
                      <span className="font-semibold">{dates ?? t("noDates")}</span>
                    )
                  }
                  initial={() =>
                    flightDraft(item.flight, timezone, {
                      start: item.startDate,
                      end: item.endDate,
                    })
                  }
                  onSave={(d) =>
                    actions.edit(flightChanges(flightFromDraft(d), item, board.places))
                  }
                  editor={({ draft, setDraft }) => (
                    <FlightFields
                      idPrefix={id("flight")}
                      places={board.places}
                      onCreatePlace={createPlace}
                      value={draft}
                      onChange={setDraft}
                    />
                  )}
                />
              )}
            </>
          )}

          <InlineField<string>
            {...field}
            id="board"
            label={t("board")}
            display={<span className="font-semibold">{boardName}</span>}
            initial={() => item.boardId ?? ""}
            onSave={(value) => actions.moveTo(value || undefined, undefined)}
            editor={selectEditor(
              t("board"),
              [
                { value: "", label: tr("form.inbox") },
                ...boards.map((b) => ({ value: b.id, label: b.name })),
              ],
              "item-panel-board",
            )}
          />
          {board.places.length > 0 && (
            <InlineField<string>
              {...field}
              id="place"
              label={t("place")}
              display={
                <span className="font-semibold" data-cy="item-panel-place">
                  {placeName}
                </span>
              }
              initial={() => item.placeId ?? ""}
              onSave={(value) => actions.moveTo(board.id, value || undefined)}
              editor={selectEditor(
                t("place"),
                [
                  ...board.places.map((p) => ({ value: p.id, label: p.name })),
                  { value: "", label: tr("form.noPlace") },
                ],
                "item-panel-place-input",
              )}
            />
          )}

          {!isNote && (
            <InlineField<string>
              {...field}
              id="notes"
              label={t("notes")}
              className="col-span-2"
              display={
                <p className="whitespace-pre-line" data-cy="item-panel-notes">
                  {item.notes || <span className="text-muted-foreground">{t("noNotes")}</span>}
                </p>
              }
              initial={() => item.notes ?? ""}
              onSave={(value) => actions.edit({ notes: text(value) })}
              editor={({ draft, setDraft }) => (
                <Textarea
                  autoFocus
                  aria-label={t("notes")}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={tr("form.notesPlaceholder")}
                  rows={3}
                  data-cy="item-panel-notes-input"
                />
              )}
            />
          )}
        </div>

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
          <ItemDetails key={item.id} {...props} item={item} />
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
      <ItemDetails key={item.id} {...props} item={item} />
    </aside>
  );
}
