# app/BrowserViewer.tsx

Generated from web/src/app/BrowserViewer.tsx; do not edit.

```tsx
import RFB from "@novnc/novnc";
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { ControlButton } from "../components/ControlElements";
import {
  BrowserBar,
  BrowserFrame,
  BrowserPanel,
  BrowserPhoneKeys,
  type FrameToast,
} from "../components/ServerBrowser";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
import {
  agentMidStep,
  charCount,
  copyWindowMs,
  fitsClipboard,
  idleLeft,
  keystrokes,
  keysymOfKey,
  shortcutKeystrokes,
  shortcutLetter,
  shortcutOf,
  usesCommand,
  XK,
} from "./browserInput";
import {
  type BrowserStatus,
  browserSheetIntent,
  browserViewURL,
  setBrowserRelease,
} from "./serverBrowser";

const toastFor = 6000;
// A toast that offers a press (and holds the text it would send) stays a
// little longer, then goes with what it held.
const actionToastFor = 15000;
// A shortcut paste the browser did not turn into a paste event (Safari
// fires none on a canvas) says so after this long.
const pasteFallbackMs = 400;
// Keys typed while a takeover is on its way are replayed, up to this many.
const keyBuffer = 16;
const textModifiers: Record<string, number> = {
  ControlLeft: 0xffe3,
  ControlRight: 0xffe4,
  ShiftLeft: 0xffe1,
  ShiftRight: 0xffe2,
};
const modifierKeys = new Set([
  "Shift",
  "Control",
  "Alt",
  "AltGraph",
  "Meta",
  "OS",
  "CapsLock",
  "Tab",
  "Escape",
]);

/** The live view of the person's server browser in the right-hand panel:
 * noVNC on a WebSocket to the person's daemon through the gateway, inside
 * the bar and the frame that say who drives. The first message proves the
 * session's CSRF token, as for the browser shell; after that the socket is
 * RFB. The picture is the whole remote Chrome window, its tab strip and
 * address bar included.
 *
 * While the agent drives the view is noVNC's view-only mode, which sends no
 * input and no clipboard at all. Clicking or typing on the picture takes
 * control: when the agent is idle the same click or keys reach the page
 * once the host has granted it; when the agent is mid-step the click only
 * asks. While the person drives, ⌘ means Ctrl on the remote Linux browser,
 * their own paste is typed into the page as keystrokes, and a remote copy
 * they asked for comes back to their clipboard. The remote clipboard is
 * used only when they press for it, never as a fallback, and giving control
 * back empties it first, so nothing they pasted outlives their turn there. */
export default function BrowserViewer({
  ref,
  csrf,
  status,
  statusFailed,
  busy,
  preview = false,
  waitingTarget,
  titleRef,
  onTake,
  onGiveBack,
  onDone,
  onClose,
  onClosePopup,
  onStop,
}: {
  ref?: Ref<{ focus: () => void }>;
  csrf: string;
  status: BrowserStatus;
  statusFailed: boolean;
  busy: boolean;
  /** Opened by Show, not by a person taking control in this tab. */
  preview?: boolean;
  waitingTarget?: { window: string };
  titleRef?: Ref<HTMLHeadingElement>;
  onTake: () => Promise<boolean>;
  onGiveBack: () => Promise<boolean>;
  /** After Valmis gave the browser back: close the view, saying whether the
   * remote clipboard was emptied of a paste. */
  onDone: (cleared: boolean) => void;
  onClose: () => void;
  onClosePopup: (id: string) => Promise<boolean>;
  onStop: () => void;
}) {
  const txt = useText(serverBrowserText);
  const target = useRef<HTMLElement>(null);
  const rfb = useRef<RFB | undefined>(undefined);
  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        if (!preview) rfb.current?.focus({ preventScroll: true });
      },
    }),
    [preview],
  );
  const [phase, setPhase] = useState<"connecting" | "connected" | "lost">(
    "connecting",
  );
  const [attempt, setAttempt] = useState(0);
  // Global control may belong to a different window. Opening a preview
  // never enables input or transfers focus; the person must take it here.
  const control = !preview && status.control === "person" ? "person" : "agent";
  const viewOnly = control !== "person";
  const mid = agentMidStep(status);
  const asked = !!status.request;
  const popup = status.windows.find((w) => w.popup);
  const mac = useMemo(
    () => typeof navigator !== "undefined" && usesCommand(navigator),
    [],
  );

  const [waiting, setWaiting] = useState(false);
  const [midAt, setMidAt] = useState<{ x: number; y: number }>();
  const [keysOn, setKeysOn] = useState(false);
  const [toast, setToast] = useState<FrameToast & { n: number }>();
  const [idle, setIdle] = useState<number>();

  // The listeners read the latest state through refs; they are bound once
  // per connection.
  const live = useRef({ control, mid, waiting, asked, statusFailed });
  live.current = { control, mid, waiting, asked, statusFailed };
  const taking = useRef(false);
  const connection = useRef(0);
  const connected = useRef(false);
  const heldModifiers = useRef(new Set<string>());
  const keys = useRef<number[]>([]);
  const pasted = useRef(false);
  const lastInput = useRef(Date.now());
  const copyAt = useRef(0);
  const pasteWait = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Bumped on every change of control, so a late clipboard result from the
  // previous turn is dropped.
  const turn = useRef(0);
  const returning = useRef(false);

  const say = useCallback(
    (text: string, action?: FrameToast["action"], notSent?: boolean) => {
      setToast((old) => ({ text, action, notSent, n: (old?.n ?? 0) + 1 }));
    },
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(
      () => setToast(undefined),
      toast.action ? actionToastFor : toastFor,
    );
    return () => clearTimeout(id);
  }, [toast]);
  const noteInput = useCallback(() => {
    lastInput.current = Date.now();
    setIdle(undefined);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry is a new connection
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    setPhase("connecting");
    connection.current++;
    connected.current = false;
    let gone = false;
    const socket = new WebSocket(browserViewURL(waitingTarget?.window));
    socket.binaryType = "arraybuffer";
    const lost = () => {
      if (!gone) {
        connection.current++;
        connected.current = false;
        keys.current = [];
        heldModifiers.current.clear();
        clearTimeout(pasteWait.current);
        setPhase("lost");
      }
    };
    socket.onclose = lost;
    socket.onopen = () => {
      if (gone) return;
      socket.send(JSON.stringify({ type: "auth", csrf }));
      const client = new RFB(element, socket, { shared: true });
      client.viewOnly = live.current.control !== "person";
      client.scaleViewport = true;
      client.resizeSession = false;
      client.focusOnClick = true;
      client.background = "transparent";
      client.addEventListener("connect", () => {
        if (!gone) {
          connected.current = true;
          setPhase("connected");
          // Opened to take control (the card's Ota ohjaus): typing goes to
          // the page at once.
          if (live.current.control === "person")
            client.focus({ preventScroll: true });
        }
      });
      client.addEventListener("disconnect", lost);
      // noVNC raises this only while it is not view-only, i.e. while the
      // person drives. Only a copy the person asked for a moment ago is
      // offered to them; a page writing the clipboard by itself is not.
      client.addEventListener("clipboard", (event) => {
        const copied = (event as CustomEvent<{ text: string }>).detail?.text;
        if (typeof copied !== "string" || live.current.control !== "person")
          return;
        if (Date.now() - copyAt.current > copyWindowMs) return;
        copyAt.current = 0;
        const mine = turn.current;
        // The copy came back after the press, so the browser may refuse
        // to write it without one: the toast offers the press.
        const blocked = () => {
          if (mine !== turn.current) return;
          say(txt.toast.copyBlocked, {
            label: txt.toast.copyLocal,
            run: () => {
              setToast(undefined);
              if (mine !== turn.current) return;
              navigator.clipboard?.writeText(copied).then(
                () => say(txt.toast.copiedLocal),
                () => say(txt.toast.copyRefused),
              );
            },
          });
        };
        if (!navigator.clipboard?.writeText) return blocked();
        navigator.clipboard.writeText(copied).then(() => {
          if (mine === turn.current) say(txt.toast.copiedLocal);
        }, blocked);
      });
      rfb.current = client;
    };
    return () => {
      gone = true;
      connection.current++;
      connected.current = false;
      keys.current = [];
      heldModifiers.current.clear();
      const client = rfb.current;
      rfb.current = undefined;
      if (client) {
        // Leaving the view while in control empties the remote clipboard
        // too, whatever closed it.
        if (!client.viewOnly) client.clipboardPasteFrom("");
        client.disconnect();
      } else socket.close(1000);
    };
  }, [csrf, attempt, waitingTarget]);

  useEffect(() => {
    turn.current++;
    setToast((t) => (t?.action ? undefined : t));
    if (control === "person") {
      lastInput.current = Date.now();
      setWaiting(false);
      setMidAt(undefined);
    } else {
      setKeysOn(false);
      setIdle(undefined);
      pasted.current = false;
    }
  }, [control]);

  useEffect(() => {
    if (rfb.current) {
      rfb.current.viewOnly = viewOnly;
      if (!viewOnly && !keysOn) rfb.current.focus({ preventScroll: true });
    }
  }, [viewOnly, keysOn]);

  // ⌘W or Ctrl+W closes the local browser's tab before the remote page can
  // see it. While the person drives, the browser asks first.
  useEffect(() => {
    if (control !== "person") return;
    const guard = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [control]);

  /** Ctrl+key on the remote browser, whatever the person holds. */
  const chord = useCallback((keysym: number, shift = false) => {
    const c = rfb.current;
    if (!c) return;
    c.sendKey(XK.Control_L, "ControlLeft", true);
    if (shift) c.sendKey(XK.Shift_L, "ShiftLeft", true);
    c.sendKey(keysym, null);
    if (shift) c.sendKey(XK.Shift_L, "ShiftLeft", false);
    c.sendKey(XK.Control_L, "ControlLeft", false);
  }, []);

  const take = useCallback(
    async (replay?: (c: RFB) => void, message = txt.toast.took) => {
      if (taking.current || !connected.current) return false;
      const epoch = connection.current;
      const client = rfb.current;
      taking.current = true;
      setMidAt(undefined);
      let ok = false;
      try {
        ok = await onTake();
      } finally {
        taking.current = false;
      }
      if (
        epoch !== connection.current ||
        !connected.current ||
        client !== rfb.current
      )
        return false;
      const c = rfb.current;
      const buffered = keys.current;
      keys.current = [];
      if (!ok || !c) return false;
      // The grant is the host's answer; noVNC follows it now rather than on
      // the next render, so the buffered input goes through.
      c.viewOnly = false;
      c.focus({ preventScroll: true });
      replay?.(c);
      for (const k of buffered) c.sendKey(k, null);
      lastInput.current = Date.now();
      say(message);
      return true;
    },
    [onTake, say, txt.toast.took],
  );

  const giveBack = useCallback(
    async (auto = false, quiet = false) => {
      const c = rfb.current;
      if (c && !c.viewOnly) c.clipboardPasteFrom("");
      const hadPaste = pasted.current;
      const ok = await onGiveBack();
      if (ok) pasted.current = false;
      // Focus stays on the picture, where typing takes control again.
      if (ok && !quiet) {
        rfb.current?.focus({ preventScroll: true });
        say(
          auto
            ? txt.toast.idleBack
            : hadPaste
              ? txt.toast.backCleared
              : txt.toast.back,
        );
      }
      return { ok, hadPaste };
    },
    [onGiveBack, say, txt.toast],
  );

  // Closing the view another way while the person drives (another panel
  // opens) gives the browser back through the same path.
  useEffect(() => {
    setBrowserRelease(async () => (await giveBack(false, true)).ok);
    return () => setBrowserRelease(undefined);
  }, [giveBack]);

  /** The remote clipboard route, only from the person's own press. */
  const pasteThroughClipboard = useCallback(
    (value: string) => {
      const c = rfb.current;
      if (!c || c.viewOnly) {
        say(txt.toast.shortcutRefused.not_in_control);
        return;
      }
      if (!fitsClipboard(value)) {
        say(txt.toast.tooLong);
        return;
      }
      c.clipboardPasteFrom(value);
      chord(XK.v);
      pasted.current = true;
      say(txt.toast.pastedClipboard(charCount(value)));
    },
    [chord, say, txt.toast],
  );

  /** Types the person's own clipboard text into the page as keystrokes,
   * taking control from an idle agent first. Text that cannot be typed is
   * refused whole; for line breaks, length or characters keystrokes cannot
   * carry, the refusal offers the clipboard route as a press. */
  const typeText = useCallback(
    (value: string) => {
      const result = shortcutKeystrokes(value);
      if (!result.ok) {
        const offer =
          result.why === "multiline" ||
          result.why === "long" ||
          result.why === "unsupported";
        say(
          txt.toast.shortcutRefused[result.why],
          offer && live.current.control === "person"
            ? {
                label: txt.toast.viaClipboard,
                run: () => {
                  setToast(undefined);
                  pasteThroughClipboard(value);
                },
              }
            : undefined,
        );
        return;
      }
      if (live.current.waiting || taking.current) {
        say(txt.toast.shortcutRefused.not_in_control);
        return;
      }
      if (live.current.control !== "person" && live.current.mid) {
        setMidAt({ x: 0.2, y: 0.2 });
        return;
      }
      const epoch = connection.current;
      const client = rfb.current;
      if (!connected.current || !client) {
        say(txt.toast.shortcutRefused.unavailable, undefined, true);
        return;
      }
      const send = async () => {
        if (live.current.control !== "person" && !(await take())) {
          if (epoch === connection.current)
            say(txt.toast.shortcutRefused.not_in_control);
          return;
        }
        if (
          epoch !== connection.current ||
          !connected.current ||
          client !== rfb.current
        )
          return;
        if (client.viewOnly) {
          say(txt.toast.shortcutRefused.not_in_control);
          return;
        }
        // Type literally even while the shortcut's Ctrl/Shift is down.
        // Restore only keys still held now (takeover may have awaited a grant),
        // so Ctrl+C after pasting with Ctrl still down remains a shortcut.
        for (const [code, sym] of Object.entries(textModifiers))
          client.sendKey(sym, code, false);
        for (const k of result.keysyms) client.sendKey(k, null);
        for (const code of heldModifiers.current)
          client.sendKey(textModifiers[code], code, true);
      };
      void send();
    },
    [pasteThroughClipboard, say, take, txt.toast],
  );

  // Input on the picture: capture phase on noVNC's container, ahead of
  // noVNC's own handlers on the canvas.
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const at = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.width ? (e.clientX - r.left) / r.width : 0.3,
        y: r.height ? (e.clientY - r.top) / r.height : 0.3,
      };
    };
    const onPointerDown = (e: PointerEvent) => {
      noteInput();
      if (live.current.control === "person") return;
      if (live.current.waiting || taking.current) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (live.current.mid) {
        e.preventDefault();
        e.stopPropagation();
        setMidAt(at(e));
        return;
      }
      // A primary mouse or pen click is replayed where it landed; a touch
      // only takes control, since noVNC reads touches as gestures.
      const { clientX, clientY } = e;
      const replay =
        e.pointerType !== "touch" && e.button === 0
          ? () => {
              const canvas = el.querySelector("canvas");
              if (!canvas) return;
              const init = {
                bubbles: true,
                cancelable: true,
                clientX,
                clientY,
                button: 0,
              };
              canvas.dispatchEvent(
                new MouseEvent("mousedown", { ...init, buttons: 1 }),
              );
              // noVNC captures the pointer on a press with an element over
              // the whole page and lets go only on a release that reaches
              // that element; one sent to the canvas would leave it there,
              // eating the person's next click anywhere.
              const capture = document.getElementById(
                "noVNC_mouse_capture_elem",
              );
              (capture && capture.style.display !== "none"
                ? capture
                : canvas
              ).dispatchEvent(
                new MouseEvent("mouseup", { ...init, buttons: 0 }),
              );
            }
          : undefined;
      void take(replay);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code in textModifiers) heldModifiers.current.add(e.code);
      if (e.isComposing) return;
      noteInput();
      const kind = shortcutOf(e, mac);
      if (kind === "paste") {
        // Preserve the browser default so only its trusted paste event reads
        // the clipboard. Never forward V to noVNC, even during takeover.
        e.stopPropagation();
        clearTimeout(pasteWait.current);
        pasteWait.current = setTimeout(
          () => say(txt.toast.pasteBlocked),
          pasteFallbackMs,
        );
        return;
      }
      if (live.current.control !== "person") {
        if (modifierKeys.has(e.key) || e.ctrlKey || e.metaKey || e.altKey)
          return;
        if (live.current.waiting) return;
        e.preventDefault();
        e.stopPropagation();
        if (live.current.mid && !taking.current) {
          setMidAt({ x: 0.2, y: 0.2 });
          return;
        }
        const k = keysymOfKey(e.key);
        if (k !== undefined && keys.current.length < keyBuffer)
          keys.current.push(k);
        if (!taking.current) void take();
        return;
      }
      if (kind === "meta") {
        // noVNC would send ⌘ as Alt; the remote never gets it.
        e.stopPropagation();
        return;
      }
      if (kind === "copy") copyAt.current = Date.now();
      if (mac && (kind === "copy" || kind === "command")) {
        e.preventDefault();
        e.stopPropagation();
        // With Shift the letter's own keysym is the capital: Xvnc would
        // lift Shift to type a small letter, and ⇧⌘B would arrive as Ctrl+B.
        const letter = shortcutLetter(e);
        const k = letter
          ? keysymOfKey(e.shiftKey ? letter.toUpperCase() : letter)
          : keysymOfKey(e.key);
        if (k !== undefined) chord(k, e.shiftKey);
      }
    };
    // Only ⌘'s own release: other keys' releases must reach noVNC, which
    // ignores those it never saw go down.
    const onKeyUp = (e: KeyboardEvent) => {
      heldModifiers.current.delete(e.code);
      if (mac && (e.key === "Meta" || e.key === "OS")) e.stopPropagation();
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.isTrusted) return;
      clearTimeout(pasteWait.current);
      noteInput();
      typeText(e.clipboardData?.getData("text/plain") ?? "");
    };
    const onBlur = () => heldModifiers.current.clear();
    const onWheel = () => noteInput();
    el.addEventListener("pointerdown", onPointerDown, true);
    el.addEventListener("keydown", onKeyDown, true);
    el.addEventListener("keyup", onKeyUp, true);
    el.addEventListener("blur", onBlur, true);
    el.addEventListener("paste", onPaste, true);
    el.addEventListener("wheel", onWheel, { capture: true, passive: true });
    return () => {
      clearTimeout(pasteWait.current);
      el.removeEventListener("pointerdown", onPointerDown, true);
      el.removeEventListener("keydown", onKeyDown, true);
      el.removeEventListener("keyup", onKeyUp, true);
      el.removeEventListener("blur", onBlur, true);
      el.removeEventListener("paste", onPaste, true);
      el.removeEventListener("wheel", onWheel, true);
    };
  }, [mac, take, chord, noteInput, say, typeText, txt.toast]);

  // "Take when it's done": once the agent's operation ends.
  useEffect(() => {
    if (!waiting || mid || control === "person") return;
    setWaiting(false);
    void take(undefined, txt.toast.tookAfter);
  }, [waiting, mid, control, take, txt.toast.tookAfter]);

  // The idle return: only while the person drives and the agent has not
  // asked for them. A lost connection never returns control.
  const giveBackNow = useRef(giveBack);
  giveBackNow.current = giveBack;
  useEffect(() => {
    if (control !== "person" || phase !== "connected") return;
    // A reconnected view starts its three minutes again.
    lastInput.current = Date.now();
    const id = setInterval(() => {
      // Hiding an unconfirmed flag is not evidence that the agent stopped asking.
      const left = idleLeft(
        Date.now() - lastInput.current,
        live.current.asked || live.current.statusFailed,
      );
      setIdle(left);
      if (left === 0 && !returning.current) {
        returning.current = true;
        void giveBackNow.current(true).finally(() => {
          returning.current = false;
        });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [control, phase]);

  /** Cut, copy and paste from ⋯ act like their keys on the picture: while
   * the agent waits they take control first; mid-step they ask. */
  const clip = async (op: "cut" | "copy" | "paste") => {
    noteInput();
    if (waiting) return;
    if (op === "paste") {
      let value: string;
      try {
        if (!navigator.clipboard?.readText) throw new Error("unavailable");
        value = await navigator.clipboard.readText();
      } catch {
        say(txt.toast.pasteUnreadable);
        return;
      }
      typeText(value);
      return;
    }
    if (control !== "person") {
      if (mid) {
        setMidAt({ x: 0.2, y: 0.2 });
        return;
      }
      if (!(await take())) return;
    }
    copyAt.current = Date.now();
    chord(op === "cut" ? XK.x : XK.c);
    if (!keysOn) rfb.current?.focus({ preventScroll: true });
  };

  const closePopup = async () => {
    noteInput();
    if (!popup) return;
    if (control !== "person" && mid) {
      setMidAt({ x: 0.2, y: 0.2 });
      return;
    }
    if (await onClosePopup(popup.id)) {
      say(txt.toast.popupClosed);
      rfb.current?.focus({ preventScroll: true });
    }
  };

  /** The phone keyboard's characters, as keystrokes. */
  const typeKeys = (text: string) => {
    noteInput();
    const c = rfb.current;
    if (!c || c.viewOnly || phase !== "connected") return;
    const r = keystrokes(text);
    if (!r.ok) {
      say(
        r.why === "long"
          ? txt.toast.tooLong
          : txt.toast.shortcutRefused.unsupported,
      );
      return;
    }
    for (const k of r.keysyms) c.sendKey(k, null);
  };

  const agent = mid ? "busy" : asked ? "waits" : "idle";
  return (
    <BrowserPanel
      control={control}
      says={control === "agent" ? status.request?.text : undefined}
      bar={
        <BrowserBar
          titleRef={titleRef}
          control={control}
          agent={agent}
          waiting={waiting}
          running
          busy={busy}
          keysOn={keysOn}
          popup={!!popup}
          mac={mac}
          onTake={() => {
            if (mid) setMidAt({ x: 0.2, y: 0.2 });
            else void take();
          }}
          onGiveKeep={() => void giveBack()}
          onClip={(op) => void clip(op)}
          onClosePopup={() => void closePopup()}
          onStop={onStop}
          onDone={async () => {
            const stillOpen = browserSheetIntent();
            const r = await giveBack(false, true);
            if (r.ok && stillOpen()) onDone(r.hadPaste);
          }}
          onClose={onClose}
          onCancelWait={() => setWaiting(false)}
          onKeys={() => setKeysOn((v) => !v)}
        />
      }
    >
      <BrowserFrame
        control={control}
        agent={agent}
        waiting={waiting}
        mid={midAt}
        idle={idle}
        toast={toast}
        onTakeNow={() => void take()}
        onTakeAfter={() => {
          setMidAt(undefined);
          setWaiting(true);
        }}
        onMidCancel={() => setMidAt(undefined)}
        onKeep={noteInput}
      >
        <section
          ref={target}
          className="sb-viewer"
          data-testid="browser-viewer"
          data-phase={phase}
          data-view-only={viewOnly || undefined}
          aria-label={txt.frame.screen}
          aria-describedby="sb-screen-help"
        />
        <span id="sb-screen-help" hidden>
          {control === "person"
            ? txt.frame.helpYou
            : mid
              ? txt.frame.helpBusy
              : txt.frame.helpAgent}
        </span>
        <BrowserPhoneKeys
          on={keysOn && control === "person"}
          onText={typeKeys}
          onKey={(key) => {
            noteInput();
            const c = rfb.current;
            if (c && !c.viewOnly)
              c.sendKey(key === "Enter" ? XK.Return : XK.BackSpace, null);
          }}
          onPaste={typeText}
        />
        {phase === "connecting" ? (
          <p className="sb-viewer-note">{txt.sheet.connecting}</p>
        ) : null}
        {phase === "lost" ? (
          <ServiceFailureRow
            className="sb-viewer-failure"
            status="waiting"
            announce="alert"
            message={txt.sheet.lost}
            action={
              <ControlButton
                size="row"
                data-testid="browser-viewer-retry"
                onPress={() => setAttempt((n) => n + 1)}
              >
                {txt.sheet.retry}
              </ControlButton>
            }
          />
        ) : null}
      </BrowserFrame>
    </BrowserPanel>
  );
}

```
