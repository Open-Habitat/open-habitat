# app/WorkspaceSettingRows.tsx

Generated from web/src/app/WorkspaceSettingRows.tsx; do not edit.

```tsx
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { Icon } from "../components/Icon";
import { isImeKey } from "../components/ime";
import { SoundPicker } from "../components/WorkspaceStrip";
import { useText } from "../i18n";
import { attentionSoundText } from "../text/attentionSound";
import type { SoundId, SoundLength } from "./soundSynth";

/** Nimi edited in place inside Asetukset: the row becomes the field.
 * Enter and focus leaving save, Esc cancels, and focus returns to the row. */
export function WorkspaceNameRow({
  name,
  folder,
  onRename,
}: {
  name: string;
  folder: string;
  onRename?: (display: string) => void;
}) {
  const t = useText(attentionSoundText);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  useLayoutEffect(() => {
    if (editing) {
      done.current = false;
      input.current?.select();
    } else if (done.current) {
      button.current?.focus();
    }
  }, [editing]);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    const value = (input.current?.value ?? draft).trim();
    if (save && onRename && value !== name) onRename(value);
    setEditing(false);
  };
  if (editing)
    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: focus leaving the field and its buttons saves, as a rename in a file manager does
      <form
        className="cw-name-form"
        data-testid="strip-name"
        data-editing=""
        onSubmit={(event) => {
          event.preventDefault();
          finish(true);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node))
            finish(true);
        }}
      >
        <span className="cw-name-label">
          <Icon name="pencil" />
          <label htmlFor="ws-name-input" aria-label={t.nameField}>
            {t.stripName}
          </label>
          <span className="cw-name-actions">
            <button
              type="button"
              className="cw-name-action"
              data-testid="strip-name-cancel"
              aria-label={t.cancel}
              title={t.cancel}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => finish(false)}
            >
              <Icon name="cross" />
            </button>
            <button
              type="submit"
              className="cw-name-action"
              data-testid="strip-name-save"
              aria-label={t.save}
              title={t.save}
              onMouseDown={(event) => event.preventDefault()}
            >
              <Icon name="check" />
            </button>
          </span>
        </span>
        <input
          id="ws-name-input"
          ref={input}
          className="cw-name-input"
          data-testid="strip-name-input"
          value={draft}
          aria-describedby="ws-name-hint"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isImeKey(event)) {
              event.preventDefault();
              event.stopPropagation();
              finish(false);
            }
          }}
        />
        <span id="ws-name-hint" className="ah-visually-hidden">
          {t.nameHint(folder)}
        </span>
      </form>
    );
  return (
    <button
      ref={button}
      type="button"
      className="cw-open"
      data-testid="strip-name"
      aria-label={t.nameLabel(name)}
      disabled={!onRename}
      onClick={() => {
        setDraft(name);
        setEditing(true);
      }}
    >
      <span className="cw-mark">
        <Icon name="pencil" />
      </span>
      <span className="cw-title">{t.stripName}</span>
      <small data-testid="strip-name-value">{name}</small>
    </button>
  );
}

/** The workspace's own attention sound, chosen in the sound picker. */
export function WorkspaceSoundRow({
  workspaceId,
  sound,
  ownSound,
  defaultSound,
  length,
  enabled,
  onChoose,
  onPreview,
}: {
  workspaceId: string;
  sound: SoundId;
  ownSound?: SoundId;
  defaultSound: SoundId;
  length: SoundLength;
  enabled: boolean;
  onChoose?: (id: SoundId | null) => void;
  onPreview: (id: SoundId, where: string) => void;
}) {
  const t = useText(attentionSoundText);
  const [open, setOpen] = useState(false);
  const where = `strip-${workspaceId}`;
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Button
        className="cw-open"
        data-testid="strip-sound"
        data-own={ownSound ? "" : undefined}
        aria-label={t.soundLabel(t.sounds[sound][0], !!ownSound)}
        isDisabled={!onChoose}
      >
        <span className="cw-mark">
          <Icon name="music" />
        </span>
        <span className="cw-title">{t.stripSound}</span>
        <small data-testid="strip-sound-value">{t.sounds[sound][0]}</small>
      </Button>
      <Popover
        placement="bottom end"
        offset={6}
        className="ah-popover ws-popover"
      >
        <Dialog
          className="ws-dialog"
          aria-label={t.pickerTitle}
          data-testid="strip-sound-dialog"
        >
          {({ close }) => (
            <SoundPicker
              where={where}
              own={ownSound}
              defaultSound={defaultSound}
              length={length}
              enabled={enabled}
              onChoose={(id) => onChoose?.(id)}
              onPreview={onPreview}
              close={close}
            />
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

export function SettingsRow({
  children,
  testId,
}: {
  children: ReactNode;
  testId?: string;
}) {
  return (
    <li className="cw-line" data-testid={testId}>
      <div className="cw-row">{children}</div>
    </li>
  );
}

```
