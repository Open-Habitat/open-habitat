# components/composer/Dictation.tsx

Generated from web/src/components/composer/Dictation.tsx; do not edit.

```tsx
import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AudioInput,
  browserDictationDeps,
  Dictation,
  type DictationDeps,
  type DictationView,
  holdPageAudio,
  stopAtMs,
  warnAtMs,
} from "../../app/dictation";
import { mintSpeechSession, type SpeechFailure } from "../../app/speech";
import { liveText, useLanguage, useText } from "../../i18n";
import { listComma } from "../../i18n/facts";
import { dictationText } from "../../text/dictation";
import { Icon } from "../Icon";
import { isImeKey } from "../ime";
import { TooltipButton } from "../QuickTooltip";
import {
  ServiceFailureRow,
  type ServiceFailureStatus,
} from "../ServiceFailureRow";
import {
  type DictationShortcut,
  dictationShortcutFor,
  type KeyboardLayout,
  readKeyboardLayout,
} from "./dictationShortcut";

/** What the composer needs for speech input. Without it there is no mic. */
export type ComposerSpeech = {
  /** Opens Asetukset › Sanelu, where the person's Soniox key is kept. */
  onOpenSettings: () => void;
  /** The browser's microphone, socket and clock; stories replace them. */
  deps?: DictationDeps;
};

const holdMs = 500;

/** Quiet Web Audio tones; reduced motion does not disable an audible cue. */
function playDictationCue(
  context: AudioContext | null,
  warning: NonNullable<DictationView["warning"]>,
) {
  if (context?.state !== "running") return;
  try {
    const notes =
      warning === "minute"
        ? [660]
        : warning === "ten-seconds"
          ? [660, 660]
          : [784, 523];
    for (const [i, frequency] of notes.entries()) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = context.currentTime + i * 0.24;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.16, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      oscillator.connect(gain).connect(context.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(at);
      oscillator.stop(at + 0.22);
    }
  } catch {
    /* Audio output is optional, never a reason to lose dictation. */
  }
}

const txt = liveText(dictationText);
type Text = typeof dictationText.fi;

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

/** The dictation shortcut, named after the key the layout has left of 1
 * once the browser has said what that is. */
export function useDictationShortcut(): DictationShortcut {
  const [layout, setLayout] = useState<KeyboardLayout | null>(null);
  useEffect(() => {
    let live = true;
    void readKeyboardLayout().then((read) => {
      if (live) setLayout(read);
    });
    return () => {
      live = false;
    };
  }, []);
  // The Mac's alternative is named in the interface's language.
  const language = useLanguage();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the language renames the alternative.
  return useMemo(
    () => dictationShortcutFor({ mac: isMac, layout }),
    [layout, language],
  );
}

/** "Enter, Esc tai ⌘§": a list of keys the way the hint reads it. */
function either(keys: string[]) {
  return keys.length < 2
    ? (keys[0] ?? "")
    : txt.or(keys.slice(0, -1).join(listComma()), keys.at(-1) ?? "");
}

/** Where a dictation writes: the selection it replaces or the caret. */
export type Caret = [start: number, end: number];

/** The field split at the caret; the dictated text goes between. */
function aroundCaret(text: string, caret: Caret | undefined) {
  const end = Math.min(caret?.[1] ?? text.length, text.length);
  const start = Math.min(caret?.[0] ?? end, end);
  const before = text.slice(0, start);
  return {
    // A word said after one written is a word of its own.
    before: before && !/\s$/.test(before) ? `${before} ` : before,
    after: text.slice(end),
  };
}

/** What follows is apart from what was said, unless it is punctuation. */
function gap(said: string, after: string) {
  return said && after && !/\s$/.test(said) && !/^[\s.,;:!?)\]}»”]/.test(after)
    ? " "
    : "";
}

/** The field once the dictated text is in, and the caret right after it. */
function dictatedInto(around: { before: string; after: string }, said: string) {
  const { before, after } = around;
  return {
    text: `${before}${said}${gap(said, after)}${after}`,
    caret: before.length + said.length,
  };
}

function mmss(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Its words are read when it shows, in the language of that moment. */
export type DictationNotice = {
  id: SpeechFailure | "ceiling" | "dropped";
  tone: "info" | "danger" | "success";
  /** Why a dropped dictation was cut off. */
  failure?: SpeechFailure;
  /** How far a dropped dictation got. */
  elapsedMs?: number;
  actions: ("settings" | "retry" | "resume" | "console")[];
};

/** Where a Soniox account's balance and budgets are managed. */
const sonioxConsole = "https://console.soniox.com";

/** A notice's title and its text, which is omitted when the title and the
 * action already say it all. */
function noticeWords(
  n: DictationNotice,
  t: Text,
): { title: string; text?: string } {
  switch (n.id) {
    case "ceiling":
      return { title: t.ceilingTitle, text: t.ceilingText };
    case "dropped":
      return {
        title:
          n.failure === "speech_key_rejected"
            ? t.droppedKey
            : n.failure === "speech_limit_reached"
              ? t.droppedLimit
              : n.failure === "speech_out_of_credit"
                ? t.droppedCredit
                : t.droppedConnection,
        text: t.droppedText(mmss(n.elapsedMs ?? 0)),
      };
    case "speech_key_missing":
      return { title: t.keyMissing };
    case "microphone_denied":
      return { title: t.micDenied, text: t.micDeniedText };
    case "speech_key_rejected":
      return { title: t.keyRejected, text: t.keyRejectedText };
    case "speech_limit_reached":
      return { title: t.limitReached, text: t.limitReachedText };
    case "speech_out_of_credit":
      return { title: t.outOfCredit, text: t.outOfCreditText };
    case "unsupported":
      return { title: t.unsupported, text: t.unsupportedText };
    default:
      return { title: t.unavailable, text: t.unavailableText };
  }
}

function noticeFor(view: DictationView): DictationNotice | null {
  if (
    view.phase !== "idle" ||
    !view.ended ||
    view.ended === "stopped" ||
    view.ended === "cancelled"
  )
    return null;
  if (view.ended === "ceiling")
    return {
      id: "ceiling",
      tone: "success",
      actions: ["resume"],
    };
  if (view.ended === "dropped")
    return {
      id: "dropped",
      tone: "danger",
      failure: view.failure,
      elapsedMs: view.elapsedMs,
      actions:
        view.failure === "speech_out_of_credit"
          ? ["console", "resume"]
          : ["resume"],
    };
  switch (view.failure) {
    case "speech_key_missing":
      return {
        id: view.failure,
        tone: "info",
        actions: ["settings"],
      };
    case "microphone_denied":
      return {
        id: view.failure,
        tone: "danger",
        actions: ["retry"],
      };
    case "speech_key_rejected":
      return {
        id: view.failure,
        tone: "danger",
        actions: ["settings"],
      };
    case "speech_limit_reached":
      return {
        id: view.failure,
        tone: "danger",
        actions: ["retry", "settings"],
      };
    case "speech_out_of_credit":
      return {
        id: view.failure,
        tone: "danger",
        actions: ["console", "retry"],
      };
    case "unsupported":
      return {
        id: view.failure,
        tone: "danger",
        actions: [],
      };
    default:
      // An account without credit can look like this too: Soniox still
      // mints its keys, and not every refusal says why.
      return {
        id: "speech_unavailable",
        tone: "danger",
        actions: ["retry", "console"],
      };
  }
}

type MousePress = "down" | "released" | null;

function keepsEnter(
  target: Element,
  box: HTMLElement,
  focusAtStart: Element | null,
) {
  const own = box.contains(target);
  if (own && target.closest(".ah-dictation-finish")) return false;
  if (
    target.closest(
      'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], .ah-terminal-surface, .sb-viewer',
    )
  )
    return true;
  // The live text and the textarea hidden behind it belong to this dictation.
  if (
    own &&
    (target.closest(".ah-dictation-live") || target.matches("textarea[hidden]"))
  )
    return false;
  if (
    (target instanceof HTMLElement && target.isContentEditable) ||
    target.closest(`a[href], input, textarea, select, summary,
      [role="link"], [role="textbox"], [role="searchbox"], [role="combobox"],
      [role="listbox"], [role="option"], [role="menuitem"],
      [role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"],
      [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [role="spinbutton"]`)
  )
    return true;
  // A button where focus happened to rest before the dictation isn't a
  // choice to activate it. Once focus moves, even back, it owns Enter again.
  return target !== focusAtStart && !!target.closest('button, [role="button"]');
}

/** One dictation for the composer: the engine, the text around the caret it
 * started from, and the press that may be a hold. onEnd receives the
 * field's new text and the caret after the dictated words once a dictation
 * that heard something ends. */
export function useDictation(
  speech: ComposerSpeech | undefined,
  csrf: string | undefined,
  onEnd: (text: string, caret: number) => void,
  /** The field's box, which holds this dictation's controls. */
  scope: RefObject<HTMLElement | null>,
) {
  const [view, setView] = useState<DictationView | null>(null);
  const [notice, setNotice] = useState<DictationNotice | null>(null);
  const [holding, setHolding] = useState(false);
  const [mousePress, setMousePress] = useState<MousePress>(null);
  const focusAtStart = useRef<Element | null>(null);
  const engine = useRef<Dictation | null>(null);
  const audio = useRef<AudioInput | null>(null);
  const around = useRef({ before: "", after: "" });
  const ending = useRef(onEnd);
  ending.current = onEnd;
  const hold = useRef<{ at: number; timer: number } | null>(null);
  const deps = speech?.deps;
  const enabled = !!speech && !!csrf;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new session or microphone makes a new engine.
  useEffect(() => {
    if (!speech || !csrf) return;
    let warning: DictationView["warning"];
    const [input, release] = holdPageAudio();
    audio.current = input;
    const d = new Dictation(
      deps ??
        browserDictationDeps(
          (signal) => mintSpeechSession(csrf, signal),
          input,
        ),
      (next) => {
        if (next.warning && next.warning !== warning)
          playDictationCue(input.output, next.warning);
        else if (next.ended === "dropped")
          playDictationCue(input.output, "limit");
        warning = next.warning;
        setView(next);
        if (next.phase === "idle" && next.ended) {
          if (next.final) {
            const done = dictatedInto(around.current, next.final);
            ending.current(done.text, done.caret);
          }
          setNotice(noticeFor(next));
        }
      },
    );
    engine.current = d;
    // Ready before the first press, without the microphone, so the press
    // waits only for the microphone to open.
    const unwarm = input.warmSoon();
    return () => {
      unwarm();
      d.dispose();
      release();
      audio.current = null;
      engine.current = null;
      setView(null);
    };
  }, [csrf, deps, !!speech]);
  const active = !!view && view.phase !== "idle";
  const start = useCallback((text: string, caret?: Caret, mouse = false) => {
    const d = engine.current;
    if (!d || d.active) return;
    // The engine asks for the microphone before anything else the press
    // does; the rest follows.
    void d.start();
    // Unlock audio on the user's gesture, not after the microphone's
    // prompt or an hour later; the engine's own deps have done it already.
    // Cues go through the page's audio destination, so browser tab muting
    // applies.
    audio.current?.ready();
    // Dictation writes at the caret, or in place of the selection.
    around.current = aroundCaret(text, caret);
    focusAtStart.current = document.activeElement;
    setMousePress(mouse ? "down" : null);
    setNotice(null);
  }, []);
  /** Ends the dictation and resolves with the field's whole text. */
  const stop = useCallback(async () => {
    const d = engine.current;
    if (!d?.active) return null;
    const final = await d.stop();
    return final ? dictatedInto(around.current, final).text : null;
  }, []);
  const refocus = useRef(false);
  /** Ends the dictation and keeps nothing of it in the field, which stays
   * as it was. */
  const cancel = useCallback(() => {
    const d = engine.current;
    if (!d?.active) return;
    refocus.current = true;
    d.cancel();
  }, []);
  // Back to the field, which the dictation hid or left read-only, once it
  // shows again: a frame could run before that render and find it hidden.
  useLayoutEffect(() => {
    if (active || !refocus.current) return;
    refocus.current = false;
    const box = scope.current;
    if (!box || box.closest("[hidden], [inert]")) return;
    (box.querySelector("textarea") ?? box.querySelector("input"))?.focus({
      preventScroll: true,
    });
  }, [active, scope]);
  useEffect(() => {
    if (!enabled) return;
    let finishingWithEnter = false;
    const releaseEnter = (event: KeyboardEvent) => {
      if (event.key === "Enter") finishingWithEnter = false;
    };
    const focusMoved = () => {
      focusAtStart.current = null;
    };
    const onKey = (event: KeyboardEvent) => {
      if (isImeKey(event) || event.defaultPrevented) return;
      const d = engine.current;
      const box = scope.current;
      if (!box || box.closest("[hidden], [inert]")) return;
      if (event.key === "Escape" && d?.active) {
        event.preventDefault();
        if (d.view.phase !== "finishing") cancel();
        return;
      }
      if (event.key !== "Enter") return;
      // The field may already be back when the held key repeats. Only a
      // fresh Enter may reach its send handler.
      if (finishingWithEnter && event.repeat) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      finishingWithEnter = false;
      if (!d?.active || event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.target instanceof Element &&
        keepsEnter(event.target, box, focusAtStart.current)
      )
        return;
      // Take Enter before the field can send or a stale button can click.
      event.preventDefault();
      event.stopPropagation();
      finishingWithEnter = true;
      refocus.current = true;
      void d.stop();
    };
    document.addEventListener("focusin", focusMoved, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("keyup", releaseEnter, true);
    return () => {
      document.removeEventListener("focusin", focusMoved, true);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("keyup", releaseEnter, true);
    };
  }, [cancel, enabled, scope]);
  /** The mic's press: a tap starts, a hold of over half a second ends the
   * dictation when it is let go. */
  const press = useCallback(
    (text: string, caret: Caret, mouse: boolean) => {
      start(text, caret, mouse);
      const at = Date.now();
      const timer = window.setTimeout(() => setHolding(true), holdMs);
      hold.current = { at, timer };
      const release = (event: PointerEvent) => {
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
        const h = hold.current;
        hold.current = null;
        if (!h) return;
        window.clearTimeout(h.timer);
        setHolding(false);
        const held = Date.now() - h.at > holdMs;
        if (mouse)
          setMousePress(
            !held && event.type === "pointerup" ? "released" : null,
          );
        if (held) void engine.current?.stop();
      };
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    },
    [start],
  );
  return {
    view,
    active,
    holding,
    mousePress,
    before: around.current.before,
    after: around.current.after,
    notice,
    dismiss: () => setNotice(null),
    start,
    press,
    stop,
    cancel,
  };
}

export type DictationState = ReturnType<typeof useDictation>;

/** Sanele at rest: a tap starts, a hold talks until it is let go. It has
 * no hover help, which covered the text being written; its name and
 * aria-keyshortcuts carry it also as an icon (useRowFit). */
function MicButton({
  dictation,
  text,
  caret,
  disabled,
  shortcut,
}: {
  dictation: DictationState;
  text: string;
  caret: () => Caret;
  disabled: boolean;
  shortcut: DictationShortcut;
}) {
  const t = useText(dictationText);
  const pressed = useRef(false);
  return (
    <button
      type="button"
      data-testid="dictation-mic"
      className="ah-crow-btn ah-dictation-mic"
      aria-label={t.dictate}
      aria-keyshortcuts={shortcut.aria}
      disabled={disabled}
      onPointerDown={(event) => {
        if (event.button !== 0 || disabled) return;
        pressed.current = true;
        dictation.press(text, caret(), event.pointerType === "mouse");
      }}
      onClick={() => {
        // A pointer press already started it; Enter and Space arrive here.
        if (pressed.current) {
          pressed.current = false;
          return;
        }
        dictation.start(text, caret());
      }}
    >
      <Icon name="mic" />
      <span className="ah-crow-lbl">{t.dictate}</span>
    </button>
  );
}

/** The control that replaces the mic is a new element in its place, so the
 * click that ends a tap on the mic never lands on it. Wait out that press
 * before focusing: its default focus can land on the transcript instead. */
function useFocusOnStart(
  active: boolean,
  target: RefObject<HTMLButtonElement | null>,
  mousePress: MousePress = null,
) {
  useEffect(() => {
    if (!active || mousePress === "down") return;
    const at = document.activeElement;
    if (mousePress === "released") {
      target.current?.focus({ preventScroll: true });
    } else if (
      at === document.body ||
      (at instanceof HTMLElement &&
        at.hidden &&
        !!target.current?.closest(".ah-cbox")?.contains(at))
    )
      target.current?.focus();
  }, [active, mousePress, target]);
}

/** What the dictation is doing, in the words of its pill or bar. */
function stateLabel(
  view: DictationView,
  holding: boolean,
  connecting = txt.opening,
) {
  const paused = view.phase === "live" && view.quietMs >= 2000;
  return view.phase === "reconnecting"
    ? txt.reconnecting
    : view.phase === "finishing"
      ? txt.finishing
      : holding
        ? txt.letGo
        : paused
          ? txt.pause(mmss(view.quietMs))
          : view.phase === "connecting"
            ? connecting
            : txt.listening;
}

/** The mic at rest, or a recording pill in its place while dictating: the
 * compact control for a one-line field (the workspace icon's wish), where
 * the composer's bar has no row to cover. */
export function DictationControl({
  dictation,
  text,
  caret,
  disabled,
}: {
  dictation: DictationState;
  text: string;
  /** The field's caret or selection, where the dictation writes. */
  caret: () => Caret;
  disabled: boolean;
}) {
  const t = useText(dictationText);
  const shortcut = useDictationShortcut();
  const pill = useRef<HTMLButtonElement>(null);
  const { view, active, holding } = dictation;
  useFocusOnStart(active, pill);
  if (!active || !view)
    return (
      <MicButton
        dictation={dictation}
        text={text}
        caret={caret}
        disabled={disabled}
        shortcut={shortcut}
      />
    );
  // Listening from the moment the microphone captures: what is said while
  // the stream to Soniox opens is kept, but nothing before the microphone.
  const listening = view.phase === "live";
  const paused = view.phase === "live" && view.quietMs >= 2000;
  const label = stateLabel(view, holding, t.openingShort);
  const bars = [0.55, 0.85, 1, 0.75, 0.6];
  return (
    <button
      key="pill"
      ref={pill}
      type="button"
      data-testid="dictation-stop"
      data-phase={view.phase}
      data-listening={listening}
      className={`ah-dictation-pill${listening ? "" : " busy"}${paused ? " paused" : ""}${holding ? " hold" : ""}`}
      aria-label={t.stopAt(mmss(view.elapsedMs))}
      aria-keyshortcuts={`Enter ${shortcut.aria}`}
      title={t.stopTip(either(["Enter", ...shortcut.labels]))}
      onClick={() => void dictation.stop()}
    >
      <span className="ah-dictation-dot" aria-hidden="true" />
      <span className="ah-dictation-bars" aria-hidden="true">
        {bars.map((weight, i) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed bars.
            key={i}
            style={{
              transform: `scaleY(${Math.max(0.18, Math.min(1, view.level * weight * 1.6)).toFixed(2)})`,
            }}
          />
        ))}
      </span>
      <DictationTime view={view} />
      <span className="ah-dictation-state">{label}</span>
      <span className="ah-dictation-done">
        <Icon name="check" />
        <span>{t.done}</span>
      </span>
    </button>
  );
}

/** Bars in the bar's waveform, newest at the right; a narrow bar shows only
 * the newest. */
const waveBars = 90;
const waveMs = 90;

/** While dictating, the row's
 * left part is one listening bar over the aids, which are not for use
 * meanwhile. Its controls sit at its anchored left end, so when the work
 * controls appear beside it only the waveform shortens. */
export function DictationBar({
  dictation,
  onCancel,
}: {
  dictation: DictationState;
  onCancel: () => void;
}) {
  const t = useText(dictationText);
  const { view, holding } = dictation;
  const listening = view?.phase === "live";
  const level = useRef(0);
  level.current = listening ? (view?.level ?? 0) : 0;
  const [wave, setWave] = useState<number[]>(() => Array(waveBars).fill(0));
  useEffect(() => {
    const timer = window.setInterval(
      () => setWave((w) => [...w.slice(1), level.current]),
      waveMs,
    );
    return () => window.clearInterval(timer);
  }, []);
  if (!view) return null;
  const finishing = view.phase === "finishing";
  const paused = view.phase === "live" && view.quietMs >= 2000;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would put a form group's border and legend inside the composer's row.
    <div
      data-testid="dictation-bar"
      data-phase={view.phase}
      data-listening={listening}
      className={`ah-dictation-bar${listening ? "" : " busy"}${paused ? " paused" : ""}`}
      role="group"
      aria-label={t.dictationAt(mmss(view.elapsedMs))}
    >
      <TooltipButton
        type="button"
        data-testid="dictation-cancel"
        className="ah-dictation-cancel"
        aria-label={t.cancel}
        aria-keyshortcuts="Escape"
        title={t.cancelTip}
        disabled={finishing}
        onClick={onCancel}
      >
        <Icon name="cross" />
      </TooltipButton>
      <span className="ah-dictation-dot" aria-hidden="true" />
      <DictationTime view={view} />
      <span className="ah-dictation-state">{stateLabel(view, holding)}</span>
      <span className="ah-dictation-wave" aria-hidden="true">
        {wave.map((h, i) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed bars.
            key={i}
            style={{
              transform: `scaleY(${Math.max(0.1, Math.min(1, h * 1.4)).toFixed(2)})`,
            }}
          />
        ))}
      </span>
      <span className="ah-dictation-hint" aria-hidden="true">
        <kbd>Enter</kbd>
        {t.doneKey}
      </span>
    </div>
  );
}

/** The slot beside Send: Sanele at rest and Valmis while dictating,
 * one width, so the finger that started the dictation finishes it in the
 * same place. */
export function DictationSlotControl({
  dictation,
  text,
  caret,
  disabled,
}: {
  dictation: DictationState;
  text: string;
  /** The field's caret or selection, where the dictation writes. */
  caret: () => Caret;
  disabled: boolean;
}) {
  const t = useText(dictationText);
  const shortcut = useDictationShortcut();
  const done = useRef<HTMLButtonElement>(null);
  const { view, active } = dictation;
  useFocusOnStart(active, done, dictation.mousePress);
  if (!active || !view)
    return (
      <MicButton
        dictation={dictation}
        text={text}
        caret={caret}
        disabled={disabled}
        shortcut={shortcut}
      />
    );
  const finishing = view.phase === "finishing";
  return (
    <TooltipButton
      ref={done}
      type="button"
      data-testid="dictation-stop"
      data-phase={view.phase}
      className="ah-dictation-finish"
      aria-label={t.finish}
      aria-keyshortcuts={`Enter ${shortcut.aria}`}
      aria-busy={finishing || undefined}
      title={t.finishTip(either(["Enter", ...shortcut.labels]))}
      onClick={() => void dictation.stop()}
    >
      {finishing ? (
        <span className="ah-dictation-spin" aria-hidden="true" />
      ) : (
        <Icon name="check" />
      )}
      <span className="ah-crow-lbl">{t.done}</span>
    </TooltipButton>
  );
}

/** The field while dictating: what was written, with the confirmed text and
 * the still-changing guess dimmed after it at the caret. */
export function DictationLive({ dictation }: { dictation: DictationState }) {
  const t = useText(dictationText);
  const caret = useRef<HTMLSpanElement>(null);
  const view = dictation.view;
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow new words.
  useEffect(() => {
    caret.current?.scrollIntoView?.({ block: "nearest" });
  }, [view?.final, view?.interim]);
  if (!view) return null;
  const empty =
    !dictation.before && !dictation.after && !view.final && !view.interim;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a read-only text box whose guess is styled apart, which a textarea cannot show.
    <div
      data-testid="dictation-live"
      className={`ah-cbox-field ah-dictation-live${empty ? " empty" : ""}`}
      role="textbox"
      tabIndex={0}
      aria-readonly="true"
      aria-multiline="true"
      aria-label={t.dictation}
      data-placeholder={t.speak}
    >
      {dictation.before}
      <span data-testid="dictation-final">{view.final}</span>
      {view.phase !== "finishing" ? (
        <span data-testid="dictation-interim" className="ah-dictation-interim">
          {view.interim}
        </span>
      ) : null}
      <span ref={caret} className="ah-dictation-caret" aria-hidden="true" />
      {gap(`${view.final}${view.interim}`, dictation.after)}
      {dictation.after}
    </div>
  );
}

/** The ticking display is not a live region. Only threshold changes speak. */
function DictationTime({ view }: { view: DictationView }) {
  const t = useText(dictationText);
  if (view.elapsedMs < warnAtMs) return null;
  const left = stopAtMs - view.elapsedMs;
  return (
    <span
      className={`ah-dictation-time countdown${left <= 10_000 ? " urgent" : ""}`}
    >
      {t.remaining(mmss(left))}
    </span>
  );
}

/** Always mounted, including before the first announcement. */
export function DictationCeiling({ view }: { view: DictationView | null }) {
  const t = useText(dictationText);
  if (!view) return null;
  const warning = view.warning;
  const visible =
    view &&
    (view.phase === "live" || view.phase === "reconnecting") &&
    view.elapsedMs >= warnAtMs;
  const left = stopAtMs - (view?.elapsedMs ?? 0);
  return (
    <>
      <span
        className="ah-sr-only"
        role="status"
        aria-atomic="true"
        data-testid="dictation-announcement"
      >
        {warning === "minute"
          ? t.minuteWarning
          : warning === "ten-seconds"
            ? t.secondsWarning
            : warning === "limit"
              ? t.limitWarning
              : ""}
      </span>
      {visible ? (
        <div
          data-testid="dictation-ceiling"
          className={`ah-dictation-note${left <= 10_000 ? " urgent" : ""}`}
        >
          <Icon name="clock" />
          <span>
            <strong>{t.endsIn(mmss(left))}</strong>{" "}
            <span className="ah-dictation-sub">{t.allStays}</span>
          </span>
        </div>
      ) : null}
    </>
  );
}

function dictationFailureStatus(
  n: DictationNotice,
): ServiceFailureStatus | undefined {
  const failure = n.id === "dropped" ? n.failure : n.id;
  if (failure === "speech_key_rejected" || failure === "speech_out_of_credit")
    return "waiting";
  if (
    n.id === "dropped" ||
    failure === "speech_unavailable" ||
    failure === "speech_limit_reached"
  )
    return "info";
}

/** Below the field: whether a dictation can continue and why it stopped. */
export function DictationNoticeView({
  dictation,
  text,
  caret,
  onOpenSettings,
}: {
  dictation: DictationState;
  text: string;
  caret: () => Caret;
  onOpenSettings: () => void;
}) {
  const t = useText(dictationText);
  if (dictation.view?.phase === "reconnecting") {
    return (
      <ServiceFailureRow
        status="handling"
        announce="status"
        data-testid="dictation-reconnecting"
        message={t.reconnectingStream}
      />
    );
  }
  const n = dictation.notice;
  if (!n) return null;
  const labels = t.actions;
  const words = noticeWords(n, t);
  const actions = n.actions.map((action, i) =>
    action === "console" ? (
      <a
        key={action}
        data-testid="dictation-console"
        className={`ah-dictation-act${i === 0 ? " primary" : ""}`}
        href={sonioxConsole}
        target="_blank"
        rel="noopener noreferrer"
        referrerPolicy="no-referrer"
      >
        {labels[action]}
      </a>
    ) : (
      <button
        key={action}
        type="button"
        data-testid={`dictation-${action}`}
        className={`ah-dictation-act${i === 0 ? " primary" : ""}`}
        onClick={() => {
          if (action === "settings") {
            dictation.dismiss();
            onOpenSettings();
          } else dictation.start(text, caret());
        }}
      >
        {labels[action]}
      </button>
    ),
  );
  const dismiss = (
    <button
      type="button"
      data-testid="dictation-dismiss"
      className="ah-dictation-x"
      aria-label={t.closeNotice}
      onClick={dictation.dismiss}
    >
      <Icon name="cross" />
    </button>
  );
  const status = dictationFailureStatus(n);
  if (status)
    return (
      <ServiceFailureRow
        status={status}
        announce="alert"
        data-testid="dictation-notice"
        data-notice={n.id}
        message={words.title}
        detail={words.text}
        action={
          <div className="ah-dictation-notice-acts">
            {actions}
            {dismiss}
          </div>
        }
      />
    );
  return (
    <div
      data-testid="dictation-notice"
      data-notice={n.id}
      className={`ah-dictation-notice ${n.tone}`}
      role={
        n.id === "ceiling"
          ? undefined
          : n.tone === "danger"
            ? "alert"
            : "status"
      }
    >
      <Icon
        name={
          n.tone === "danger"
            ? "warning"
            : n.tone === "success"
              ? "check"
              : "info"
        }
      />
      <div className="ah-dictation-notice-body">
        <strong>{words.title}</strong>
        {words.text ? <p>{words.text}</p> : null}
        {n.actions.length ? (
          <div className="ah-dictation-notice-acts">{actions}</div>
        ) : null}
      </div>
      {dismiss}
    </div>
  );
}

```
