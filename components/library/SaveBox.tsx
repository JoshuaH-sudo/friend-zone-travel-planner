"use client";

import { useState, type ClipboardEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useDatabase } from "@/lib/DatabaseProvider";
import { savedItemFromText } from "@/lib/boards";
import { parseStayUrl } from "@/lib/saved-stays/extract-url";
import type { BoardDocument } from "@/lib/rxdb-schema";

/**
 * "Save something for later": a link, text with a link, or a note, saved to
 * the board in the picker (the Inbox by default). On a board with places the
 * place is matched from the link. Pasting text with a link saves it at once.
 */
export function SaveBox({ boards }: { boards: BoardDocument[] }) {
  const t = useTranslations("library.save");
  const db = useDatabase();
  const [value, setValue] = useState("");
  const [boardId, setBoardId] = useState("");

  const save = async (text: string) => {
    if (!text.trim()) return;
    setValue("");
    const board = boards.find((b) => b.id === boardId);
    try {
      const item = savedItemFromText(text, { board });
      await db.savedItems.insert(item);
      posthog.capture("saved_item_added", { board: Boolean(board), kind: item.kind });
      const place = board?.places.find((p) => p.id === item.placeId);
      toast.success(
        board
          ? place
            ? t("savedToPlace", { board: board.name, place: place.name })
            : t("savedToBoard", { board: board.name })
          : t("savedToInbox"),
      );
    } catch (error) {
      console.error(error);
      setValue((current) => current || text);
      toast.error(t("error"));
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save(value);
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (!value.trim() && parseStayUrl(text)) {
      event.preventDefault();
      void save(text);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="bg-card shadow-elegant flex flex-col gap-3 rounded-3xl border p-4 sm:p-5"
      data-cy="library-save"
    >
      <label
        htmlFor="library-save-input"
        className="font-heading text-2xl font-semibold"
      >
        {t("title")}
      </label>
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          id="library-save-input"
          type="text"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={onPaste}
          placeholder={t("placeholder")}
          className="bg-background border-input focus-visible:border-ring focus-visible:ring-ring/50 h-12 min-w-0 flex-[1_1_320px] rounded-xl border px-4 text-[15px] outline-none focus-visible:ring-[3px]"
          data-cy="library-save-input"
        />
        <label htmlFor="library-save-board" className="sr-only">
          {t("board")}
        </label>
        <NativeSelect
          id="library-save-board"
          value={boardId}
          onChange={(e) => setBoardId(e.target.value)}
          selectClassName="bg-card h-12 min-w-48 rounded-xl"
          data-cy="library-save-board"
        >
          <NativeSelectOption value="">{t("inbox")}</NativeSelectOption>
          {boards.map((board) => (
            <NativeSelectOption key={board.id} value={board.id}>
              {board.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" className="h-12 rounded-xl px-5" data-cy="library-save-submit">
          {t("submit")}
        </Button>
      </div>
      <p className="text-muted-foreground text-sm">{t("hint")}</p>
    </form>
  );
}
