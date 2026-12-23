"use client";

import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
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
 * away, moves focus out of the field, opens another field or closes the
 * panel, or presses Enter in a single-line input; Escape discards it.
 * `openId` and `onOpenChange` are shared by a group of fields so only one
 * is open at a time.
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
  /** The inputs shown while the field is open. */
  editor: (props: InlineEditor<T>) => ReactNode;
  /** Keep the label for screen readers only (e.g. for the item's name). */
  labelHidden?: boolean;
  className?: string;
}) {
  const t = useTranslations("boards.inline");
  const open = openId === id;
  const [draft, setDraftState] = useState<T>();
  const fieldRef = useRef<HTMLDivElement>(null);
  const pencilRef = useRef<HTMLButtonElement>(null);
  /** The draft while the field is open, and the value it started from. */
  const draftRef = useRef<{ start: T; current: T } | undefined>(undefined);
  const focusPencil = useRef(false);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const saveErrorRef = useRef("");
  saveErrorRef.current = t("saveError", { field: label });

  const setDraft = (next: T) => {
    if (draftRef.current) draftRef.current.current = next;
    setDraftState(next);
  };

  /** Save the open draft, when it changed. Safe to call more than once. */
  const commitRef = useRef(() => {});
  commitRef.current = () => {
    const drafts = draftRef.current;
    draftRef.current = undefined;
    if (!drafts) return;
    if (JSON.stringify(drafts.current) === JSON.stringify(drafts.start)) return;
    Promise.resolve(onSaveRef.current(drafts.current)).catch((error) => {
      console.error(error);
      toast.error(saveErrorRef.current);
    });
  };

  /** Save (or with `discard`, drop) the draft and show the text again. */
  const close = ({ discard = false, returnFocus = true } = {}) => {
    if (discard) draftRef.current = undefined;
    commitRef.current();
    focusPencil.current = returnFocus;
    if (open) onOpenChange(null);
  };

  const save = (value?: T) => {
    if (value !== undefined && draftRef.current) draftRef.current.current = value;
    close();
  };

  // Clicking anywhere outside the field (including another field's pencil)
  // saves it. A click, unlike a pointerdown, isn't sent when a touch turns
  // into a scroll, and lands on the pencil before the editor collapses.
  const closeRef = useRef(close);
  closeRef.current = close;
  /** A pointer is pressed: its click, not the focus change, saves. */
  const pressed = useRef(false);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = () => (pressed.current = true);
    const onPointerEnd = () => setTimeout(() => (pressed.current = false));
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target || fieldRef.current?.contains(target)) return;
      if (target.closest(POPUPS)) return;
      closeRef.current({ returnFocus: false });
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerEnd, true);
    document.addEventListener("pointercancel", onPointerEnd, true);
    document.addEventListener("click", onClick, true);
    return () => {
      pressed.current = false;
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerEnd, true);
      document.removeEventListener("pointercancel", onPointerEnd, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [open]);

  // Another field opened (by mouse or keyboard): save this one's draft.
  useEffect(() => {
    if (!open) commitRef.current();
  }, [open]);

  // The panel closed or showed another item: save the draft.
  useEffect(() => () => commitRef.current(), []);

  // An editor without an autofocused input still takes focus, so Escape,
  // Enter and Tab reach it.
  useEffect(() => {
    const field = fieldRef.current;
    if (!open || !field || field.contains(document.activeElement)) return;
    field
      .querySelector<HTMLElement>(
        '[data-cy$="-editor"] :is(input, select, textarea, button, [tabindex]):not([disabled]):not([tabindex="-1"])',
      )
      ?.focus();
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

  /** Focus moving out of the field (not into its popups) saves it. */
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Element | null;
    if (pressed.current || !next) return;
    if (fieldRef.current?.contains(next) || next.closest(POPUPS)) return;
    close({ returnFocus: false });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys confirming an input method's text, or handled by a popup or a
    // list (closing a calendar or suggestions), aren't for the field.
    if (event.nativeEvent.isComposing || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    // From a portalled popup of this field, or a trigger whose popup is open.
    if (!fieldRef.current?.contains(target)) return;
    if (target.closest('[aria-expanded="true"]')) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      close({ discard: true });
      return;
    }
    if (
      event.key === "Enter" &&
      (target.tagName === "INPUT" || target.tagName === "SELECT") &&
      // A combobox's Enter belongs to its suggestion list.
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
      <div className={cn("text-muted-foreground text-sm", labelHidden && "sr-only")}>
        {label}
      </div>
      {open && draft !== undefined ? (
        <div onKeyDown={onKeyDown} onBlur={onBlur} data-cy={`field-${id}-editor`}>
          {editor({ draft, setDraft, save })}
        </div>
      ) : (
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1 break-words" data-cy={`field-${id}-value`}>
            {display}
          </div>
          <Button
            ref={pencilRef}
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground shrink-0"
            aria-label={t("edit", { field: label })}
            onClick={start}
            data-cy={`field-${id}-edit`}
          >
            <Pencil />
          </Button>
        </div>
      )}
    </div>
  );
}
