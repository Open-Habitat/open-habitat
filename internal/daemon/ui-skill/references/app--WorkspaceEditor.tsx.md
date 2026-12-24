# app/WorkspaceEditor.tsx

Generated from web/src/app/WorkspaceEditor.tsx; do not edit.

```tsx
import { ToastRegion } from "../components/Status";
import { Surface } from "../components/Surface";
// The editor owns the document and frame; ViewHost owns which resident
// occupies the slot. The frame lives on the separate editor origin.

import {
  createContext,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ControlButton } from "../components/ControlElements";
import { EditorHeader, EditorHeaderActions } from "../components/EditorHeader";
import {
  FileLinkContext,
  FileLinkHome,
  type FileRef,
} from "../components/fileRefs";
import { HabitatMark } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import { panelComposer as composer } from "../components/ViewPanel";
import { WarningBanner } from "../components/WarningBanner";
import { liveText } from "../i18n";
import { workspaceEditorText } from "../text/workspaceEditor";
import { type EditorEngine, useEditorChoice } from "./accountPreferences";
import type { BrowserDocumentHandle, LeaveSave } from "./BrowserDocument";
import type { ConversationJournal } from "./conversationJournal";
import { EditorPath } from "./EditorPath";
import {
  type EditorState,
  editorFrameMessage,
  editorFrameURL,
  editorStatus,
  isEditorKey,
  mintEditorHandoff,
  openInEditor,
} from "./editor";
import type { ReplaceNote } from "./editorChanges";
import { homeOf, placeFileRef } from "./fileLinkPlaces";
import type { Workspace } from "./snapshot";
import { useEditorSlot } from "./ViewHost";

const txt = liveText(workspaceEditorText);
const BrowserDocument = lazy(() => import("./BrowserDocument"));
const FileViewer = lazy(() =>
  import("../components/FileViewer").then((m) => ({ default: m.FileViewer })),
);

type Phase =
  | "idle"
  | "starting"
  | "loading"
  | "ready"
  | "failed"
  | "disconnected";

interface EditorControls {
  open: boolean;
  toggleOpen: () => void;
  reportActivity: (working: boolean, label: string) => void;
}

const EditorContext = createContext<EditorControls | null>(null);

/** Notes from the browser editor to the conversations whose changes a save
 * replaced. Tool completion arrives directly from the authenticated journal. */
interface EditorChannel {
  notes: ReplaceNote[];
  /** A told or closed note is gone for good: a later save makes a new one. */
  dismiss: (id: number) => void;
}
const EditorChannelContext = createContext<EditorChannel | null>(null);

/** Wraps a conversation route. Where no editor is offered (no editor origin,
 * no editor in the person's daemon) it renders only the conversation,
 * in the same place, so the conversation never remounts. */
function WorkspaceEditorInner({
  workspaceId,
  csrf,
  identity,
  children,
  onShownChange,
  onLeaveSaved,
  journal,
  workspaces,
}: {
  journal?: ConversationJournal;
  workspaceId?: string;
  workspaces?: readonly Workspace[];
  csrf?: string;
  identity?: string;
  children: ReactNode;
  onShownChange?: (shown: boolean) => void;
  onLeaveSaved?: (save: LeaveSave) => void;
}) {
  const slot = useEditorSlot();
  const scope = slot?.scope;
  const active = !!slot?.active;
  const expanded = !!slot?.expanded;
  const showSlot = slot?.show;
  const setPresent = slot?.setPresent;
  const slotHost = slot?.host;
  const closeSlot = slot?.close;
  const revealConversation = slot?.revealConversation;
  const reportActivity = slot?.reportActivity;
  const { engine: preference, busy: preferenceBusy } = useEditorChoice(
    identity,
    csrf,
  );
  const [engine, setEngine] = useState<EditorEngine>(() =>
    window.innerWidth <= 800 ? "codemirror6" : preference,
  );
  const browser = engine !== "vscode";
  const [state, setState] = useState<EditorState>();
  const fallback = preference === "vscode" && state === "site_off";
  const offeredEngine = fallback ? "codemirror6" : preference;
  const browserDocument = useRef<BrowserDocumentHandle>(null);
  useLayoutEffect(
    () =>
      journal?.subscribeTools((report) =>
        browserDocument.current?.observe(report),
      ),
    [journal],
  );
  // A document's resource binding is not the selected workspace. A native
  // removal/refresh can remove the latter without permission to lose a buffer.
  const [browserWorkspace, setBrowserWorkspace] = useState(workspaceId);
  // A link into another of the person's workspaces shows that workspace's
  // files beside this conversation until a link of its own, closing the
  // editor or going to another workspace's conversation brings it back.
  const [linked, setLinked] = useState<{ from: string; to: string }>();
  const wanted =
    linked && linked.from === workspaceId ? linked.to : workspaceId;
  const home = useMemo(() => homeOf(workspaces ?? []), [workspaces]);
  // Leaving the conversation's workspace ends the link's workspace for good,
  // so coming back shows the conversation's own files.
  useEffect(() => {
    if (linked && linked.from !== workspaceId) setLinked(undefined);
  }, [linked, workspaceId]);
  const [ruleNotice, setRuleNotice] = useState<
    "site_off" | "rules_unavailable"
  >();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<{ ref: FileRef; text: string }>();
  const [phase, setPhase] = useState<Phase>("idle");
  const [frame, setFrame] = useState<{
    origin: string;
    workspace: string;
    src: string;
    attempt: number;
  }>();
  const [vsPath, setVsPath] = useState<{
    workspace: string;
    window: string;
    path: string;
  }>();
  const [vsFolder, setVsFolder] = useState<{
    workspace: string;
    window: string;
    path: string;
  }>();
  const [note, setNote] = useState<string>();
  const [notes, setNotes] = useState<ReplaceNote[]>([]);
  // Not derived from the list: a dismissed note's id must not come back.
  const noteId = useRef(0);
  const channel = useMemo<EditorChannel>(
    () => ({
      notes,
      dismiss: (id) =>
        setNotes((before) => before.filter((note) => note.id !== id)),
    }),
    [notes],
  );
  const iframe = useRef<HTMLIFrameElement>(null);
  const pendingToken = useRef<{ token: string; at: number } | undefined>(
    undefined,
  );
  const lastMint = useRef(0);
  const startAttempt = useRef(0);
  // A newer link supersedes a move that still waits for the document to save.
  const openGeneration = useRef(0);
  useLayoutEffect(() => {
    // These are a window's document and one folder reveal, not route history.
    openGeneration.current++;
    setVsPath((before) =>
      before?.window === workspaceId ? before : undefined,
    );
    setVsFolder((before) =>
      before?.window === workspaceId ? before : undefined,
    );
  }, [workspaceId]);
  // `frame` is the VS Code window's workspace where it differs from the
  // file's: one window opens files of any workspace by their own path.
  const pendingOpen = useRef<
    | { ref: FileRef; workspace: string; text?: string; frame?: string }
    | undefined
  >(undefined);
  const attachBrowser = useCallback(
    (handle: BrowserDocumentHandle | null) => {
      browserDocument.current = handle;
      const pending = pendingOpen.current;
      if (handle && pending && pending.workspace === browserWorkspace) {
        void handle.open(pending.ref).then((ok) => {
          if (ok && pendingOpen.current === pending) {
            pendingOpen.current = undefined;
            setOpened(pending.text);
          }
        });
      }
    },
    [browserWorkspace],
  );
  useLayoutEffect(() => {
    if (!browser || browserWorkspace === wanted) return;
    const handle = browserDocument.current;
    if (!handle?.retains()) {
      setBrowserWorkspace(wanted);
      return;
    }
    // A workspace that vanished from an observation is not the person
    // leaving: the document stays bound to its own until they act.
    if (!wanted) return;
    // Going to another workspace's conversation leaves the document, so it
    // saves as closing does; only a failed save asks.
    let live = true;
    void handle.leave().then((ok) => {
      if (live && ok) setBrowserWorkspace(wanted);
    });
    return () => {
      live = false;
    };
  }, [browser, wanted, browserWorkspace]);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const available =
    (!preferenceBusy || open) &&
    !!(browser ? browserWorkspace : workspaceId) &&
    !!csrf &&
    (browser || fallback || state === "stopped" || state === "running");
  const present = !!viewing || (available && open);

  useLayoutEffect(() => {
    setPresent?.(present);
    return () => setPresent?.(false);
  }, [setPresent, present]);

  // Whether the editor is offered at all; a read starts nothing.
  useEffect(() => {
    if (!workspaceId || !csrf || (browser && preference !== "vscode")) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      try {
        const next = await editorStatus(abort.signal);
        if (!abort.signal.aborted) setState(next);
      } catch {
        // A dropped request does not close an editor or tell us its rule.
      } finally {
        if (!abort.signal.aborted)
          timer = setTimeout(() => void read(), open || frame ? 1500 : 8000);
      }
    };
    void read();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [workspaceId, csrf, browser, preference, open, frame]);

  // Below 800 px an open VS Code asks, on Habitat's own row, to be saved
  // there first: Habitat cannot see or save VS Code's buffers, so VS Code
  // stays until the person switches (Jari 7.11.2026). Staying holds until
  // the window crosses the breakpoint again.
  const carryVsLinkToBrowser = useCallback(() => {
    if (!workspaceId) return;
    const queued = pendingOpen.current;
    const link =
      queued?.frame === workspaceId
        ? queued
        : vsFolder?.window === workspaceId
          ? {
              ref: { path: `${vsFolder.path}/` },
              workspace: vsFolder.workspace,
            }
          : undefined;
    if (link) {
      pendingOpen.current = link;
      setBrowserWorkspace(link.workspace);
      setLinked(
        link.workspace === workspaceId
          ? undefined
          : { from: workspaceId, to: link.workspace },
      );
    }
    setVsFolder(undefined);
  }, [vsFolder, workspaceId]);
  const compactDeclined = useRef(false);
  const [phoneAsk, setPhoneAsk] = useState(false);
  const toPhoneEditor = useCallback(() => {
    startAttempt.current++;
    carryVsLinkToBrowser();
    setPhoneAsk(false);
    setFrame(undefined);
    setPhase("idle");
    setEngine("codemirror6");
  }, [carryVsLinkToBrowser]);
  useEffect(() => {
    const resize = () => {
      if (window.innerWidth > 800) {
        compactDeclined.current = false;
        setPhoneAsk(false);
        return;
      }
      if (compactDeclined.current || engine === "codemirror6") return;
      if (frame) setPhoneAsk(true);
      else toPhoneEditor();
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [engine, frame, toPhoneEditor]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Only a changed stored preference requests an engine switch; growing the viewport does not.
  useEffect(() => {
    const next = window.innerWidth <= 800 ? "codemirror6" : preference;
    if (next === engine) return;
    // Another tab's preference is an observation, not a request to discard.
    // Keep this live document; a later clean opening adopts the stored choice.
    if (browserDocument.current?.retains() || frame) return;
    if (next === "codemirror6") {
      startAttempt.current++;
      carryVsLinkToBrowser();
    }
    setFrame(undefined);
    setPhase("idle");
    setEngine(next);
  }, [preference]);

  const post = useCallback(
    (message: Record<string, unknown>) => {
      if (frame && iframe.current?.contentWindow)
        iframe.current.contentWindow.postMessage(
          { source: "open-habitat", ...message },
          frame.origin,
        );
    },
    [frame],
  );

  const mounted = useRef(false);
  const latest = useRef({ browser, workspaceId, active, frame });
  latest.current = { browser, workspaceId, active, frame };
  const keyboardOpen = useRef(false);
  const focusConversationPending = useRef(false);
  const showConversation = useCallback(() => {
    const field = composer();
    if (
      field &&
      !field.closest("[inert]") &&
      getComputedStyle(field).visibility !== "hidden"
    ) {
      field.focus({ preventScroll: true });
      return;
    }
    revealConversation?.();
  }, [revealConversation]);
  useLayoutEffect(() => {
    if (!active && !expanded && focusConversationPending.current) {
      focusConversationPending.current = false;
      composer()?.focus({ preventScroll: true });
    }
  }, [active, expanded]);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      startAttempt.current++;
      openGeneration.current++;
    };
  }, []);

  const focusEditor = useCallback(() => {
    if (viewing) {
      slotHost?.focus({ preventScroll: true });
      return;
    }
    if (browser) {
      browserDocument.current?.focus();
      return;
    }
    iframe.current?.focus();
    post({ type: "focus" });
  }, [post, browser, viewing, slotHost]);

  // The first open mints the hand-off, which also names the editor origin;
  // the frame page asks for it when it has no editor session.
  const start = useCallback(
    async (restart = false) => {
      if (!csrf || !workspaceId || browser || fallback || !available) return;
      if (!restart && frame?.workspace === workspaceId) return;
      const previousPhase = phaseRef.current;
      const attempt = ++startAttempt.current;
      setPhase("starting");
      setNote(undefined);
      try {
        lastMint.current = Date.now();
        const handoff = await mintEditorHandoff(csrf);
        if (attempt !== startAttempt.current) return;
        if (latest.current.workspaceId !== workspaceId) {
          setPhase("idle");
          return;
        }
        pendingToken.current = { token: handoff.token, at: Date.now() };
        setFrame({
          origin: handoff.origin,
          workspace: workspaceId,
          src: editorFrameURL(handoff.origin, workspaceId),
          attempt,
        });
      } catch {
        if (attempt === startAttempt.current)
          setPhase(previousPhase === "disconnected" ? previousPhase : "failed");
      }
    },
    [csrf, workspaceId, frame, browser, fallback, available],
  );

  const close = useCallback(() => {
    openGeneration.current++;
    startAttempt.current++;
    setViewing(undefined);
    setLinked(undefined);
    setVsFolder(undefined);
    if (latest.current.browser) setBrowserWorkspace(latest.current.workspaceId);
    pendingOpen.current = undefined;
    // Habitat cannot see VS Code's unsaved buffers. Closing the pane hides
    // its frame until a different workspace or engine actually replaces it.
    if (!latest.current.frame) setPhase("idle");
    setPhoneAsk(false);
    if (latest.current.active) focusConversationPending.current = true;
    setOpen(false);
    closeSlot?.();
  }, [closeSlot]);
  useEffect(() => {
    if (
      browser ||
      (!open && !frame) ||
      (state !== "site_off" && state !== "rules_unavailable")
    )
      return;
    if (open) {
      setRuleNotice(state);
      if (!viewing) close();
      else setOpen(false);
    }
    pendingToken.current = undefined;
    // The site rule disconnects the server, but unmounting the workbench
    // here could also discard client-side buffers the server never received.
    // Keep an existing frame until the person chooses to restart it.
    setPhase(frame ? "disconnected" : "idle");
  }, [state, browser, open, viewing, frame, close]);
  useEffect(() => {
    if (!ruleNotice) return;
    const timer = setTimeout(() => setRuleNotice(undefined), 8000);
    return () => clearTimeout(timer);
  }, [ruleNotice]);
  const mountEditor = useCallback(
    (browseBlank = false) => {
      if (!open) {
        const selected =
          window.innerWidth <= 800 ? "codemirror6" : offeredEngine;
        if (
          browseBlank &&
          selected === "codemirror6" &&
          workspaceId &&
          !pendingOpen.current
        ) {
          pendingOpen.current = { ref: { path: "" }, workspace: workspaceId };
        }
        if (selected !== engine) {
          // Pausing VS Code must not discard its disconnected workbench.
          if (
            preference !== "vscode" ||
            frame?.workspace !== workspaceId ||
            phaseRef.current !== "disconnected"
          ) {
            setFrame(undefined);
            setPhase("idle");
          }
          setEngine(selected);
        }
      }
      setOpen(true);
    },
    [open, preference, offeredEngine, engine, frame, workspaceId],
  );
  const requested = slot?.requested;
  useLayoutEffect(() => {
    // Restoring visibility reuses a retained editor, or mounts it on reload.
    if (requested && available && !open && !viewing) mountEditor();
  }, [requested, available, open, viewing, mountEditor]);
  const show = useCallback(
    (next: boolean, browseBlank = false) => {
      if (!next) {
        // Closing saves the document's text; only a failed save asks.
        const handle = browserDocument.current;
        if (!handle) close();
        else
          void handle.leave().then((ok) => {
            if (ok) close();
          });
        return;
      }
      const request = openGeneration.current;
      const stillWanted = () =>
        mounted.current && request === openGeneration.current;
      const ready = showSlot?.(stillWanted);
      if (ready === true) {
        if (!viewing) mountEditor(browseBlank);
      } else
        void ready?.then((ok) => {
          if (ok && stillWanted()) {
            if (!viewing) mountEditor(browseBlank);
          } else keyboardOpen.current = false;
        });
    },
    [mountEditor, close, showSlot, viewing],
  );

  // A workspace change while the editor is open opens that workspace.
  useEffect(() => {
    if (open && workspaceId && frame && frame.workspace !== workspaceId) {
      setFrame(undefined);
      setPhase("idle");
    }
  }, [open, workspaceId, frame]);
  useEffect(() => {
    // Polku reads the workspace directly. A cold folder link does not need
    // to start VS Code until the person picks a file.
    if (active && open && !viewing && !frame && phase === "idle" && !vsFolder)
      void start();
  }, [active, open, viewing, frame, phase, start, vsFolder]);

  const deliver = useCallback(
    async (ref: FileRef, workspace: string) => {
      if (!csrf || !workspaceId) return;
      const request = openGeneration.current;
      setNote(undefined);
      const focusBeforeOpen = document.activeElement;
      const outcome = await openInEditor(csrf, workspace, ref);
      if (
        !mounted.current ||
        request !== openGeneration.current ||
        latest.current.workspaceId !== workspaceId ||
        latest.current.browser
      )
        return;
      if (outcome.kind === "ok") {
        setVsFolder(undefined);
        setVsPath({ workspace, window: workspaceId, path: ref.path });
        // A late reply must not take focus from Path (which dismisses on
        // blur) or another control the person reached while waiting. The old
        // focus may have fallen back to body when the conversation was hidden.
        const focused = document.activeElement;
        if (
          latest.current.active &&
          (focused === focusBeforeOpen || focused === document.body)
        )
          focusEditor();
        return;
      }
      setNote(
        outcome.kind === "refused" && outcome.code === "file_unavailable"
          ? txt.fileNotFound(ref.path)
          : outcome.kind === "refused" && outcome.code === "editor_not_running"
            ? txt.notYetReceived
            : outcome.kind === "login"
              ? txt.sessionEnded
              : txt.noOpenReply,
      );
    },
    [csrf, focusEditor, workspaceId],
  );

  const [opened, setOpened] = useState<string>();
  // The read-only file belongs to this conversation's link, not the editor's
  // workspace document. Don't carry it to the next conversation.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scope is the navigation trigger.
  useLayoutEffect(() => {
    openGeneration.current++;
    setViewing(undefined);
  }, [scope]);
  const openFile = useCallback(
    (link: FileRef, text: string): void => {
      if (!workspaceId) return;
      const placed = link.home
        ? placeFileRef(link, workspaces ?? [], home)
        : null;
      // Rooted links still work without an editing engine. In either case
      // the daemon reads them through the viewer, without starting an editor.
      const readOnly = link.home && (!placed || !available);
      if (!readOnly && !available) return;
      const request = ++openGeneration.current;
      const ref = placed?.ref ?? link;
      const target = placed?.workspace ?? workspaceId;
      const accept = () => {
        if (request !== openGeneration.current) return;
        if (readOnly) {
          setViewing({ ref: link, text });
          return;
        }
        setViewing(undefined);
        const away = target === workspaceId ? undefined : target;
        const selected = open
          ? engine
          : window.innerWidth <= 800
            ? "codemirror6"
            : offeredEngine;
        if (selected === "vscode" && ref.path.endsWith("/")) {
          pendingOpen.current = undefined;
          setNote(undefined);
          setVsFolder({
            workspace: target,
            window: workspaceId,
            path: ref.path.slice(0, -1),
          });
          setOpened(text);
          mountEditor();
          return;
        }
        if (selected !== engine) {
          pendingOpen.current = {
            ref,
            workspace: target,
            text,
            frame: workspaceId,
          };
          setLinked(away ? { from: workspaceId, to: away } : undefined);
          setOpened(text);
          mountEditor();
          return;
        }
        if (browser && target !== browserWorkspace) {
          const move = () => {
            if (request !== openGeneration.current) return;
            pendingOpen.current = { ref, workspace: target, text };
            setLinked(away ? { from: workspaceId, to: away } : undefined);
            setBrowserWorkspace(target);
            setOpen(true);
          };
          const handle = browserDocument.current;
          if (!handle) move();
          else
            void handle.leave().then((ok) => {
              if (ok) move();
            });
          return;
        }
        if (browser) {
          setOpen(true);
          pendingOpen.current = { ref, workspace: target, text };
          if (browserDocument.current) {
            pendingOpen.current = undefined;
            void browserDocument.current.open(ref).then((ok) => {
              if (ok && request === openGeneration.current) setOpened(text);
            });
          }
          return;
        }
        setOpened(text);
        setOpen(true);
        if (phaseRef.current === "ready" && frame?.workspace === workspaceId)
          void deliver(ref, target);
        else {
          pendingOpen.current = {
            ref,
            workspace: target,
            text,
            frame: workspaceId,
          };
          if (phaseRef.current === "idle") void start();
        }
      };
      const ready = showSlot?.(
        () =>
          mounted.current &&
          request === openGeneration.current &&
          latest.current.workspaceId === workspaceId,
      );
      if (ready === true) accept();
      else
        void ready?.then((ok) => {
          if (ok) accept();
        });
    },
    [
      workspaceId,
      workspaces,
      home,
      browserWorkspace,
      open,
      mountEditor,
      showSlot,
      frame,
      deliver,
      start,
      browser,
      offeredEngine,
      engine,
      available,
    ],
  );
  const links = useMemo(
    () =>
      workspaceId && csrf
        ? {
            open: openFile,
            opened: active ? (viewing?.text ?? opened) : undefined,
            workspace: workspaceId,
            home,
            editor: available,
          }
        : null,
    [active, available, openFile, opened, viewing, workspaceId, home, csrf],
  );

  // The frame page's messages. Only its own window on the editor origin is
  // heard; code-server's webviews share the origin but are other windows.
  // Install at commit: a message after drag expansion must not call a helper
  // that still thinks the now-visible conversation is collapsed.
  useLayoutEffect(() => {
    if (!frame) return;
    const listen = async (event: MessageEvent) => {
      if (
        event.origin !== frame.origin ||
        event.source !== iframe.current?.contentWindow
      )
        return;
      const message = editorFrameMessage(event.data);
      if (!message || phaseRef.current === "disconnected") return;
      switch (message.type) {
        case "need-token": {
          let token = pendingToken.current;
          pendingToken.current = undefined;
          if (!token || Date.now() - token.at > 50_000) {
            // At most one fresh hand-off every few seconds, whatever asks.
            if (!csrf || Date.now() - lastMint.current < 3000) return;
            lastMint.current = Date.now();
            try {
              token = {
                token: (await mintEditorHandoff(csrf)).token,
                at: Date.now(),
              };
            } catch {
              return;
            }
          }
          post({ type: "token", token: token.token });
          return;
        }
        case "starting":
          setPhase("starting");
          return;
        case "loading":
          setPhase("loading");
          return;
        case "ready": {
          setPhase("ready");
          const queued = pendingOpen.current;
          if (
            queued &&
            (queued.frame ?? queued.workspace) === frame.workspace
          ) {
            pendingOpen.current = undefined;
            if (latest.current.workspaceId === frame.workspace)
              void deliver(queued.ref, queued.workspace);
          }
          return;
        }
        case "failed":
          setPhase("failed");
          return;
        case "toggle":
          if (active) showConversation();
          return;
      }
    };
    const handler = (event: MessageEvent) => void listen(event);
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [frame, csrf, post, deliver, showConversation, active]);

  // Ctrl+Alt+K outside the editor frame. Inside it, the frame page sends
  // "toggle" instead, since a frame keeps its keys. Like the message listener,
  // this must describe the committed layout before another input can arrive.
  useLayoutEffect(() => {
    if (!available && !viewing) return;
    const key = (event: KeyboardEvent) => {
      if (!isEditorKey(event)) return;
      event.preventDefault();
      if (!active) {
        keyboardOpen.current = true;
        show(true);
      } else if (
        !expanded &&
        document.activeElement?.closest(".ah-view-conversation")
      )
        focusEditor();
      else showConversation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [
    available,
    viewing,
    active,
    expanded,
    show,
    focusEditor,
    showConversation,
  ]);
  useLayoutEffect(() => {
    if (!active || !present || !keyboardOpen.current) return;
    keyboardOpen.current = false;
    slotHost?.focus({ preventScroll: true });
  }, [active, present, slotHost]);

  const controls = useMemo<EditorControls | null>(
    () =>
      (available || viewing) && reportActivity
        ? {
            open: active,
            toggleOpen: () => show(!active, true),
            reportActivity,
          }
        : null,
    [available, viewing, active, show, reportActivity],
  );

  const editorShown = active && present;
  const documentShown = editorShown && !viewing;
  // The app rail narrows to its compact strip beside an open editor, so the
  // account menu and navigation stay where they always are.
  useEffect(() => {
    onShownChange?.(editorShown);
  }, [editorShown, onShownChange]);
  useEffect(() => () => onShownChange?.(false), [onShownChange]);
  const retry = () => {
    setVsPath(undefined);
    void start(true);
  };
  const overlay =
    phase === "disconnected" || (phase === "ready" && frame) ? null : phase ===
      "failed" ? (
      <div className="ah-editor-overlay" role="status">
        <div>
          <strong>{txt.vscodeFailed}</strong>
          <span>{txt.vscodeFailedDetail}</span>
          <ControlButton data-testid="editor-retry" size="row" onPress={retry}>
            {txt.retry}
          </ControlButton>
        </div>
      </div>
    ) : (
      <div className="ah-editor-overlay" role="status">
        <div>
          <strong>
            <HabitatMark state="loading" size={16} />{" "}
            {phase === "loading" ? txt.loadingInterface : txt.startingVSCode}
          </strong>
          <span>{txt.firstOpenSlow}</span>
        </div>
      </div>
    );
  const headerActions = {
    collapsed: expanded,
    onToggleCollapsed: () => {
      if (expanded) showConversation();
      else slot?.toggleExpanded();
    },
    onClose: () => show(false),
  };
  const currentVsPath = vsPath?.window === workspaceId ? vsPath : undefined;
  const currentVsFolder =
    vsFolder?.window === workspaceId ? vsFolder : undefined;
  const vsWorkspace =
    currentVsFolder?.workspace ?? currentVsPath?.workspace ?? workspaceId;
  const editor =
    (available || frame) && (open || frame) ? (
      <>
        {!browser && (
          <EditorHeader title="VS Code" {...headerActions}>
            {vsWorkspace && csrf && (
              <EditorPath
                key={JSON.stringify([workspaceId, vsWorkspace])}
                workspace={vsWorkspace}
                lastOpened
                csrf={csrf}
                active={documentShown}
                path={
                  currentVsPath?.workspace === vsWorkspace
                    ? currentVsPath.path
                    : undefined
                }
                reveal={currentVsFolder}
                onOpen={(path) => {
                  openGeneration.current++;
                  setOpened(undefined);
                  if (
                    phaseRef.current === "ready" &&
                    frame?.workspace === workspaceId
                  )
                    void deliver({ path }, vsWorkspace);
                  else {
                    pendingOpen.current = {
                      ref: { path },
                      workspace: vsWorkspace,
                      frame: workspaceId,
                    };
                    if (phaseRef.current === "idle") void start();
                  }
                }}
              />
            )}
          </EditorHeader>
        )}
        {!browser && phase === "disconnected" && (
          <WarningBanner
            tone="neutral"
            title={txt.disconnectedTitle}
            actions={
              <ControlButton
                data-testid="editor-restart-disconnected"
                size="row"
                onPress={retry}
              >
                {txt.restartDisconnected}
              </ControlButton>
            }
          >
            {txt.disconnectedBody}
          </WarningBanner>
        )}
        {browser && browserWorkspace && csrf ? (
          <Suspense
            fallback={
              <>
                <EditorHeader title="CodeMirror 6" {...headerActions} />
                <p role="status">{txt.loadingEditor}</p>
              </>
            }
          >
            {fallback && (
              <p
                className="ah-editor-workspace-warning"
                role="status"
                data-testid="editor-rule-fallback"
              >
                {txt.site_off}
              </p>
            )}
            {browserWorkspace === wanted && wanted !== workspaceId && (
              <p
                className="ah-editor-workspace-linked"
                role="status"
                data-testid="editor-linked-workspace"
              >
                {txt.linkedWorkspace(placeName(workspaces ?? [], wanted))}
              </p>
            )}
            {browserWorkspace !== wanted && (
              <p
                className="ah-editor-workspace-warning"
                role="status"
                data-testid="editor-workspace-changed"
              >
                {txt.workspaceGone}
              </p>
            )}
            <BrowserDocument
              key={browserWorkspace}
              engine="codemirror6"
              toolbarActions={<EditorHeaderActions {...headerActions} />}
              navigationActive={documentShown}
              workspace={browserWorkspace}
              csrf={csrf}
              ref={attachBrowser}
              onLeaveSaved={onLeaveSaved}
              onReplaced={(note) =>
                setNotes((before) => [
                  ...before,
                  { ...note, id: ++noteId.current },
                ])
              }
            />
          </Suspense>
        ) : null}
        {(!browser || frame) && (
          <div className="ah-editor-frame" hidden={browser}>
            {frame ? (
              <iframe
                data-testid="workspace-editor"
                ref={iframe}
                key={frame.attempt}
                src={frame.src}
                title={txt.vscodeFrame}
                allow="clipboard-read; clipboard-write"
              />
            ) : null}
            {phase === "idle" && currentVsFolder ? null : overlay}
            {note ? (
              <Surface
                as="p"
                level="floating"
                pad="row"
                size="small"
                data-testid="editor-problem"
                className="ah-editor-note"
                role="status"
              >
                {note}
              </Surface>
            ) : null}
          </div>
        )}
        {!browser && phoneAsk ? (
          <div className="ah-editor-phone-ask">
            <WarningBanner
              data-testid="editor-phone-ask"
              tone="neutral"
              title={txt.phoneTitle}
              actions={
                <>
                  <ControlButton
                    data-testid="editor-phone-stay"
                    size="row"
                    variant="quiet"
                    onPress={() => {
                      compactDeclined.current = true;
                      setPhoneAsk(false);
                    }}
                  >
                    {txt.phoneStay}
                  </ControlButton>
                  <ControlButton
                    data-testid="editor-phone-switch"
                    size="row"
                    variant="primary"
                    onPress={toPhoneEditor}
                  >
                    {txt.phoneSwitch}
                  </ControlButton>
                </>
              }
            >
              {txt.phoneBody}
            </WarningBanner>
          </div>
        ) : null}
      </>
    ) : null;

  return (
    <EditorContext.Provider value={controls}>
      <EditorChannelContext.Provider value={channel}>
        <FileLinkContext.Provider value={links}>
          <FileLinkHome.Provider value={links ? home : undefined}>
            {children}
            {ruleNotice && <ToastRegion message={txt[ruleNotice]} />}
            {slotHost &&
              createPortal(
                <>
                  {/* Keep CodeMirror and the VS Code iframe mounted while reading. */}
                  <div className="ah-editor-document-layer" hidden={!!viewing}>
                    {editor}
                  </div>
                  {viewing && (
                    <Suspense
                      fallback={<p role="status">{txt.loadingViewer}</p>}
                    >
                      <FileViewer
                        fileRef={viewing.ref}
                        headerActions={headerActions}
                        onBack={
                          open
                            ? () => {
                                setViewing(undefined);
                                slotHost.focus({ preventScroll: true });
                              }
                            : undefined
                        }
                      />
                    </Suspense>
                  )}
                </>,
                slotHost,
              )}
          </FileLinkHome.Provider>
        </FileLinkContext.Provider>
      </EditorChannelContext.Provider>
    </EditorContext.Provider>
  );
}

/** A workspace's or worktree place's name in the rail. */
function placeName(workspaces: readonly Workspace[], id?: string): string {
  for (const w of workspaces) {
    if (w.workspace_id === id) return w.display_name ?? w.name;
    const t = w.worktrees?.find((x) => x.worktree_id === id);
    if (t) return t.name;
  }
  return "";
}

export function WorkspaceEditor(props: {
  journal?: ConversationJournal;
  workspaceId?: string;
  /** The person's workspaces, to place links that name a home path. */
  workspaces?: readonly Workspace[];
  csrf?: string;
  identity?: string;
  children: ReactNode;
  /** Whether the editor is beside the conversation now. */
  onShownChange?: (shown: boolean) => void;
  /** Leaving the editor saved its text; the owner offers to undo it. */
  onLeaveSaved?: (save: LeaveSave) => void;
}) {
  return (
    <WorkspaceEditorInner
      key={`${props.identity ?? ""}:${props.csrf ?? ""}`}
      {...props}
    />
  );
}

/** The conversation header's editor controls; nothing where no editor is
 * offered. */
export function EditorHeaderControls() {
  const editor = useContext(EditorContext);
  if (!editor) return null;
  return (
    <span className="ah-editor-controls">
      <ControlButton
        data-testid="toggle-editor"
        size="row"
        variant="quiet"
        className={`ah-editor-toggle${editor.open ? " ah-editor-toggle-on" : ""}`}
        aria-label={editor.open ? txt.closeEditor : txt.editor}
        title={editor.open ? txt.closeEditor : txt.openEditor}
        aria-pressed={editor.open}
        onPress={editor.toggleOpen}
      >
        <Icon name="editor" />
      </ControlButton>
    </span>
  );
}

/** The shared slot can mark a reply on the editor's conversation strip. */
export function useEditorActivity(working: boolean, label: string) {
  const report = useContext(EditorContext)?.reportActivity;
  useEffect(() => report?.(working, label), [report, working, label]);
}

/** Notes for one conversation about agent changes a save replaced. */
export function useReplaceNotes(workspace: string, conversation?: string) {
  const channel = useContext(EditorChannelContext);
  const notes = channel?.notes;
  const dismiss = channel?.dismiss;
  return useMemo(
    () => ({
      notes: (notes ?? []).filter(
        (note) =>
          note.workspace === workspace && note.conversation === conversation,
      ),
      dismiss: dismiss ?? (() => {}),
    }),
    [notes, dismiss, workspace, conversation],
  );
}

```
