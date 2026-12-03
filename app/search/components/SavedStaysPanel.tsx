"use client";

import { useState, type ClipboardEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, Pencil, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import {
  parseStayUrl,
  useSavedStays,
  type SavedStay,
  type StayDetails,
} from "./useSavedStays";

/** Paste accommodation links and keep them as preview cards. */
export function SavedStaysPanel() {
  const t = useTranslations("search.savedStays");
  const { stays, add, edit, remove } = useSavedStays();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (text: string) => {
    const result = add(text);
    if (result === "added") {
      setValue("");
      setError(null);
    } else {
      setError(t(result === "duplicate" ? "duplicate" : "invalid"));
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(value);
  };

  // Pasted text containing a link is added straight away (share buttons
  // often add a message around the link); other pasted text is typed in.
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (!value.trim() && parseStayUrl(text)) {
      event.preventDefault();
      submit(text);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} noValidate className="space-y-2">
        <Label htmlFor="saved-stay-input">{t("inputLabel")}</Label>
        <div className="flex gap-2">
          <Input
            id="saved-stay-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            placeholder={t("placeholder")}
            value={value}
            aria-invalid={error ? true : undefined}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            onPaste={onPaste}
            data-cy="saved-stay-input"
          />
          <Button type="submit" variant="secondary" data-cy="saved-stay-add">
            {t("add")}
          </Button>
        </div>
        <FieldError data-cy="saved-stay-error">{error}</FieldError>
      </form>

      {stays.length === 0 ? (
        <p
          className="text-muted-foreground text-sm"
          data-cy="saved-stays-empty"
        >
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3" data-cy="saved-stays-list">
          {stays.map((stay) => (
            <StayCard
              key={stay.id}
              stay={stay}
              onEdit={(details) => edit(stay.id, details)}
              onRemove={() => remove(stay.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function StayCard({
  stay,
  onEdit,
  onRemove,
}: {
  stay: SavedStay;
  onEdit: (details: StayDetails) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("search.savedStays");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StayDetails>({});
  const [imageFailed, setImageFailed] = useState(false);

  const startEditing = () => {
    setDraft({ name: stay.name, price: stay.price, address: stay.address });
    setEditing(true);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    onEdit(draft);
    setEditing(false);
  };

  const field = (key: keyof StayDetails) => (
    <div className="space-y-1">
      <Label htmlFor={`stay-${stay.id}-${key}`} className="text-xs">
        {t(`fields.${key}`)}
      </Label>
      <Input
        id={`stay-${stay.id}-${key}`}
        value={draft[key] ?? ""}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        data-cy={`saved-stay-edit-${key}`}
      />
    </div>
  );

  return (
    <li
      className="bg-card overflow-hidden rounded-xl border shadow-xs"
      data-cy="saved-stay-card"
      data-status={stay.status}
    >
      {stay.image && !imageFailed && (
        // External og:image from the listing; next/image would need every
        // booking site's domain configured.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stay.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="bg-muted aspect-[1.91/1] w-full object-cover"
          data-cy="saved-stay-image"
        />
      )}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <a
              href={stay.url}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="text-primary inline-flex max-w-full items-center gap-1 font-semibold underline-offset-2 hover:underline"
              data-cy="saved-stay-name"
            >
              <span className="truncate">{stay.name ?? stay.siteName}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="sr-only">{t("opensInNewTab")}</span>
            </a>
            <p
              className="text-muted-foreground text-xs"
              data-cy="saved-stay-site"
            >
              {stay.siteName}
            </p>
            {stay.description && !editing && (
              <p
                className="text-muted-foreground line-clamp-2 text-sm"
                data-cy="saved-stay-description"
              >
                {stay.description}
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("edit")}
              onClick={startEditing}
              disabled={editing}
              data-cy="saved-stay-edit"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("remove")}
              onClick={onRemove}
              data-cy="saved-stay-remove"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {editing ? (
          <form onSubmit={save} className="mt-3 space-y-2">
            {field("name")}
            {field("price")}
            {field("address")}
            <div className="flex gap-2 pt-1">
              <Button type="submit" size="sm" data-cy="saved-stay-save">
                {t("save")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditing(false)}
              >
                {t("cancel")}
              </Button>
            </div>
          </form>
        ) : stay.status === "loading" ? (
          <p
            className="text-muted-foreground mt-2 flex items-center gap-2 text-sm"
            data-cy="saved-stay-loading"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t("loading")}
          </p>
        ) : (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {stay.status === "error" && (
              <p
                className="text-muted-foreground col-span-2 text-sm"
                data-cy="saved-stay-unreadable"
              >
                {t("unreadable")}
              </p>
            )}
            {stay.price && (
              <>
                <dt className="text-muted-foreground">{t("fields.price")}</dt>
                <dd data-cy="saved-stay-price">{stay.price}</dd>
              </>
            )}
            {stay.address && (
              <>
                <dt className="text-muted-foreground">{t("fields.address")}</dt>
                <dd data-cy="saved-stay-address">{stay.address}</dd>
              </>
            )}
          </dl>
        )}
      </div>
    </li>
  );
}
