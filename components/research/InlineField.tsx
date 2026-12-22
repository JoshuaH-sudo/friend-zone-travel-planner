"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Popups that render in a portal outside the field (calendars, selects,
 * comboboxes). Clicks in them belong to the field, not "clicking away".
 */
const POPUPS =
  "[data-slot=popover-content],[data-slot=select-content],[data-slot=combobox-content]";

export type InlineEditor<T> = {
  draft: T;
  setDraft: (draft: T) => void;
  /** Save the draft (or `value`, for dropdowns that save on pick) and close. */
  save: (value?: T) => void;
};

/**
 * A value shown as text with a pencil beside it. The pencil swaps the text
 * for `editor`, which edits a draft. The draft saves when the user clicks
 * away or presses Enter in a single-line input, and is discarded with
 * Escape. `openId` and `onOpenChange` are shared by a group of fields so
 * only one is open at a time.
 */
export function InlineField<T>({
  id,
  openId,
  onOpenChange,
  label,
  display,
  initial,
  onSave,
  editor,
  labelHidden,
  className,
}: {
  id: string;
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  label: string;
  display: ReactNode;
  /** The draft to start from when the field opens. */
  initial: () => T;
  onSave: (draft: T) => Promise<void> | void;
  /** The inputs; without one the value has no pencil. */
  editor?: (props: InlineEditor<T>) => ReactNode;
  /** Keep the label for screen readers only (e.g. for the item's name). */
  labelHidden?: boolean;
  className?: string;
}) {
  const t = useTranslations("boards.panel");
  const open = openId === id;
  const [draft, setDraftState] = useState<T>();
  const fieldRef = useRef<HTMLDivElement>(null);
  const pencilRef = useRef<HTMLButtonElement>(null);
  const draftRef = useRef<{ start: T; current: T } | undefined>(undefined);
  const focusPencil = useRef(false);

  const setDraft = (next: T) => {
    if (draftRef.current) draftRef.current.current = next;
    setDraftState(next);
  };

  const close = (returnFocus: boolean) => {
    draftRef.current = undefined;
    focusPencil.current = returnFocus;
    onOpenChange(null);
  };

  const save = (value?: T, returnFocus = true) => {
    const drafts = draftRef.current;
    if (!drafts) return;
    const next = value === undefined ? drafts.current : value;
    close(returnFocus);
    if (JSON.stringify(next) === JSON.stringify(drafts.start)) return;
    Promise.resolve(onSave(next)).catch((error) => console.error(error));
  };

  // Clicking anywhere outside the field (including another field's pencil)
  // saves it.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || fieldRef.current?.contains(target)) return;
      if (target.closest(POPUPS)) return;
      saveRef.current(undefined, false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  // Another field opened, or the item changed: drop this field's draft.
  useEffect(() => {
    if (!open) draftRef.current = undefined;
  }, [open]);

  useEffect(() => {
    if (!open && focusPencil.current) {
      focusPencil.current = false;
      pencilRef.current?.focus();
    }
  }, [open]);

  const start = () => {
    const value = initial();
    draftRef.current = { start: value, current: value };
    setDraftState(value);
    onOpenChange(id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      close(true);
      return;
    }
    const target = event.target as HTMLElement;
    if (
      event.key === "Enter" &&
      target.tagName === "INPUT" &&
      target.getAttribute("role") !== "combobox"
    ) {
      event.preventDefault();
      save();
    }
  };

  return (
    <div
      ref={fieldRef}
      className={cn("min-w-0 space-y-1", className)}
      data-cy={`field-${id}`}
      data-open={open || undefined}
    >
      <div
        className={cn(
          "text-muted-foreground flex items-center gap-1 text-sm",
          labelHidden && "sr-only",
        )}
      >
        <span>{label}</span>
      </div>
      {open && editor && draft !== undefined ? (
        <div onKeyDown={onKeyDown} data-cy={`field-${id}-editor`}>
          {editor({ draft, setDraft, save: (value) => save(value) })}
        </div>
      ) : (
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 break-words" data-cy={`field-${id}-value`}>
            {display}
          </div>
          {editor && (
            <Button
              ref={pencilRef}
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground shrink-0"
              aria-label={t("editField", { field: label })}
              onClick={start}
              data-cy={`field-${id}-edit`}
            >
              <Pencil />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
