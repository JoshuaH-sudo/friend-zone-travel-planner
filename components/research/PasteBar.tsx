"use client";

import { useState, type ClipboardEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { parseStayUrl } from "@/lib/saved-stays/extract-url";

/**
 * One input for a link, a share message with a link in it, or a note.
 * Pasting text with a link saves it straight away.
 */
export function PasteBar({
  onSave,
  placeholder,
}: {
  onSave: (text: string) => Promise<void>;
  placeholder?: string;
}) {
  const t = useTranslations("research");
  const [value, setValue] = useState("");

  const save = async (text: string) => {
    if (!text.trim()) return;
    // Clear first, so anything typed while saving is kept.
    setValue("");
    try {
      await onSave(text);
    } catch (error) {
      setValue((current) => current || text);
      throw error;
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
    <form onSubmit={onSubmit} className="space-y-2" data-cy="research-paste">
      <Label htmlFor="research-paste-input" className="sr-only">
        {t("pasteLabel")}
      </Label>
      <div className="flex gap-2">
        <Input
          id="research-paste-input"
          type="text"
          autoComplete="off"
          placeholder={placeholder ?? t("pastePlaceholder")}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={onPaste}
          data-cy="research-paste-input"
        />
        <Button type="submit" data-cy="research-paste-save">
          <Plus className="h-4 w-4" aria-hidden />
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
