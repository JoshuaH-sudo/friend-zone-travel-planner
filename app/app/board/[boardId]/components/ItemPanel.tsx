"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, Trash2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CurrencySelect } from "@/components/ui/currency-select";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { DateTimePicker } from "@/components/ui/date-time-picker";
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
import { InlineField } from "@/components/research/InlineField";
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
  type SavedItemPriceBasis,
  type SavedItemStatus,
} from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";

export type ItemPanelActions = {
  edit: (changes: Partial<SavedItemChanges>) => Promise<void>;
  setStatus: (status: SavedItemStatus) => Promise<void>;
  moveTo: (boardId: string | undefined, placeId: string | undefined) => Promise<void>;
  remove: () => Promise<void>;
};

const BASIS_LABEL = {
  night: "form.basisNight",
  person: "form.basisPerson",
  total: "form.basisTotal",
} as const;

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
  const muted = (value: string) => (
    <span className="text-muted-foreground">{value}</span>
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
                editor={({ draft, save }) => (
                  <NativeSelect
                    autoFocus
                    aria-label={tr("form.kind")}
                    className="w-full"
                    value={draft}
                    onChange={(e) => save(e.target.value)}
                  >
                    {LINK_KINDS.map((kind) => (
                      <NativeSelectOption key={kind} value={kind}>
                        {tr(`kinds.${kind}`)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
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
                editor={({ draft, save }) => (
                  <NativeSelect
                    autoFocus
                    aria-label={t("status")}
                    className="w-full"
                    value={draft}
                    onChange={(e) => save(e.target.value)}
                  >
                    {SAVED_ITEM_STATUSES.map((status) => (
                      <NativeSelectOption key={status} value={status}>
                        {tr(`statuses.${status}`)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              />
              <InlineField<{ amount: string; currency: string; basis: SavedItemPriceBasis }>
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
                  <div className="flex flex-wrap gap-2">
                    <Input
                      autoFocus
                      aria-label={tr("form.price")}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={draft.amount}
                      onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                      placeholder={tr("form.pricePlaceholder")}
                      className="w-24"
                      data-cy="item-panel-price-input"
                    />
                    <div className="w-28">
                      <CurrencySelect
                        name={id("currency")}
                        value={draft.currency}
                        onValueChange={(value) =>
                          value && setDraft({ ...draft, currency: value })
                        }
                        placeholder={tr("form.currency")}
                      />
                    </div>
                    <NativeSelect
                      aria-label={tr("form.basis")}
                      value={draft.basis}
                      onChange={(e) =>
                        setDraft({ ...draft, basis: e.target.value as SavedItemPriceBasis })
                      }
                    >
                      {basesFor(item.kind).map((basis) => (
                        <NativeSelectOption key={basis} value={basis}>
                          {tr(BASIS_LABEL[basis])}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                )}
              />
              {item.kind !== "link" && item.kind !== "flight" && (
                <InlineField<{ start: string; end: string }>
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
                  editor={({ draft, setDraft }) =>
                    item.kind === "stay" ? (
                      <DateRangePicker
                        id={id("dates")}
                        from={draft.start}
                        to={draft.end}
                        onChange={({ from, to }) => setDraft({ start: from, end: to })}
                        placeholder={tr("form.datePlaceholder")}
                        data-cy="item-panel-dates-input"
                      />
                    ) : item.kind === "activity" ? (
                      <DatePicker
                        id={id("dates")}
                        value={draft.start}
                        onChange={(value) => setDraft({ ...draft, start: value })}
                        placeholder={tr("form.datePlaceholder")}
                        data-cy="item-panel-dates-input"
                      />
                    ) : (
                      <div className="flex flex-col gap-2">
                        <DateTimePicker
                          id={id("departure")}
                          value={draft.start || undefined}
                          onChange={(value) => setDraft({ ...draft, start: value })}
                          placeholder={tr("form.departure")}
                        />
                        <DateTimePicker
                          id={id("arrival")}
                          value={draft.end || undefined}
                          onChange={(value) => setDraft({ ...draft, end: value })}
                          placeholder={tr("form.arrival")}
                        />
                      </div>
                    )
                  }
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
            editor={({ draft, save }) => (
              <NativeSelect
                autoFocus
                aria-label={t("board")}
                className="w-full"
                value={draft}
                onChange={(e) => save(e.target.value)}
                data-cy="item-panel-board"
              >
                <NativeSelectOption value="">{tr("form.inbox")}</NativeSelectOption>
                {boards.map((b) => (
                  <NativeSelectOption key={b.id} value={b.id}>
                    {b.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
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
              editor={({ draft, save }) => (
                <NativeSelect
                  autoFocus
                  aria-label={t("place")}
                  className="w-full"
                  value={draft}
                  onChange={(e) => save(e.target.value)}
                  data-cy="item-panel-place-input"
                >
                  {board.places.map((p) => (
                    <NativeSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </NativeSelectOption>
                  ))}
                  <NativeSelectOption value="">{tr("form.noPlace")}</NativeSelectOption>
                </NativeSelect>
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
                  {item.notes || muted(t("noNotes"))}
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
