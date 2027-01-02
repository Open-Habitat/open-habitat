# components/WorkspaceStrip.tsx

Generated from web/src/components/WorkspaceStrip.tsx; do not edit.

```tsx
import type { KeyboardEvent } from "react";
import { Heading } from "react-aria-components";
import { usePlaying, usePlayingAt } from "../app/attentionSound";
import { type SoundId, type SoundLength, soundIds } from "../app/soundSynth";
import { useText } from "../i18n";
import { attentionSoundText } from "../text/attentionSound";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { SoundEmblem } from "./SoundEmblem";
import { Surface } from "./Surface";
import "./WorkspaceStrip.css";

type Choice = SoundId | "default";
const choices: Choice[] = ["default", ...soundIds];

/** The sound picker: a press chooses and plays, ▶ listens without choosing.
 * No times on the cards (Jari 21.11.2026). */
export function SoundPicker({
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

```
