# components/NameEditor.tsx

Generated from web/src/components/NameEditor.tsx; do not edit.

```tsx
import { useEffect, useRef, useState } from "react";
import { conversationName } from "../app/conversationName";
import { NameNotSaved } from "../app/namingRefusal";
import "./NameEditor.css";
import { liveText } from "../i18n";
import { sentences } from "../i18n/facts";
import { overlaysText } from "../text/overlays";
import { isImeKey } from "./ime";

const txt = liveText(overlaysText);

/**
 * A conversation's name edited in place of its title. Enter or leaving the
 * field saves, Escape keeps the old name. An immediate owner keeps the
 * attempt and its outcome beside the title; otherwise a failed save keeps
 * the typed text and its reason in the field.
 */
export function NameEditor({
  value,
  label,
  onSave,
  onClose,
  immediate = false,
  className,
  draft: heldDraft,
  onDraft,
}: {
  value: string;
  label: string;
  /** Text typed so far, when the owner keeps it across a remount of the
   * editor (a rail row that moves to another section). */
  draft?: string;
  onDraft?: (draft: string) => void;
  /** When set, the owner presents the attempted name and its outcome. */
  immediate?: boolean;
  onSave: (name: string) => Promise<void>;
  /** Editing ended, with the submitted name and whether Enter ended it. */
  onClose: (saved?: string, enter?: boolean) => void;
  className?: string;
}) {
  const [draft, setOwnDraft] = useState(heldDraft ?? value);
  const setDraft = (next: string) => {
    setOwnDraft(next);
    onDraft?.(next);
  };
  const [state, setState] = useState<"editing" | "saving" | "failed">(
    "editing",
  );
  // The host's reason for a refusal, when it gave one.
  const [reason, setReason] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const close = (saved?: string, enter?: boolean) => {
    if (done.current) return;
    done.current = true;
    if (enter) onClose(saved, true);
    else onClose(saved);
  };
  const save = async (enter = false) => {
    if (state === "saving" || done.current) return;
    const name = conversationName(draft);
    if (!name || name === value) {
      close(undefined, immediate && enter);
      return;
    }
    if (immediate) {
      close(name, enter);
      await onSave(name);
      return;
    }
    setState("saving");
    try {
      await onSave(name);
      close(name);
    } catch (error) {
      setReason(error instanceof NameNotSaved ? error.reason : "");
      setState("failed");
    }
  };
  return (
    <span className={`ah-name-editor ${className ?? ""}`}>
      <input
        ref={field}
        data-testid="conversation-name-field"
        className="ah-name-field"
        aria-label={label}
        aria-invalid={state === "failed" || undefined}
        aria-busy={state === "saving" || undefined}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={160}
        value={draft}
        // Text typed during a save would not be what was saved.
        readOnly={state === "saving"}
        onChange={(event) => {
          setDraft(event.target.value);
          if (state === "failed") setState("editing");
        }}
        onBlur={() => {
          if (state !== "failed") void save();
        }}
        onKeyDown={(event) => {
          // The rail row and header must not act on keys meant for the field.
          event.stopPropagation();
          if (isImeKey(event)) return;
          if (event.key === "Enter") {
            event.preventDefault();
            void save(true);
          } else if (event.key === "Escape") {
            event.preventDefault();
            if (state !== "saving") close();
          }
        }}
      />
      {state === "failed" ? (
        <span
          className="ah-name-problem"
          role="status"
          data-testid="conversation-name-problem"
        >
          {reason ? sentences(reason, txt.nameEscape) : txt.nameNotSaved}
        </span>
      ) : null}
    </span>
  );
}

```
