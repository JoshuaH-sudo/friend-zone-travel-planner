"use client";

import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CurrencySelect } from "@/components/ui/currency-select";
import { BannerColorPicker } from "@/components/BannerColorPicker";
import { money } from "@/components/research/format";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useSettings } from "@/lib/SettingsProvider";
import { patchBoard } from "@/lib/boards";
import {
  TRIP_START_LOCATION_MAX_LENGTH,
  type BoardDocument,
} from "@/lib/rxdb-schema";
import { cn } from "@/lib/utils";

/**
 * A value with a small pencil button beside it. The pencil swaps the value
 * for an editor with save and cancel; Escape cancels.
 */
function Editable({
  label,
  cy,
  display,
  emptyText,
  onStart,
  editor,
  onSave,
  canSave = true,
  className,
}: {
  /** What is being edited, for the pencil's label. */
  label: string;
  cy: string;
  /** The value as shown; null shows `emptyText` instead. */
  display: ReactNode | null;
  emptyText?: string;
  /** Fill the draft from the current value. */
  onStart: () => void;
  editor: ReactNode;
  /** Save the draft; false keeps the editor open. */
  onSave: () => Promise<boolean>;
  canSave?: boolean;
  className?: string;
}) {
  const t = useTranslations("boards.inline");
  const [editing, setEditing] = useState(false);

  const start = () => {
    onStart();
    setEditing(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    if (await onSave()) setEditing(false);
  };

  if (editing) {
    return (
      <form
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            setEditing(false);
          }
        }}
        className="flex max-w-full flex-wrap items-center gap-1.5"
        data-cy={`${cy}-editor`}
      >
        {editor}
        <Button
          type="submit"
          variant="ghost"
          size="icon-sm"
          className="bg-primary/10 text-primary hover:bg-primary/20"
          aria-label={t("save")}
          disabled={!canSave}
          data-cy={`${cy}-save`}
        >
          <Check />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("cancel")}
          onClick={() => setEditing(false)}
          data-cy={`${cy}-cancel`}
        >
          <X />
        </Button>
      </form>
    );
  }

  const empty = display === null || display === undefined;
  return (
    <div className={cn("group inline-flex items-center gap-1", className)}>
      {empty ? (
        <button
          type="button"
          onClick={start}
          className="text-muted-foreground hover:text-foreground text-sm underline decoration-dotted underline-offset-4"
          data-cy={cy}
        >
          {emptyText}
        </button>
      ) : (
        <div data-cy={cy}>{display}</div>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="text-muted-foreground hover:text-foreground shrink-0 opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
        aria-label={t("edit", { field: label })}
        title={t("edit", { field: label })}
        onClick={start}
        data-cy={`${cy}-edit`}
      >
        <Pencil />
      </Button>
    </div>
  );
}

/** A whole number in range, or undefined. */
const whole = (value: string, max: number) => {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) && n >= 1 && n <= max
    ? n
    : undefined;
};

/**
 * The top of a board page: colour, name, travellers, budget, starting point
 * and details, each edited in place.
 */
export function BoardHeader({ board }: { board: BoardDocument }) {
  const t = useTranslations("boards.inline");
  const tForm = useTranslations("boards.form");
  const tDetails = useTranslations("boards.details");
  const locale = useLocale();
  const db = useDatabase();
  const { defaultCurrency } = useSettings();

  const [name, setName] = useState("");
  const [travellers, setTravellers] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [origin, setOrigin] = useState("");
  const [description, setDescription] = useState("");

  const save = async (changes: Partial<BoardDocument>) => {
    try {
      await patchBoard(db, board.id, changes);
      return true;
    } catch (error) {
      console.error(error);
      toast.error(tForm("saveError"));
      return false;
    }
  };

  const budgetValue = Number(budget);
  const budgetValid =
    !budget.trim() || (Number.isFinite(budgetValue) && budgetValue >= 0);

  const details: ReactNode[] = [
    <Editable
      key="travellers"
      label={tForm("travellers")}
      cy="board-travellers"
      display={
        board.travellers ? tDetails("travellers", { count: board.travellers }) : null
      }
      emptyText={t("addTravellers")}
      onStart={() => setTravellers(String(board.travellers ?? 1))}
      canSave={whole(travellers, 50) !== undefined}
      onSave={() => save({ travellers: whole(travellers, 50) })}
      editor={
        <Input
          type="number"
          inputMode="numeric"
          min={1}
          max={50}
          step={1}
          required
          autoFocus
          aria-label={tForm("travellers")}
          value={travellers}
          onChange={(e) => setTravellers(e.target.value)}
          className="h-8 w-20"
          data-cy="board-travellers-input"
        />
      }
    />,
    <Editable
      key="budget"
      label={tForm("budget")}
      cy="board-budget"
      display={
        board.budgetPerPerson !== undefined && board.currency
          ? tDetails("budget", {
              amount: money(board.budgetPerPerson, board.currency, locale, false),
            })
          : null
      }
      emptyText={t("addBudget")}
      onStart={() => {
        setBudget(board.budgetPerPerson?.toString() ?? "");
        setCurrency(board.currency ?? defaultCurrency);
      }}
      canSave={budgetValid}
      onSave={() => {
        const amount = budget.trim()
          ? Math.round(budgetValue * 100) / 100
          : undefined;
        return save({
          budgetPerPerson: amount,
          currency: amount !== undefined ? currency : undefined,
        });
      }}
      editor={
        <>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            autoFocus
            aria-label={tForm("budget")}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="h-8 w-28"
            data-cy="board-budget-input"
          />
          <div className="w-28">
            <CurrencySelect
              name="board-budget-currency"
              value={currency}
              onValueChange={(value) => value && setCurrency(value)}
              placeholder={tForm("currency")}
            />
          </div>
        </>
      }
    />,
    <Editable
      key="origin"
      label={tForm("origin")}
      cy="board-origin"
      display={board.origin ? tDetails("origin", { place: board.origin }) : null}
      emptyText={t("addOrigin")}
      onStart={() => setOrigin(board.origin ?? "")}
      onSave={() =>
        save({
          origin:
            origin.trim().slice(0, TRIP_START_LOCATION_MAX_LENGTH) || undefined,
        })
      }
      editor={
        <Input
          autoFocus
          aria-label={tForm("origin")}
          maxLength={TRIP_START_LOCATION_MAX_LENGTH}
          placeholder={tForm("originPlaceholder")}
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          className="h-8 w-48"
          data-cy="board-origin-input"
        />
      }
    />,
  ];

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 items-center gap-3">
        <BannerColorPicker
          value={board.color ?? "#2d6a4f"}
          onChange={(color) => void save({ color })}
          triggerClassName="size-7 rounded-md"
        />
        <Editable
          label={tForm("name")}
          cy="board-title"
          className="min-w-0"
          display={
            <h1 className="font-heading text-4xl font-semibold break-words sm:text-5xl">
              {board.name}
            </h1>
          }
          onStart={() => setName(board.name)}
          canSave={Boolean(name.trim())}
          onSave={() => save({ name: name.trim().slice(0, 200) })}
          editor={
            <Input
              autoFocus
              required
              maxLength={200}
              aria-label={tForm("name")}
              placeholder={tForm("namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-12 w-[min(32rem,70vw)] font-heading text-2xl font-semibold"
              data-cy="board-title-input"
            />
          }
        />
      </div>
      <div
        className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1"
        data-cy="board-details"
      >
        {details.map((detail, index) => (
          <Fragment key={index}>
            {index > 0 && <span aria-hidden>·</span>}
            {detail}
          </Fragment>
        ))}
      </div>
      <Editable
        label={tForm("description")}
        cy="board-description"
        className="max-w-2xl items-start"
        display={
          board.description ? (
            <p className="text-sm whitespace-pre-line">{board.description}</p>
          ) : null
        }
        emptyText={t("addDescription")}
        onStart={() => setDescription(board.description ?? "")}
        onSave={() =>
          save({ description: description.trim().slice(0, 2000) || undefined })
        }
        editor={
          <Textarea
            autoFocus
            rows={2}
            aria-label={tForm("description")}
            placeholder={tForm("descriptionPlaceholder")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            className="w-[min(36rem,80vw)]"
            data-cy="board-description-input"
          />
        }
      />
    </div>
  );
}
