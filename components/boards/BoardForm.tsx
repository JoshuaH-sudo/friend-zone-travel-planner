"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CurrencySelect } from "@/components/ui/currency-select";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BannerColorPicker } from "@/components/BannerColorPicker";
import { generateRandomBannerColor } from "@/lib/banner-color";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useSettings } from "@/lib/SettingsProvider";
import {
  deleteBoard,
  newBoard,
  newPlace,
  patchBoard,
} from "@/lib/boards";
import {
  BOARD_MAX_PLACES,
  TRIP_START_LOCATION_MAX_LENGTH,
  type BoardDocument,
} from "@/lib/rxdb-schema";

type Draft = {
  name: string;
  description: string;
  travellers: string;
  nights: string;
  budget: string;
  currency: string;
  origin: string;
  color: string;
  places: string;
};

/** A whole number in range, or undefined. */
const whole = (value: string, max: number) => {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) && n >= 1 && n <= max
    ? n
    : undefined;
};

/**
 * Create a board (then open it), or edit and delete one. Deleting moves the
 * board's items to the Inbox and leaves any trip alone.
 */
export function BoardForm({
  board,
  initial,
  onCreated,
  children,
  open,
  onOpenChange,
}: {
  /** Absent to create a board. */
  board?: BoardDocument;
  /** Starting values for a new board, e.g. from a search. */
  initial?: {
    name?: string;
    places?: string[];
    travellers?: number;
    nights?: number;
  };
  /** Runs after a new board is saved, before it opens. */
  onCreated?: (board: BoardDocument) => Promise<void>;
  /** Extra fields shown above the buttons when creating. */
  children?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("boards.form");
  const db = useDatabase();
  const router = useRouter();
  const { defaultCurrency } = useSettings();
  const [draft, setDraft] = useState<Draft>(() => ({
    name: board?.name ?? initial?.name ?? "",
    description: board?.description ?? "",
    travellers: (board?.travellers ?? initial?.travellers)?.toString() ?? "",
    nights: (board?.nights ?? initial?.nights)?.toString() ?? "",
    budget: board?.budgetPerPerson?.toString() ?? "",
    currency: board?.currency ?? defaultCurrency,
    origin: board?.origin ?? "",
    color: board?.color ?? generateRandomBannerColor(),
    places: initial?.places?.join(", ") ?? "",
  }));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) return;
    const text = (v: string) => v.trim() || undefined;
    const budget = Number(draft.budget);
    const budgetPerPerson =
      draft.budget.trim() && Number.isFinite(budget) && budget >= 0
        ? Math.round(budget * 100) / 100
        : undefined;
    const fields = {
      name: name.slice(0, 200),
      description: text(draft.description)?.slice(0, 2000),
      travellers: whole(draft.travellers, 50),
      nights: whole(draft.nights, 365),
      budgetPerPerson,
      currency: budgetPerPerson !== undefined ? draft.currency : undefined,
      origin: text(draft.origin)?.slice(0, TRIP_START_LOCATION_MAX_LENGTH),
      color: draft.color,
    };
    try {
      if (board) {
        await patchBoard(db, board.id, fields);
        onOpenChange(false);
        return;
      }
      const places = [
        ...new Set(
          draft.places
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
        ),
      ]
        .slice(0, BOARD_MAX_PLACES)
        .map(newPlace);
      const created = newBoard({
        ...Object.fromEntries(
          Object.entries(fields).filter(([, v]) => v !== undefined),
        ),
        name: fields.name,
        places,
      });
      await db.boards.insert(created);
      await onCreated?.(created);
      posthog.capture("board_created", {
        place_count: places.length,
        from_search: Boolean(initial),
      });
      onOpenChange(false);
      router.push(`/board/${created.id}`);
    } catch (error) {
      console.error(error);
      toast.error(t("saveError"));
    }
  };

  const remove = async () => {
    if (!board) return;
    await deleteBoard(db, board.id);
    onOpenChange(false);
    router.push("/");
  };

  const id = (key: string) => `board-form-${key}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        data-cy="board-form"
      >
        <DialogHeader>
          <DialogTitle>{board ? t("editTitle") : t("createTitle")}</DialogTitle>
          {!board && <DialogDescription>{t("createDescription")}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-end gap-4">
            <BannerColorPicker
              value={draft.color}
              onChange={(color) => set("color", color)}
            />
            <div className="flex-1 space-y-1">
              <Label htmlFor={id("name")}>{t("name")}</Label>
              <Input
                id={id("name")}
                required
                maxLength={200}
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder={t("namePlaceholder")}
                data-cy="board-form-name"
              />
            </div>
          </div>
          {!board && (
            <div className="space-y-1">
              <Label htmlFor={id("places")}>{t("places")}</Label>
              <Input
                id={id("places")}
                value={draft.places}
                onChange={(e) => set("places", e.target.value)}
                placeholder={t("placesPlaceholder")}
                aria-describedby={id("places-hint")}
                data-cy="board-form-places"
              />
              <p id={id("places-hint")} className="text-muted-foreground text-xs">
                {t("placesHint")}
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor={id("travellers")}>{t("travellers")}</Label>
              <Input
                id={id("travellers")}
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                step={1}
                value={draft.travellers}
                onChange={(e) => set("travellers", e.target.value)}
                data-cy="board-form-travellers"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={id("nights")}>{t("nights")}</Label>
              <Input
                id={id("nights")}
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                step={1}
                value={draft.nights}
                onChange={(e) => set("nights", e.target.value)}
                data-cy="board-form-nights"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={id("budget")}>{t("budget")}</Label>
            <div className="flex gap-2">
              <Input
                id={id("budget")}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={draft.budget}
                onChange={(e) => set("budget", e.target.value)}
                className="w-32"
                data-cy="board-form-budget"
              />
              <div className="w-28">
                <CurrencySelect
                  name={id("currency")}
                  value={draft.currency}
                  onValueChange={(value) => value && set("currency", value)}
                  placeholder={t("currency")}
                />
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={id("origin")}>{t("origin")}</Label>
            <Input
              id={id("origin")}
              value={draft.origin}
              maxLength={TRIP_START_LOCATION_MAX_LENGTH}
              onChange={(e) => set("origin", e.target.value)}
              placeholder={t("originPlaceholder")}
              data-cy="board-form-origin"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={id("description")}>{t("description")}</Label>
            <Textarea
              id={id("description")}
              value={draft.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              rows={2}
              data-cy="board-form-description"
            />
          </div>
          {!board && children}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" data-cy="board-form-save">
              {board ? t("save") : t("create")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>
            {board && (
              <ConfirmationDialog
                trigger={
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive ml-auto"
                    data-cy="board-form-delete"
                  >
                    <Trash2 data-icon="inline-start" />
                    {t("delete")}
                  </Button>
                }
                title={t("deleteTitle")}
                description={t("deleteDescription")}
                confirmLabel={t("deleteConfirm")}
                cancelLabel={t("cancel")}
                onConfirm={remove}
              />
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
