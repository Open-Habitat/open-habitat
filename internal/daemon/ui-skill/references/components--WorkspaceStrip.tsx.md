# components/WorkspaceStrip.tsx

Generated from web/src/components/WorkspaceStrip.tsx; do not edit.

```tsx
import {
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Popover,
} from "react-aria-components";
import { usePlaying, usePlayingAt } from "../app/attentionSound";
import { type SoundId, type SoundLength, soundIds } from "../app/soundSynth";
import { useText } from "../i18n";
import { attentionSoundText } from "../text/attentionSound";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { SoundEmblem } from "./SoundEmblem";
import { Surface } from "./Surface";
import "./WorkspaceStrip.css";
import { isImeKey } from "./ime";

export type IconFrom = "derived" | "letters" | "emoji" | "logo";
type Choice = SoundId | "default";
const choices: Choice[] = ["default", ...soundIds];

/** The sound picker: a press chooses and plays, ▶ listens without choosing.
 * No times on the cards (Jari 21.11.2026). */
function SoundPicker({
  where,
  own,
  defaultSound,
  length,
  enabled,
  onChoose,
  onPreview,
  close,
}: {
  where: string;
  own?: SoundId;
  defaultSound: SoundId;
  length: SoundLength;
  enabled: boolean;
  onChoose: (id: SoundId | null) => void;
  onPreview: (id: SoundId, where: string) => void;
  close: () => void;
}) {
  const t = useText(attentionSoundText);
  const value: Choice = own ?? "default";
  const soundOf = (c: Choice) => (c === "default" ? defaultSound : c);
  const nowAt = usePlayingAt(`${where}-picker`);
  const playingChoice = usePlayingAt(`${where}-picker-default`)
    ? "default"
    : nowAt;
  const choose = (c: Choice) => {
    onPreview(
      soundOf(c),
      c === "default" ? `${where}-picker-default` : `${where}-picker`,
    );
    if (c !== value) onChoose(c === "default" ? null : c);
  };
  const onKey = (event: KeyboardEvent) => {
    if ((event.target as HTMLElement).getAttribute("role") !== "radio") return;
    const step = (
      { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<
        string,
        number
      >
    )[event.key];
    const i = choices.indexOf(value);
    const next = step
      ? (i + step + choices.length) % choices.length
      : event.key === "Home"
        ? 0
        : event.key === "End"
          ? choices.length - 1
          : -1;
    if (next < 0) return;
    event.preventDefault();
    event.stopPropagation();
    const c = choices[next];
    choose(c);
    const root = event.currentTarget;
    requestAnimationFrame(() =>
      root
        .querySelector<HTMLElement>(`[data-testid="strip-sound-pick-${c}"]`)
        ?.focus(),
    );
  };
  const state = (c: Choice) =>
    playingChoice === c ? (
      <span className="ws-pick-state" data-state="playing">
        <Icon name="music" />
        {t.playing}
      </span>
    ) : value === c ? (
      <span className="ws-pick-state" data-state="selected">
        <Icon name="check" />
        {t.selected}
      </span>
    ) : null;
  const preview = (c: Choice, label: string) => (
    <button
      type="button"
      className="ws-preview"
      data-testid={`strip-sound-preview-${c}`}
      aria-label={t.preview(label)}
      title={t.preview(label)}
      data-playing={playingChoice === c || undefined}
      onClick={() =>
        onPreview(
          soundOf(c),
          c === "default" ? `${where}-picker-default` : `${where}-picker`,
        )
      }
    >
      <Icon name="run" />
    </button>
  );
  const defaultName = t.sounds[defaultSound][0];
  return (
    <div className="ws-picker" data-testid="strip-sound-picker">
      <header className="ws-picker-top">
        <Heading slot="title" level={2}>
          <Icon name="music" />
          {t.pickerTitle}
        </Heading>
        <ControlButton
          size="inline"
          variant="quiet"
          aria-label={t.close}
          onPress={close}
          data-testid="strip-sound-close"
        >
          <Icon name="cross" />
        </ControlButton>
      </header>
      <p className="ws-picker-help">{t.pickerHelp}</p>
      {!enabled ? (
        <p className="ws-picker-note" data-testid="strip-sound-off">
          <Icon name="slash" />
          {t.offNote}
        </p>
      ) : null}
      <div
        role="radiogroup"
        aria-label={t.pickerTitle}
        className="ws-options"
        onKeyDown={onKey}
      >
        <Surface
          size="small"
          pad="none"
          className="ws-default-row"
          state={value === "default" ? "selected" : undefined}
          data-checked={value === "default" || undefined}
        >
          {/* biome-ignore lint/a11y/useSemanticElements: a card that plays and chooses, with a separate listen button beside it; a native radio input cannot hold either */}
          <button
            type="button"
            role="radio"
            aria-checked={value === "default"}
            tabIndex={value === "default" ? 0 : -1}
            className="ws-default"
            data-testid="strip-sound-pick-default"
            onClick={() => choose("default")}
          >
            <PickerEmblem
              id={defaultSound}
              where={`${where}-picker-default`}
              size="small"
            />
            <span className="ws-default-text">
              <b>{t.pickerDefault}</b>
              <small>{t.pickerDefaultDetail(defaultName)}</small>
            </span>
            <span className="ws-default-state">{state("default")}</span>
          </button>
          {preview("default", `${t.pickerDefault} (${defaultName})`)}
        </Surface>
        <div className="ws-grid">
          {soundIds.map((id) => {
            const [name, desc] = t.sounds[id];
            return (
              <Surface
                size="small"
                pad="none"
                key={id}
                className="ws-card"
                state={value === id ? "selected" : undefined}
                data-checked={value === id || undefined}
              >
                {/* biome-ignore lint/a11y/useSemanticElements: a card that plays and chooses, with a separate listen button beside it; a native radio input cannot hold either */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={value === id}
                  tabIndex={value === id ? 0 : -1}
                  aria-label={t.tileLabel(name, desc)}
                  className="ws-tile"
                  data-testid={`strip-sound-pick-${id}`}
                  onClick={() => choose(id)}
                >
                  <PickerEmblem
                    id={id}
                    where={`${where}-picker`}
                    size="strip"
                  />
                  <span className="ws-tile-name">{name}</span>
                  <span className="ws-tile-foot">{state(id)}</span>
                </button>
                {preview(id, name)}
              </Surface>
            );
          })}
        </div>
      </div>
      <footer className="ws-picker-foot">
        <p>
          <Icon name="music" />
          <span>{t.lengthNote[length]}</span>
        </p>
        <ControlButton
          size="row"
          variant="primary"
          onPress={close}
          data-testid="strip-sound-done"
        >
          {t.done}
        </ControlButton>
      </footer>
    </div>
  );
}

function PickerEmblem({
  id,
  where,
  size,
}: {
  id: SoundId;
  where: string;
  size: "strip" | "small";
}) {
  return <SoundEmblem id={id} play={usePlaying(id, where)} size={size} />;
}

/** Gives a heading that does not fit beside the tiles its own row, measured
 * from the space the strip has rather than from a character count. The
 * decision is made at the bar's own width, so a longer translation or a
 * narrower container moves the heading without changing what fits. */
function useTitleRow() {
  const strip = useRef<HTMLElement>(null);
  const [titleRow, setTitleRow] = useState(false);
  useLayoutEffect(() => {
    const root = strip.current;
    if (!root) return;
    let scheduled = 0;
    let measuring = false;
    const measure = () => {
      if (measuring || !root.isConnected) return;
      const container = root.closest(".ah-workspace-page");
      if (
        !(container instanceof HTMLElement) ||
        !(container.getBoundingClientRect().width >= 761)
      ) {
        setTitleRow(false);
        return;
      }
      const heading = root.querySelector<HTMLElement>(".ws-header-name");
      const nameEl = heading?.querySelector<HTMLElement>(".ws-name:not(input)");
      if (!heading || !nameEl) return;
      measuring = true;
      const undo: (() => void)[] = [];
      const set = (element: HTMLElement, property: string, value: string) => {
        const old = element.style.getPropertyValue(property);
        const priority = element.style.getPropertyPriority(property);
        element.style.setProperty(property, value);
        undo.push(() => {
          if (old) element.style.setProperty(property, old, priority);
          else element.style.removeProperty(property);
        });
      };
      let needed = 0;
      try {
        set(nameEl, "white-space", "nowrap");
        set(nameEl, "width", "max-content");
        set(nameEl, "max-width", "none");
        set(nameEl, "overflow", "visible");
        needed = Math.max(needed, nameEl.getBoundingClientRect().width);
        const path = heading.querySelector<HTMLElement>(".ws-heading-path");
        if (path) {
          let pathNeeded = 0;
          const code = path.querySelector<HTMLElement>("code");
          if (code) {
            set(code, "white-space", "nowrap");
            set(code, "width", "max-content");
            set(code, "min-width", "0");
            set(code, "flex", "none");
            pathNeeded = code.getBoundingClientRect().width;
          }
          const copy = path.querySelector<HTMLElement>(".ah-button");
          if (copy) {
            const gap = parseFloat(getComputedStyle(path).columnGap) || 0;
            pathNeeded += gap + copy.getBoundingClientRect().width;
          }
          needed = Math.max(needed, pathNeeded);
        }
        const label = heading.querySelector<HTMLElement>(".ws-label");
        if (label) {
          set(label, "white-space", "nowrap");
          set(label, "width", "max-content");
          needed = Math.max(needed, label.getBoundingClientRect().width);
        }
      } finally {
        for (const back of undo.reverse()) back();
        measuring = false;
      }
      const headingStyle = getComputedStyle(heading);
      const chrome = [
        "paddingLeft",
        "paddingRight",
        "borderLeftWidth",
        "borderRightWidth",
      ]
        .map((key) => parseFloat(headingStyle.getPropertyValue(key)) || 0)
        .reduce((sum, value) => sum + value, 0);
      const stripStyle = getComputedStyle(root);
      const gap =
        parseFloat(stripStyle.columnGap) || parseFloat(stripStyle.gap) || 0;
      let others = 0;
      let count = 0;
      for (const child of Array.from(root.children)) {
        if (child === heading || !(child instanceof HTMLElement)) continue;
        const box = child.getBoundingClientRect();
        if (box.width <= 0) continue;
        others += box.width;
        count++;
      }
      const available =
        root.getBoundingClientRect().width - others - gap * count;
      setTitleRow(needed + chrome > available + 0.5);
    };
    const schedule = () => {
      if (typeof requestAnimationFrame === "function") {
        cancelAnimationFrame(scheduled);
        scheduled = requestAnimationFrame(measure);
      } else measure();
    };
    measure();
    const container = root.closest(".ah-workspace-page");
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(schedule);
    observer?.observe(root);
    if (container instanceof HTMLElement) observer?.observe(container);
    const observed = new Set<Element>();
    const observeChildren = () => {
      if (!observer) return;
      for (const child of Array.from(root.children))
        if (!observed.has(child)) {
          observed.add(child);
          observer.observe(child);
        }
    };
    observeChildren();
    const mutations =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver(() => {
            observeChildren();
            schedule();
          });
    mutations?.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    let live = true;
    document.fonts?.ready
      .then(() => {
        if (live) schedule();
      })
      .catch(() => {});
    window.addEventListener("resize", schedule);
    return () => {
      live = false;
      cancelAnimationFrame(scheduled);
      observer?.disconnect();
      mutations?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return { strip, titleRow };
}

/** Nimi edited in place (B Paikallaan, Jari 21.11.2026): the box becomes
 * the field. Enter and a click elsewhere save, Esc cancels, and focus
 * returns to Nimi. An empty name brings back the folder's name. */
function NameBox({
  name,
  folder,
  onRename,
  headingPath,
}: {
  name: string;
  folder: string;
  onRename?: (display: string) => void;
  headingPath: ReactNode;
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
  const display = (
    <Button
      ref={button}
      className="ws-heading-button"
      data-testid="strip-name"
      aria-label={t.nameLabel(name)}
      isDisabled={!onRename}
      onPress={() => {
        setDraft(name);
        setEditing(true);
      }}
    >
      <span className="ws-box">
        <span className="ws-name" title={name} data-testid="strip-name-value">
          {name}
        </span>
      </span>
    </Button>
  );
  const editor = (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: focus leaving the field and its buttons saves, as a rename in a file manager does
    <form
      className="ws-name-form"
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
      <span className="ws-label">
        <Icon name="pencil" />
        <label htmlFor="ws-name-input" aria-label={t.nameField}>
          {t.stripName}
        </label>
        <span className="ws-inline-actions">
          <button
            type="button"
            className="ws-inline-button"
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
            className="ws-inline-button"
            data-testid="strip-name-save"
            aria-label={t.save}
            title={t.save}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Icon name="check" />
          </button>
        </span>
      </span>
      <span className="ws-box">
        <input
          id="ws-name-input"
          ref={input}
          className="ws-name ws-name-input"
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
      </span>
      <span id="ws-name-hint" className="ah-visually-hidden">
        {t.nameHint(folder)}
      </span>
    </form>
  );
  return (
    <div
      className="ws-item ws-flat ws-header-name"
      data-editing={editing || undefined}
    >
      {editing ? (
        editor
      ) : (
        <span className="ws-label">
          <Icon name="pencil" />
          {t.stripName}
        </span>
      )}
      <h1
        data-testid="workspace-title"
        tabIndex={-1}
        className={editing ? "ah-visually-hidden" : undefined}
      >
        {editing ? name : display}
      </h1>
      {headingPath}
    </div>
  );
}

/** The workspace header keeps icon, name and sound editing together.
 * Button sizes follow their kind, not their value, so choices move nothing. */
export function WorkspaceStrip({
  workspaceId,
  icon,
  iconFrom,
  name,
  folder,
  onRename,
  sound,
  ownSound,
  defaultSound,
  length,
  enabled,
  onChooseSound,
  onPreview,
  headingPath,
  modelTile,
  actions,
}: {
  modelTile?: ReactNode;
  headingPath: ReactNode;
  actions: ReactNode;
  workspaceId: string;
  /** The real icon editor, its trigger stretched over the square. */
  icon?: ReactNode;
  iconFrom?: IconFrom;
  name: string;
  /** The folder as shown under the heading, which a rename keeps. */
  folder: string;
  onRename?: (display: string) => void;
  sound: SoundId;
  ownSound?: SoundId;
  defaultSound: SoundId;
  length: SoundLength;
  enabled: boolean;
  onChooseSound?: (id: SoundId | null) => void;
  onPreview: (id: SoundId, where: string) => void;
}) {
  const t = useText(attentionSoundText);
  const where = `strip-${workspaceId}`;
  const play = usePlaying(sound, where);
  const [open, setOpen] = useState(false);
  const { strip, titleRow } = useTitleRow();
  return (
    <section
      ref={strip}
      className="ws-strip ws-header-c2a"
      data-testid="workspace-strip"
      data-title-row={titleRow ? "" : undefined}
      aria-label={t.strip}
    >
      {icon ? (
        <div
          className="ws-item ws-square ws-icon-square"
          data-testid="strip-icon"
          data-icon-from={iconFrom}
        >
          <span className="ws-label">
            <Icon name="image" />
            {t.stripIcon}
          </span>
          <span className="ws-box">{icon}</span>
          <span className="ws-value">
            {iconFrom ? t.iconFrom[iconFrom] : ""}
          </span>
        </div>
      ) : null}
      <NameBox
        name={name}
        folder={folder}
        onRename={onRename}
        headingPath={headingPath}
      />
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <Button
          className="ws-item ws-square"
          data-testid="strip-sound"
          data-own={ownSound ? "" : undefined}
          aria-label={t.soundLabel(t.sounds[sound][0], !!ownSound)}
          isDisabled={!onChooseSound}
        >
          <span className="ws-label">
            <Icon name="music" />
            {t.stripSound}
          </span>
          <span className="ws-box">
            <SoundEmblem id={sound} play={play} size="strip" />
          </span>
          <span className="ws-value" data-testid="strip-sound-value">
            <span className="ws-value-name">{t.sounds[sound][0]}</span>
          </span>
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
                onChoose={(id) => onChooseSound?.(id)}
                onPreview={onPreview}
                close={close}
              />
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>
      {modelTile}
      {actions}
    </section>
  );
}

```
