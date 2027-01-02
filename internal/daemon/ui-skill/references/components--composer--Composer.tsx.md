# components/composer/Composer.tsx

Generated from web/src/components/composer/Composer.tsx; do not edit.

```tsx
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  attachmentSelection,
  UploadRefused,
  uploadAttachment,
} from "../../app/attachments";
import type {
  CommandList,
  FileList,
  FilePreview,
  FileTree,
  TreeFolder,
} from "../../app/composerReads";
import { resolveSkillAlias } from "../../app/composerReads";
import {
  attachmentBytesLimit,
  attachmentOverflow,
} from "../../app/largeContent";
import type { ReadPrompt } from "../../app/promptRecall";
import type { AttachmentGuide } from "../../app/useAttachmentGuide";
import { useText } from "../../i18n";
import { agentShowText } from "../../text/agentShow";
import { composerText } from "../../text/composer";
import { fieldListText } from "../../text/fieldList";
import { largeContentText } from "../../text/largeContent";
import {
  AttachmentChips,
  attachmentsIn,
  joinAttachments,
  messageText,
  splitAttachments,
} from "../AttachmentChips";
import { controlClassName } from "../ControlElements";
import { useExplainState } from "../explainModeState";
import { Icon } from "../Icon";
import { TooltipButton } from "../QuickTooltip";
import { InlineNotice } from "../Status";
import { type Availability, enabled, unavailableReason } from "../types";
import { WarningBanner } from "../WarningBanner";
import { AttachmentGuidePin } from "./AttachmentGuidePin";
import { AttachmentMenu } from "./AttachmentMenu";
import { AttachmentRefusal, type RefusedAttachment } from "./AttachmentRefusal";
import {
  type Choice,
  type ChoiceGroup,
  flatChoices,
  optionId,
  pickable,
} from "./ChoiceList";
import {
  type CaretToken,
  caretToken,
  fileInsertion,
  fuzzyScore,
  isShell,
  shellCommand,
  shellExcluded,
  withLeadingCommand,
} from "./completion";
import {
  type ComposerSpeech,
  DictationBar,
  DictationCeiling,
  DictationLive,
  DictationNoticeView,
  DictationSlotControl,
  useDictation,
  useDictationShortcut,
} from "./Dictation";
import { FieldList } from "./FieldList";
import {
  autoSelect,
  type Folding,
  foldersToRead,
  revealFolding,
  searchChoices,
  sideways,
  toggleFolder,
  treeChoices,
  unfolded,
} from "./fieldTree";
import {
  type ComposerGoal,
  cutPreparedPlaceholder,
  GoalChip,
  joinGoal,
  splitGoal,
  unwrapGoal,
} from "./GoalChip";
import { useRowFit } from "./rowFit";
import {
  type RetainedCommandCatalog,
  useCommandCatalog,
} from "./useCommandCatalog";
import "./composer.css";
import { isImeKey } from "../ime";

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? "⌘" : "Ctrl";
const ALT = isMac ? "⌥" : "Alt";
// A touch screen, where focusing the field opens the keyboard (the same
// query composer.css uses for the field's size there).
const touchScreen = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches;
// After an attachment the person goes on writing or dictating about it. On
// a touch screen focusing would open the keyboard, so there the field takes
// the focus only if it had it.
const focusAfterAttach = (hadFocus: boolean) => !touchScreen() || hadFocus;
/** How long a saved upload's chip shows the shut door and Tallessa before it
 * turns into the file's icon or thumbnail: long enough to be seen. */
const SAVED_MOMENT_MS = 1200;

type Mode = "steer" | "follow_up";
const modeIcon: Record<Mode, "steer" | "queue"> = {
  steer: "steer",
  follow_up: "queue",
};
type Text = typeof composerText.fi;
const other = (m: Mode): Mode => (m === "steer" ? "follow_up" : "steer");

/** A browser action listed with Pi's commands; it runs at once. */
export type BrowserAction = {
  name: string;
  /** Other names the same command accepts, such as another language's word. */
  aliases?: string[];
  description: string;
  run: (argumentsText: string) => void;
  availability?: Availability;
  acceptsArguments?: boolean;
  validateArguments?: (argumentsText: string) => string | undefined;
};

/** What the field's lists read. The composer asks when a list opens. */
export type ComposerSources = {
  commands: (signal: AbortSignal) => Promise<CommandList>;
  retainedCommands?: RetainedCommandCatalog;
  /** rank "name": the in-field search's order, the file's own name first. */
  files: (
    query: string,
    signal: AbortSignal,
    rank?: "name",
  ) => Promise<FileList>;
  preview?: (path: string, signal: AbortSignal) => Promise<FilePreview>;
  /** The in-field list's folders: the tree as it opens (null) or one folder
   * with the folders above it. */
  tree?: (folder: string | null, signal: AbortSignal) => Promise<FileTree>;
  browserActions?: BrowserAction[];
  /** Offer skills as plain text at the caret, never runnable commands. */
  skillMentions?: { label: string; heading: string; search: string };
  /** For the list titles, e.g. the workspace's name. */
  workspaceName: string;
};

/** The conversation's `!` command as the host reports it. */
export type ComposerCommand = {
  command: string;
  excludeFromContext: boolean;
  state: "held" | "running";
  /** Epoch milliseconds the command started; absent while held. */
  startedAt?: number;
};

export type ComposerShell = {
  /** Where the command runs, shown in the field's label, e.g. ~/src/x. */
  workspaceLabel: string;
  running?: ComposerCommand;
  onRun: (command: string, excludeFromContext: boolean) => void;
  onStop: () => void;
  runAvailability?: Availability;
  stopState?: "pending" | "uncertain";
};

/** The in-field list's selection and expanded folders. */
type InField = {
  /** Marked paths in marking order; a folder's ends with a slash. */
  marks: string[];
  folding: Folding;
  /** Lista's → : the file the tree shows once the search is cleared. */
  reveal?: string;
  /** The row in hand by what it is, so a folder read that adds rows above
   * it does not move the selection to another row. */
  selKey?: string;
};
const fresh: InField = { marks: [], folding: unfolded, selKey: undefined };
/** A row's identity in the in-field list. */
const rowKey = (c: Choice | undefined) =>
  !c || c.type === "status"
    ? undefined
    : c.type === "command"
      ? `command:${c.tone}:${c.name}`
      : `${c.type}:${c.path}`;
/** The in-field list lets the rows pick where the selection rests. */
const AUTO = -2;

type Open =
  | ({ place: "caret"; sel: number } & CaretToken & InField)
  | ({
      place: "button";
      kind: "cmd" | "file";
      start: number;
      end: number;
      query: string;
      sel: number;
      /** Accepting replaces start..end (an `@token` carried into it). */
      replace?: boolean;
    } & InField);

const kindOf = (o: Open) => o.kind;

function mmss(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

/** The caret's line top within the field as the field shows it now. */
function caretTop(field: HTMLTextAreaElement, pos: number) {
  const style = getComputedStyle(field);
  const mirror = document.createElement("div");
  for (const k of [
    "font",
    "letterSpacing",
    "padding",
    "border",
    "boxSizing",
    "lineHeight",
  ] as const)
    mirror.style[k] = style[k];
  Object.assign(mirror.style, {
    position: "absolute",
    visibility: "hidden",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    width: `${field.clientWidth}px`,
    top: "0",
    left: "0",
  });
  mirror.textContent = field.value.slice(0, pos);
  const mark = document.createElement("span");
  mark.textContent = "\u200b";
  mirror.appendChild(mark);
  field.parentElement?.appendChild(mirror);
  const y = mark.offsetTop;
  mirror.remove();
  return {
    y,
    line: Number.parseFloat(style.lineHeight) || 22,
    pad: Number.parseFloat(style.paddingTop) || 0,
  };
}

/** Commands warm on mount. Files are read on demand: ranked search or a
 * folder tree loaded one folder at a time. */
function useSources(sources: ComposerSources | undefined, open: Open | null) {
  const [files, setFiles] = useState<{
    state: "idle" | "loading" | "ready" | "failed";
    query: string;
    list?: FileList;
  }>({ state: "idle", query: "" });
  const kind = open ? kindOf(open) : null;
  // The in-field list browses the tree without a search.
  const fileQuery = open && kind === "file" && open.query ? open.query : null;
  const { catalog: commands, read: readCommandCatalog } = useCommandCatalog(
    sources?.commands,
    kind === "cmd",
    sources?.retainedCommands,
  );
  const fileSource = sources?.files;
  useEffect(() => {
    if (!fileSource || fileQuery === null) return;
    const abort = new AbortController();
    setFiles((f) => ({ ...f, state: "loading" }));
    const timer = window.setTimeout(() => {
      fileSource(fileQuery, abort.signal, "name").then(
        (list) => setFiles({ state: "ready", query: fileQuery, list }),
        () => {
          if (!abort.signal.aborted)
            setFiles({ state: "failed", query: fileQuery });
        },
      );
    }, 120);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [fileSource, fileQuery]);

  // The tree lives while the in-field file list is open; it is read the
  // first time the list browses, and forgotten when the list closes.
  const treeSource = sources?.tree;
  const treeOpen = !!treeSource && kind === "file";
  const browsing = treeOpen && !open?.query;
  const [tree, setTree] = useState<TreeState>(idleTree);
  const session = useRef<AbortController | null>(null);
  const inFlight = useRef(new Set<string>());
  const known = useRef(tree);
  known.current = tree;
  useEffect(() => {
    if (treeOpen) return;
    session.current?.abort();
    session.current = null;
    inFlight.current.clear();
    setTree(idleTree);
  }, [treeOpen]);
  useEffect(() => () => session.current?.abort(), []);
  const merge = useCallback((reply: FileTree) => {
    setTree((t) => {
      const listings = new Map(t.listings);
      for (const f of reply.folders) listings.set(f.path, f);
      return { ...t, state: "ready", listings, changed: reply.changed };
    });
  }, []);
  useEffect(() => {
    if (!browsing || !treeSource || session.current) return;
    const abort = new AbortController();
    session.current = abort;
    setTree({ ...idleTree, state: "loading" });
    treeSource(null, abort.signal).then(
      (reply) => {
        if (!abort.signal.aborted) merge(reply);
      },
      () => {
        if (!abort.signal.aborted) setTree((t) => ({ ...t, state: "failed" }));
      },
    );
  }, [browsing, treeSource, merge]);
  /** Reads folders the tree shows open, or the preview shows, unread. */
  const readFolders = useCallback(
    (folders: string[]) => {
      const abort = session.current;
      if (!abort || !treeSource) return;
      const t = known.current;
      for (const folder of folders) {
        if (
          inFlight.current.has(folder) ||
          t.failed.has(folder) ||
          t.listings.has(folder)
        )
          continue;
        inFlight.current.add(folder);
        treeSource(folder, abort.signal).then(
          (reply) => {
            inFlight.current.delete(folder);
            if (abort.signal.aborted) return;
            merge(reply);
            // A reply without the folder asked for will not bring it later.
            if (!reply.folders.some((f) => f.path === folder))
              setTree((u) => ({ ...u, failed: new Set(u.failed).add(folder) }));
          },
          () => {
            inFlight.current.delete(folder);
            if (!abort.signal.aborted)
              setTree((u) => ({
                ...u,
                failed: new Set(u.failed).add(folder),
              }));
          },
        );
      }
    },
    [treeSource, merge],
  );
  return { commands, readCommandCatalog, files, tree, readFolders };
}

type TreeState = {
  state: "idle" | "loading" | "ready" | "failed";
  listings: Map<string, TreeFolder>;
  /** The workspace's changed files, as the last read said. */
  changed?: number;
  failed: Set<string>;
};
const idleTree: TreeState = {
  state: "idle",
  listings: new Map(),
  failed: new Set(),
};

function commandGroups(
  t: Text,
  sources: ComposerSources | undefined,
  state: ReturnType<typeof useSources>["commands"],
  query: string,
  runsAtStart: boolean,
  /** The in-field list browses commands by source: skills, templates,
   * extensions. */
  bySource?: Record<"skill" | "prompt" | "extension", string>,
): ChoiceGroup[] {
  const groups: ChoiceGroup[] = [];
  const by = <T extends { s: number }>(a: T, b: T) => b.s - a.s;
  if (runsAtStart && sources?.browserActions?.length)
    groups.push({
      label: t.browserGroup,
      choices: sources.browserActions
        .map((a) => ({ a, s: fuzzyScore(a.name, query) }))
        .filter((x) => x.s > 0)
        .sort(by)
        .map(
          ({ a }): Choice => ({
            type: "command",
            name: a.name,
            description: a.description,
            tag: t.browserTag,
            tone: "browser",
            run: a.run,
            availability: a.availability,
          }),
        ),
    });
  const label = sources?.skillMentions
    ? ""
    : runsAtStart
      ? t.agentAtStart
      : t.agentMention;
  if (!state.list) {
    groups.push({
      label: sources?.skillMentions ? "" : t.agent,
      choices: [
        state.state === "failed"
          ? {
              type: "status",
              text: t.commandsFailed,
            }
          : {
              type: "status",
              text: t.commandsLoading,
              loading: true,
            },
      ],
    });
    return groups;
  }
  // A native command inventory is not a browser capability list. Keep
  // known terminal dialogs out of every composer entry point (including
  // search), rather than offering disabled commands among runnable ones.
  const choices = state.list.commands
    .filter(
      (c) =>
        !c.terminal_only &&
        (!sources?.skillMentions || c.source === "skill") &&
        !(
          runsAtStart && sources?.browserActions?.some((a) => a.name === c.name)
        ),
    )
    .map((c) => ({
      c,
      s: Math.max(
        fuzzyScore(c.name, query),
        fuzzyScore(c.description, query) * 0.4,
      ),
    }))
    .filter((x) => x.s > 0)
    .sort(by)
    .map(
      ({ c }): Choice => ({
        type: "command",
        name: c.name,
        description: c.description,
        tag: `${t.sources[c.source]} · ${t.scopes[c.scope]}`,
        tone: c.source,
        terminalOnly: c.terminal_only,
      }),
    );
  if (bySource && !query)
    for (const source of ["skill", "prompt", "extension"] as const)
      groups.push({
        label: bySource[source],
        choices: choices.filter(
          (c) => c.type === "command" && c.tone === source,
        ),
      });
  else groups.push({ label, choices });
  return groups;
}

/** The in-field file list: the folder tree while browsing, Lista while
 * searching (the daemon's name order, the folder after the name). */
function fieldFileGroups(
  t: Text,
  ft: typeof fieldListText.fi,
  files: ReturnType<typeof useSources>["files"],
  tree: TreeState,
  open: Open,
): ChoiceGroup[] {
  if (open.query) {
    const loaded = files.list && files.query === open.query;
    if (!loaded && files.state === "failed")
      return [
        { label: "", choices: [{ type: "status", text: t.filesFailed }] },
      ];
    if (!files.list)
      return [
        {
          label: "",
          choices: [{ type: "status", text: t.filesLoading, loading: true }],
        },
      ];
    return [{ label: "", choices: searchChoices(files.list.files) }];
  }
  const folding = open.folding;
  const rows =
    tree.state === "failed"
      ? null
      : treeChoices(tree.listings, folding, {
          loading: ft.folderLoading,
          more: ft.folderMore,
          failed: t.filesFailed,
          failedFolders: tree.failed,
        });
  if (!rows)
    return [
      {
        label: "",
        choices: [
          tree.state === "failed"
            ? { type: "status", text: t.filesFailed }
            : { type: "status", text: t.filesLoading, loading: true },
        ],
      },
    ];
  return [{ label: "", choices: rows }];
}

export function Composer({
  value: draftValue,
  readPrompt,
  csrf,
  availability = enabled,
  editorAvailability,
  activity,
  selectedWorkingMode,
  sendState,
  sendWhenReady = false,
  allowQueue = true,
  attachmentAccept,
  attachmentGuide,
  attachmentGuideEnabled,
  attachmentGuideHidden,
  inlineImage,
  suppressAvailabilityReason = false,
  refusalSubject,
  queue,
  queueQuestions,
  queueKnown = true,
  stuckSteeringCount = 0,
  onChange: onDraftChange,
  onSendNow,
  onSteer,
  onFollowUp,
  onModeChange,
  onInterrupt,
  onStopWaiting,
  onStopPending,
  turnPending = false,
  recheckingStop,
  stopState,
  onRestoreQueue,
  restoreAvailability = enabled,
  modelPicker,
  beforeField,
  fieldQuote,
  sideAsking = false,
  shell,
  sources,
  onActivity,
  idlePlaceholder,
  goals,
  preparedPlaceholder,
  speech,
  onDictating,
  localDictationShortcut = false,
  waiting,
  field: purpose,
  auxiliary = false,
  enterMakesLine = false,
  namedSend,
  onCloseField,
  parked = false,
}: {
  value: string;
  readPrompt?: ReadPrompt;
  csrf?: string;
  modelPicker?: ReactNode;
  /** Conversation controls below the queue and draft accessories. */
  beforeField?: ReactNode;
  /** The field box's first row: the agent message a reply answers. */
  fieldQuote?: ReactNode;
  /** The field's next message is a side question; hide the steer/follow-up chip. */
  sideAsking?: boolean;
  availability?: Availability;
  editorAvailability?: Availability;
  activity: "idle" | "working" | "settling";
  selectedWorkingMode: Mode;
  sendState?: "idle" | "pending" | "rejected" | "uncertain";
  /** The view cannot tell yet whether a message can go (it is still opening,
   * or an earlier send is on its way) and keeps a message sent meanwhile
   * until it can. The send goes to it although `availability` is not
   * enabled; without this, a blocked send is refused with its reason. */
  sendWhenReady?: boolean;
  /** Single-turn runtimes can stop a turn, but cannot steer or queue one. */
  allowQueue?: boolean;
  /** Browser file-picker filter. null hides uploads; the host checks bytes. */
  attachmentAccept?: string | null;
  attachmentGuide?: AttachmentGuide;
  attachmentGuideEnabled?: boolean;
  attachmentGuideHidden?: boolean;
  /** Keep one image in the browser until Send. Never use the owner's upload route or parse attachment references. */
  inlineImage?: {
    file?: File;
    onChange?: (file: File | undefined) => void;
    types: readonly string[];
    maxBytes: number;
  };
  suppressAvailabilityReason?: boolean;
  refusalSubject?: string;
  /** Pi's queue while it works: shown as a card above the field. */
  queue?: { steering: string[]; followUp: string[] };
  /** The question a queued answer answers, by its exact text. */
  queueQuestions?: ReadonlyMap<string, string>;
  queueKnown?: boolean;
  /** Pi-owned steering rows before any optimistic rows from this tab. */
  stuckSteeringCount?: number;
  onChange: (value: string) => void;
  onSendNow: (text?: string) => void;
  onSteer: (text?: string) => void;
  onFollowUp: (text?: string) => void;
  onModeChange: (mode: Mode) => void;
  /** Stops Pi's turn (Stop beside Send, and Esc in the field). */
  onInterrupt?: () => void;
  /** rejected: the stop was refused and the work goes on; Stop works again. */
  stopState?: "pending" | "uncertain" | "rejected";
  /** Messages wait for Pi to start: Stop takes them back before Pi runs. */
  onStopWaiting?: () => void;
  /** This view sent a message whose turn has not ended. */
  turnPending?: boolean;
  /** Stops the turn once a pending send can be stopped. */
  onStopPending?: () => void;
  /** Keep the host Stop control in place while its status is rechecked. */
  recheckingStop?: "agent" | "unsent";
  /** Takes Pi's queued messages back into the field. */
  onRestoreQueue?: () => void | Promise<void>;
  restoreAvailability?: Availability;
  /** `!` commands; without it a leading `!` is ordinary text. */
  shell?: ComposerShell;
  /** `/`, `@`, the buttons and Ctrl/⌘+P; without it they are absent. */
  sources?: ComposerSources;
  /** The person pressed or typed in the field. */
  onActivity?: () => void;
  /** The empty field's invitation while the agent is not working. */
  idlePlaceholder?: string;
  /** Start-page goals: a draft beginning with one's skill shows its chip. */
  goals?: ComposerGoal[];
  preparedPlaceholder?: string;
  /** Speech input: the mic beside Send. Needs csrf. */
  speech?: ComposerSpeech;
  /** A dictation is under way, or ending into a send: its text is not yet
   * in the draft or not yet sent. */
  onDictating?: (active: boolean) => void;
  /** A secondary editor handles dictation only from its controls or open disclosure. */
  localDictationShortcut?: boolean;
  /** A named field (for example a question answer) has its own label and hook. */
  field?: { label: string; testId: string };
  /** Keep local controls but do not claim page-wide file and dictation shortcuts. */
  auxiliary?: boolean;
  /** Leave Enter to the editor; Ctrl/⌘+Enter sends. */
  enterMakesLine?: boolean;
  /** A writing field whose destination is clearer in words than an arrow. */
  namedSend?: {
    label: string;
    testId: string;
    quiet?: boolean;
    validate?: (text: string) => string | undefined;
    alternate?: {
      label: string;
      testId: string;
      accept: (text: string) => void;
      disabled?: boolean;
    };
  };
  onCloseField?: () => void;
  /** Keep the draft and uploads mounted while another field has the keys. */
  parked?: boolean;
  /** The field's message waits to go by itself, and what the person reads
   * about it under the field (an AI sign-in to renew). */
  waiting?: string;
}) {
  const t = useText(composerText);
  const { on: explaining } = useExplainState();
  const ft = useText(fieldListText);
  const guideText = useText(agentShowText);
  const MODE = t.modes;
  // The draft is what the agent receives: the person's text with one
  // attachment reference per line after it. The field edits only the text;
  // the attachments show as chips (Jari 24.10.2026).
  const draft = useRef({ value: draftValue, onChange: onDraftChange, goals });
  // Upload replies belong to the mounted field, not a concurrent render
  // that may still be suspended or discarded during creation handover.
  useLayoutEffect(() => {
    draft.current = { value: draftValue, onChange: onDraftChange, goals };
  }, [draftValue, onDraftChange, goals]);
  const inline = !!inlineImage;
  const split = useCallback(
    (value: string) =>
      inline ? { text: value, attachments: [] } : splitAttachments(value),
    [inline],
  );
  const { text: whole, attachments } = split(draftValue);
  const localFile = inlineImage?.file;
  const onLocalFile = inlineImage?.onChange;
  const localTypes = inlineImage?.types;
  const localLimit = inlineImage?.maxBytes;
  const canAttach = inline
    ? !!onLocalFile
    : !!csrf && attachmentAccept !== null;
  const [localPreview, setLocalPreview] = useState<{
    file: File;
    url: string;
  }>();
  useEffect(() => {
    if (!localFile) {
      setLocalPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(localFile);
    setLocalPreview({ file: localFile, url });
    return () => URL.revokeObjectURL(url);
  }, [localFile]);
  const sizes = useText(largeContentText);
  const [pendingFiles, setPendingFiles] = useState<
    { id: string; file: File; focus: boolean }[]
  >([]);
  const pending = useRef(pendingFiles);
  const updatePending = useCallback((next: typeof pendingFiles) => {
    pending.current = next;
    setPendingFiles(next);
  }, []);
  const selection = attachmentSelection(
    attachments.map((a) => a.url),
    pendingFiles.map((item) => item.file),
  );
  const overflow = selection.overflow;
  const [dismissedOverflow, setDismissedOverflow] = useState<string>();
  const overflowKey = JSON.stringify(overflow);
  if (!overflow && dismissedOverflow) setDismissedOverflow(undefined);
  const { goal, text: draftText } = splitGoal(whole, goals);
  // Browsing is not editing: the original draft stays with its owner even
  // if the conversation closes while a past prompt is on screen.
  const [recall, setRecall] = useState<{
    key: string;
    text: string;
    original: string;
  }>();
  const recalled = recall?.original === draftValue ? recall : undefined;
  if (recall && !recalled) setRecall(undefined);
  const value = recalled?.text ?? draftText;
  const shownDraft = recalled
    ? joinAttachments(joinGoal(goal, value), attachments)
    : draftValue;
  // The field's text with the draft's goal chip and attachments kept.
  const setText = useCallback(
    (text: string, keepGoal = true) => {
      setRecall(undefined);
      const current = draft.current;
      const parts = split(current.value);
      const kept = keepGoal
        ? splitGoal(parts.text, current.goals).goal
        : undefined;
      const next = joinAttachments(joinGoal(kept, text), parts.attachments);
      draft.current = { ...current, value: next };
      current.onChange(next);
    },
    [split],
  );
  const onChange = useCallback((text: string) => setText(text), [setText]);
  const removeAttachment = (index: number) => {
    const current = draft.current;
    const parts = splitAttachments(current.value);
    const next = joinAttachments(
      parts.text,
      parts.attachments.filter((_, other) => other !== index),
    );
    draft.current = { ...current, value: next };
    current.onChange(next);
  };
  const [resolving, setResolving] = useState(false);
  const resolution = useRef<AbortController | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: cancel a lookup when its send context changes.
  useEffect(
    () => () => resolution.current?.abort(),
    [
      sources?.commands,
      value,
      csrf,
      availability.state,
      sendState,
      activity,
      selectedWorkingMode,
    ],
  );
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    id: string;
    loaded: number;
  }>();
  const [uploadFailure, setUploadFailure] = useState<RefusedAttachment>();
  // References saved a moment ago: their chips show the shut door and
  // Tallessa before turning into the file (Jari 21.11.2026).
  const [justSaved, setJustSaved] = useState<readonly string[]>([]);
  const savedTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = savedTimers.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, []);
  const showSaved = useCallback((reference: string) => {
    setJustSaved((old) => [...old, reference]);
    const timer = setTimeout(() => {
      savedTimers.current.delete(timer);
      setJustSaved((old) => old.filter((other) => other !== reference));
    }, SAVED_MOMENT_MS);
    savedTimers.current.add(timer);
  }, []);
  const [refusedFiles, setRefusedFiles] = useState<RefusedAttachment[]>([]);
  const uploadController = useRef<AbortController | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const guideRoot = useRef<HTMLElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // The file dialog is native; its cancel event returns to the same step.
  useEffect(() => {
    if (!canAttach) return;
    const input = picker.current;
    const canceled = () => setPickerOpen(false);
    input?.addEventListener("cancel", canceled);
    return () => input?.removeEventListener("cancel", canceled);
  }, [canAttach]);
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = field.current;
    if (!recalled || !el) return;
    el.setSelectionRange(0, 0);
    el.scrollTop = 0;
  }, [recalled]);
  // The reference of the attachment whose chip takes the focus to the field
  // once it shows, and whether the field had the focus when the picker was
  // opened from the paperclip.
  const attachFocus = useRef<string | null>(null);
  const pickedFromField = useRef(false);
  // An attachment goes into the draft, so it can be added whenever a message
  // could be kept; a paperclip disabled while the view opens would also drop
  // the focus of a person using it.
  const attachable =
    canAttach && (availability.state === "enabled" || sendWhenReady);
  const addFiles = useCallback(
    (files: File[], focus: boolean, keep: RefusedAttachment[] = []) => {
      if (!files.length || !attachable) return;
      if (onLocalFile && localTypes && localLimit) {
        let next = localFile;
        const refused: RefusedAttachment[] = [];
        for (const file of files) {
          const reason = !file.size
            ? "empty"
            : !localTypes.includes(file.type)
              ? "imageType"
              : file.size > localLimit
                ? "imageLarge"
                : next
                  ? "imageCount"
                  : undefined;
          if (reason) refused.push({ id: crypto.randomUUID(), file, reason });
          else next = file;
        }
        if (next !== localFile) {
          onLocalFile(next);
          if (focus) field.current?.focus();
        }
        setRefusedFiles(refused);
        return;
      }
      if (inline || !csrf) return;
      const next = [...pending.current];
      const refused: RefusedAttachment[] = [];
      const urls = attachmentsIn(draft.current.value).map((a) => a.url);
      for (const file of files) {
        const overflow = attachmentOverflow(urls, [
          ...next.map((item) => item.file.size),
          file.size,
        ]);
        const reason = !file.size
          ? "empty"
          : file.size > attachmentBytesLimit
            ? "large"
            : overflow?.reason === "count"
              ? "count"
              : overflow
                ? "total"
                : undefined;
        const id = crypto.randomUUID();
        if (reason)
          refused.push({
            id,
            file,
            reason,
            used: overflow ? overflow.bytes - file.size : undefined,
          });
        else next.push({ id, file, focus });
      }
      pending.current = next;
      setPendingFiles(next);
      setRefusedFiles([...keep, ...refused]);
      setDismissedOverflow(undefined);
    },
    [csrf, attachable, inline, localFile, onLocalFile, localTypes, localLimit],
  );
  useEffect(() => {
    if (
      inline ||
      !csrf ||
      !attachable ||
      uploading ||
      uploadController.current ||
      uploadFailure
    )
      return;
    const item = pendingFiles[0];
    // Oversized single files reach uploadAttachment's local validation, not
    // the network, so their specific refusal wins over the combined limit.
    if (
      !item ||
      pending.current[0] !== item ||
      (item.file.size <= attachmentBytesLimit &&
        attachmentSelection(
          attachmentsIn(draftValue).map((a) => a.url),
          [item.file],
        ).overflow)
    )
      return;
    const controller = new AbortController();
    uploadController.current = controller;
    setUploading(true);
    setUploadProgress({ id: item.id, loaded: 0 });
    let sentBytes = 0;
    void (async () => {
      try {
        const uploaded = await uploadAttachment(
          item.file,
          csrf,
          controller.signal,
          (loaded) => {
            sentBytes = loaded;
            if (!controller.signal.aborted)
              setUploadProgress({ id: item.id, loaded });
          },
        );
        if (controller.signal.aborted) return;
        // A removed local chip must never reappear when its upload answers.
        if (pending.current.some((entry) => entry.id === item.id)) {
          const current = draft.current;
          const next = `${current.value}${current.value ? "\n" : ""}${uploaded.reference}`;
          draft.current = { ...current, value: next };
          if (item.focus) attachFocus.current = uploaded.reference;
          showSaved(uploaded.reference);
          // Saving the attachment edits the draft after the picker, paste or
          // drop event has gone. This is not an unsolicited footer closure.
          field.current?.dispatchEvent(
            new Event("ah:draft-edit", { bubbles: true }),
          );
          current.onChange(next);
        }
        updatePending(pending.current.filter((entry) => entry.id !== item.id));
      } catch (error) {
        if (
          !controller.signal.aborted &&
          pending.current.some((entry) => entry.id === item.id)
        ) {
          if (!(error instanceof UploadRefused) || error.reason === "failed") {
            setUploadFailure({
              id: item.id,
              file: item.file,
              reason: "failed",
              loaded: sentBytes,
            });
            return;
          }
          updatePending(
            pending.current.filter((entry) => entry.id !== item.id),
          );
          setRefusedFiles((old) => [
            ...old,
            {
              id: item.id,
              file: item.file,
              reason: error.reason,
            },
          ]);
        }
      } finally {
        if (uploadController.current === controller) {
          uploadController.current = null;
          setUploading(false);
        }
      }
    })();
  }, [
    csrf,
    inline,
    attachable,
    pendingFiles,
    draftValue,
    uploading,
    uploadFailure,
    updatePending,
    showSaved,
  ]);
  // Invalidate before the new binding's layout callbacks can observe a reply.
  useLayoutEffect(() => {
    if (csrf) setUploading(false);
    setUploadFailure(undefined);
    setUploadProgress(undefined);
    updatePending([]);
    return () => {
      uploadController.current?.abort();
      uploadController.current = null;
      pending.current = [];
    };
  }, [csrf, updatePending]);
  useEffect(() => {
    if (!canAttach) return;
    const drag = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer?.files.length) return;
      if (!box.current || box.current.closest("[hidden], [inert]")) return;
      event.preventDefault();
      void addFiles(
        Array.from(event.dataTransfer.files),
        focusAfterAttach(document.activeElement === field.current),
      );
    };
    document.addEventListener("dragover", drag);
    document.addEventListener("drop", drop);
    return () => {
      document.removeEventListener("dragover", drag);
      document.removeEventListener("drop", drop);
    };
  }, [canAttach, addFiles]);
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useRowFit(row);
  const listId = useId().replace(/:/g, "");
  const shellLabelId = `${listId}-shell`;
  const [open, setOpen] = useState<Open | null>(null);
  const [noticeEvent, setNoticeEvent] = useState<{
    text: string;
    subject?: string;
    /** Says the view could not take the message: true only while it can't. */
    blocked?: boolean;
  }>({ text: "" });
  const notice = noticeEvent.text;
  const setNotice = (text: string, subject?: string, blocked?: boolean) =>
    setNoticeEvent({ text, subject, blocked });
  // "Not sent" describes the moment the send was refused. Once the view can
  // take messages again it is stale: the person sees an enabled composer
  // under a warning about a send that no longer applies.
  const available = availability.state === "enabled";
  useEffect(() => {
    if (available)
      setNoticeEvent((event) => (event.blocked ? { text: "" } : event));
  }, [available]);
  // Only a refused follow-up ends with its cause, not unrelated shell events.
  useEffect(() => {
    setNoticeEvent((event) =>
      event.subject && event.subject !== refusalSubject ? { text: "" } : event,
    );
  }, [refusalSubject]);
  const lastCaret = useRef<[number, number] | null>(null);
  const { commands, readCommandCatalog, files, tree, readFolders } = useSources(
    sources,
    open,
  );
  const working = activity === "working";
  const sideOnly = sideAsking;
  const canQueue = working && allowQueue;
  // A goal chip makes the draft a skill call; its text is never a command.
  // While asking aside the field is literal question text: `!` and commands
  // are not interpreted and no completion that acts is offered.
  const shellOn = !!shell && !goal && !sideOnly && isShell(value);
  const running = shell?.running;
  const now = useNow(running?.state === "running");
  const stopping = stopState ?? shell?.stopState;
  // An agent stop shows its progress on Stop itself: a row that appears for
  // the fraction of a second a stop takes moves the whole composer twice.
  const agentStopping = stopping === "pending" && working && !!onInterrupt;
  const commandNotice = shellOn && running ? t.previousRunning : "";

  const groups = useMemo<ChoiceGroup[]>(() => {
    if (!open || sideOnly) return [];
    const runsAtStart =
      !sources?.skillMentions && (open.place !== "caret" || open.atStart);
    if (kindOf(open) === "cmd")
      return commandGroups(
        t,
        sources,
        commands,
        open.query,
        runsAtStart,
        runsAtStart ? ft.groups : undefined,
      );
    return fieldFileGroups(t, ft, files, tree, open);
  }, [t, ft, open, sources, commands, files, tree, sideOnly]);
  useEffect(() => {
    if (sideOnly) setOpen(null);
  }, [sideOnly]);
  const flat = useMemo(() => flatChoices(groups), [groups]);
  // A selection past the end, or on a status row, moves to the first
  // pickable; the in-field list lets its rows choose (autoSelect).
  const sel = !open
    ? -1
    : open.selKey && flat.some((c) => rowKey(c) === open.selKey)
      ? flat.findIndex((c) => rowKey(c) === open.selKey)
      : open.sel === AUTO || (open.sel >= 0 && !pickable(flat[open.sel]))
        ? autoSelect(flat, {
            reveal: open.reveal,
            searching: kindOf(open) === "file" && !!open.query,
          })
        : open.sel;
  // The tree reads a folder it shows open but has not read, and the folder
  // whose contents the preview shows once the selection rests on it.
  const toRead = foldersToRead(flat).join("\n");
  useEffect(() => {
    if (toRead) readFolders(toRead.split("\n"));
  }, [toRead, readFolders]);
  const selected = flat[sel];
  const previewFolder = selected?.type === "folder" ? selected.path : "";
  useEffect(() => {
    if (!previewFolder) return;
    const timer = window.setTimeout(() => readFolders([previewFolder]), 150);
    return () => window.clearTimeout(timer);
  }, [previewFolder, readFolders]);

  const fieldAvailability = editorAvailability ?? availability;
  const fieldReason = unavailableReason(fieldAvailability);
  const fieldDisabled =
    Boolean(fieldReason) && fieldAvailability.state !== "read_only";
  const sendBlocked =
    resolving ||
    uploading ||
    pendingFiles.length > 0 ||
    !!overflow ||
    (!sendWhenReady &&
      (sendState === "pending" || availability.state !== "enabled"));
  const shellText = shellOn ? shellCommand(value) : "";
  const runBlocked =
    !shell ||
    !shellText ||
    !!running ||
    (shell.runAvailability && shell.runAvailability.state !== "enabled");
  // A dictation that ends puts its text in the field where the caret was,
  // with the caret after it, and the field is ordinary text again.
  const dictatedCaret = useRef<number | null>(null);
  const dictation = useDictation(
    speech,
    csrf,
    (text, caret) => {
      onChange(text);
      lastCaret.current = [caret, caret];
      caretText.current = text;
      dictatedCaret.current = caret;
    },
    box,
  );
  const dictating = dictation.active;
  const endDictation = dictation.stop;
  useEffect(() => {
    if (parked && dictating) void endDictation();
  }, [parked, dictating, endDictation]);
  // Focus once the field shows again with the text in it. A frame scheduled
  // from the end could run before that render on a busy machine, find the
  // field still hidden and leave the focus nowhere.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the field shows again or takes the text in these renders.
  useLayoutEffect(() => {
    const caret = dictatedCaret.current;
    const el = field.current;
    if (caret === null || dictating || !el) return;
    dictatedCaret.current = null;
    el.setSelectionRange(caret, caret);
    if (el.closest("[hidden], [inert]")) return;
    el.focus({ preventScroll: true });
    // Restoring the selection alone does not undo the textarea's scroll to
    // its old end on focus. Reveal the insertion, not the untouched suffix.
    const c = caretTop(el, caret);
    el.scrollTop = Math.max(0, c.y - el.clientHeight + 2 * c.line);
  }, [dictating, value]);
  // Focus once the added attachment shows as a chip, with the caret at the
  // end of the text. The upload can take a while; a field elsewhere that the
  // person moved to meanwhile keeps the focus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the attachment shows in the render that takes it into the draft.
  useLayoutEffect(() => {
    const pending = attachFocus.current;
    const el = field.current;
    if (!pending || !el || !attachments.some((a) => a.source === pending))
      return;
    attachFocus.current = null;
    const active = document.activeElement;
    const elsewhere =
      active instanceof HTMLElement &&
      active !== el &&
      (active.isContentEditable ||
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement);
    if (dictating || el.disabled || elsewhere) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    el.scrollTop = el.scrollHeight;
  }, [draftValue]);
  const endingToSend = useRef(false);
  const [sendingDictation, setSendingDictation] = useState(false);
  const dictationBusy = dictating || sendingDictation;
  const reportDictating = useRef(onDictating);
  reportDictating.current = onDictating;
  useEffect(() => {
    reportDictating.current?.(dictationBusy);
  }, [dictationBusy]);
  useEffect(() => () => reportDictating.current?.(false), []);
  const dictatedText = dictating
    ? `${dictation.before}${dictation.view?.final ?? ""}${dictation.after}`
    : "";
  const sendReady = shellOn
    ? !runBlocked
    : (!!(dictating ? dictatedText : shownDraft).trim() || !!localFile) &&
      !sendBlocked &&
      !namedSend?.validate?.(
        dictating ? joinAttachments(dictatedText, attachments) : shownDraft,
      );

  // ---- inserting text ----
  const replaceRange = useCallback(
    (
      start: number,
      end: number,
      text: string,
      onFallback?: (value: string, caret: number) => void,
    ) => {
      const el = field.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(start, end);
      // insertText keeps the browser's undo history, as typing does.
      if (!document.execCommand?.("insertText", false, text)) {
        const next = el.value.slice(0, start) + text + el.value.slice(end);
        onChange(next);
        onFallback?.(next, start + text.length);
        requestAnimationFrame(() => {
          field.current?.setSelectionRange(
            start + text.length,
            start + text.length,
          );
        });
      }
    },
    [onChange],
  );
  const close = useCallback(
    (refocus?: boolean) => {
      const had = open;
      setOpen(null);
      if (refocus && had && field.current) {
        const el = field.current;
        el.focus();
        const at = had.place === "caret" || had.replace ? had.end : had.start;
        el.setSelectionRange(at, had.place === "caret" ? at : had.end);
      }
    },
    [open],
  );
  /** The in-field list: a folder opens or closes in place. */
  const toggleRow = (index: number) => {
    const row = flat[index];
    if (!open || row?.type !== "folder") return;
    setOpen({
      ...open,
      folding: toggleFolder(open.folding, row.path, row.changed),
      reveal: undefined,
      sel: index,
      selKey: rowKey(row),
    });
  };
  /** The in-field list: a file or folder is marked or unmarked; with Tab
   * the selection moves on to the next row. */
  const toggleMark = (index: number, advance: boolean) => {
    const row = flat[index];
    if (!open) return;
    if (row?.type !== "file" && row?.type !== "folder") return;
    const marks = open.marks.includes(row.path)
      ? open.marks.filter((p) => p !== row.path)
      : [...open.marks, row.path];
    let i = index;
    if (advance)
      do i = (i + 1) % flat.length;
      while (!pickable(flat[i]) && i !== index);
    setOpen({ ...open, marks, sel: i, selKey: rowKey(flat[i]) });
  };
  const accept = (index: number) => {
    if (!open || sideOnly) return;
    if (!open.marks.length && flat[index]?.type === "folder")
      return toggleRow(index);
    const marked = open.marks.length
      ? open.marks.map((path): Choice => ({ type: "file", path }))
      : [flat[index]].filter(Boolean);
    const first = marked[0];
    if (!first || first.type === "status" || first.type === "folder") return;
    if (first.type === "command" && first.terminalOnly) {
      setNotice(t.terminalOnly(first.name));
      return;
    }
    const o = open;
    setOpen(null);
    if (first.type === "command") {
      if (first.run) {
        const reason =
          first.availability && unavailableReason(first.availability);
        if (reason) {
          setNotice(reason);
          return;
        }
        setNotice("");
        if (o.place === "caret") replaceRange(o.start, o.end, "");
        first.run("");
        return;
      }
      if (o.place === "caret" || sources?.skillMentions) {
        const pad =
          o.place !== "caret" && o.start > 0 && !/\s/.test(value[o.start - 1])
            ? " "
            : "";
        return replaceRange(o.start, o.end, `${pad}/${first.name} `);
      }
      const lead = withLeadingCommand(value, first.name);
      return replaceRange(lead.start, lead.end, lead.insert);
    }
    const paths = marked.flatMap((c) => (c.type === "file" ? [c.path] : []));
    const text = fileInsertion(paths, shellOn);
    if (o.place === "caret" || o.replace)
      return replaceRange(o.start, o.end, text);
    const pad = o.start > 0 && !/\s/.test(value[o.start - 1]) ? " " : "";
    replaceRange(o.start, o.end, pad + text);
  };
  const move = (d: number) => {
    if (!open || !flat.some((c) => c.type !== "status")) return;
    const n = flat.length;
    let i = sel < 0 ? (d > 0 ? -1 : n) : sel;
    do i = (i + d + n) % n;
    while (flat[i]?.type === "status");
    setOpen({
      ...open,
      sel: i,
      selKey: rowKey(flat[i]),
    });
  };
  /** → and ← in the in-field file list's search line. */
  const sidewaysKey = (right: boolean) => {
    if (!open) return false;
    const step = sideways(flat, sel, right);
    if (!step) return false;
    if (step.do === "select")
      setOpen({ ...open, sel: step.index, selKey: rowKey(flat[step.index]) });
    else if (step.do === "toggle") toggleRow(sel);
    else if (open.place === "caret") {
      // Revealing a search result clears the query in its owning text token.
      shown.current = step.path;
      replaceRange(open.start, open.end, "@", fromText);
    } else
      setOpen({
        ...open,
        query: "",
        folding: revealFolding(step.path),
        reveal: step.path,
        sel: AUTO,
        selKey: undefined,
      });
    return true;
  };

  const shown = useRef<string | null>(null);
  // ---- opening ----
  const fromText = (text: string, caret: number) => {
    if (!sources) return;
    if (sideOnly) {
      if (open) setOpen(null);
      return;
    }
    const t = caretToken(text, caret);
    if (open && open.place !== "caret" && t?.kind !== "file") return;
    if (!t) {
      if (open) setOpen(null);
      return;
    }
    const same =
      open?.place === "caret" && open.kind === t.kind && open.start === t.start;
    const revealing = shown.current;
    shown.current = null;
    // A mid-line `/` opens with nothing highlighted, so Enter still sends.
    setOpen({
      place: "caret",
      ...t,
      ...fresh,
      // Typing on in the same token keeps what was opened and marked.
      reveal: revealing ?? undefined,
      folding: revealing
        ? revealFolding(revealing)
        : same
          ? open.folding
          : unfolded,
      marks: same ? open.marks : [],
      sel:
        t.kind === "cmd" && (!t.atStart || sources.skillMentions)
          ? same
            ? open.sel
            : -1
          : AUTO,
    });
  };
  const fieldCaret = (): [number, number] => {
    const el = field.current;
    if (el && document.activeElement === el)
      return [el.selectionStart, el.selectionEnd];
    return lastCaret.current ?? [value.length, value.length];
  };
  // A dictation writes at the caret the field last had, as long as the text
  // is still the one it had then; a draft changed since gets it at the end.
  const caretText = useRef<string | null>(null);
  const dictationCaret = (): [number, number] => {
    const el = field.current;
    if ((el && document.activeElement === el) || caretText.current === value)
      return fieldCaret();
    return [value.length, value.length];
  };
  const writeAt = () => {
    if (open?.place === "caret" && open.kind === "file") {
      if (!open.query) return replaceRange(open.start, open.end, "", fromText);
      return close(true);
    }
    const [start, end] = fieldCaret();
    const pad = start > 0 && !/\s/.test(value[start - 1]) ? " " : "";
    setOpen(null);
    replaceRange(start, end, `${pad}@`, fromText);
  };
  const fromButton = (kind: "cmd" | "file") => {
    if (sideOnly) return;
    if (kind === "file") return writeAt();
    if (open?.place === "button" && open.kind === kind) return close(true);
    // From one in-field list to the other keeps the place in the text.
    const [start, end] = open ? [open.start, open.end] : fieldCaret();
    setOpen({
      place: "button",
      kind,
      start,
      end,
      query: "",
      sel: AUTO,
      replace: open?.place === "button" ? open.replace : false,
      ...fresh,
    });
  };
  const openFiles = () => {
    if (sources && !sideOnly) writeAt();
  };

  // ---- what Stop stops, what Send does ----
  const stopTarget: {
    kind: "agent" | "command" | "unsent";
    label: string;
    tip: string;
    run?: () => void;
  } | null =
    working &&
    (onInterrupt ||
      (!(running && shell) && (recheckingStop === "agent" || turnPending)))
      ? {
          kind: "agent",
          label: t.stopAgent,
          tip: t.stopAgentTip,
          run: onInterrupt ?? (!recheckingStop ? onStopPending : undefined),
        }
      : running && shell
        ? {
            kind: "command",
            label: t.stopCommand(running.command),
            tip: t.stopCommandTip(running.command),
            run: shell.onStop,
          }
        : !working &&
            (onStopWaiting || recheckingStop === "unsent" || turnPending)
          ? {
              kind: "unsent",
              label: t.stopUnsent,
              tip: t.stopUnsent,
              run:
                onStopWaiting ?? (!recheckingStop ? onStopPending : undefined),
            }
          : null;
  const send = async (
    otherWay = false,
    focusEditor?: () => void,
    alternate?: (text: string) => void,
  ) => {
    if (dictating) {
      // Send during a dictation ends it first and sends what was said;
      // a second press while it ends sends nothing more.
      if (endingToSend.current) return;
      if (sendReady) focusEditor?.();
      endingToSend.current = true;
      setSendingDictation(true);
      try {
        await dictation.stop().finally(() => {
          endingToSend.current = false;
        });
        // The ended dictation has already put its text in the draft, beside
        // the goal and the attachments.
        return await sendDraft(
          otherWay,
          draft.current.value,
          undefined,
          undefined,
          alternate,
        );
      } finally {
        setSendingDictation(false);
      }
    }
    return sendDraft(
      otherWay,
      shownDraft,
      recalled?.text,
      focusEditor,
      alternate,
    );
  };
  const sendDraft = async (
    otherWay: boolean,
    content: string,
    recalledText?: string,
    focusEditor?: () => void,
    alternate?: (text: string) => void,
  ) => {
    const invalid = namedSend?.validate?.(content);
    if (invalid) {
      setNotice(invalid);
      return;
    }
    if (shellOn) {
      if (running) return;
      if (!runBlocked && shell) {
        if (recalledText !== undefined) setText(recalledText);
        shell.onRun(shellText, shellExcluded(value));
      }
      return;
    }
    if ((!content.trim() && !localFile) || resolution.current) return;
    if (overflow) setDismissedOverflow(undefined);
    if (sendBlocked) {
      // A send the view cannot take says why rather than doing nothing.
      if (!resolving && !uploading && availability.state !== "enabled")
        setNotice(
          t.notSent(unavailableReason(availability) ?? ""),
          refusalSubject,
          true,
        );
      return;
    }
    setRefusedFiles([]);
    setNotice("");
    // Attachments that cannot go in one message are refused here, before
    // anything is sent, with the numbers that did not fit.
    if (
      !inline &&
      attachmentOverflow(attachmentsIn(content).map((a) => a.url))
    ) {
      return;
    }
    const parts = split(content);
    const selected = sideOnly ? undefined : splitGoal(parts.text, goals).goal;
    const command =
      sideOnly || sources?.skillMentions
        ? null
        : /^\/([^\s]+)(?:\s+([\s\S]*))?$/.exec(parts.text.trim());
    const action =
      !sideOnly && !selected && command
        ? sources?.browserActions?.find(
            (a) => a.name === command[1] || a.aliases?.includes(command[1]),
          )
        : undefined;
    if (action && command) {
      const args = command[2]?.trim() ?? "";
      const reason =
        (action.availability && unavailableReason(action.availability)) ||
        action.validateArguments?.(args);
      if (reason) setNotice(reason);
      else if (parts.attachments.length || (args && !action.acceptsArguments))
        setNotice(t.commandAlone(action.name));
      else {
        focusEditor?.();
        setOpen(null);
        setText("", false);
        action.run(args);
      }
      return;
    }
    // Return focus during the press, not on command resolution or a reply:
    // by then the person may be typing or may have left this conversation.
    focusEditor?.();
    const cut = cutPreparedPlaceholder(
      parts.text,
      selected?.placeholder ?? preparedPlaceholder,
    );
    let text =
      cut === parts.text ? content : joinAttachments(cut, parts.attachments);
    if (
      !sideOnly &&
      sources &&
      !sources.skillMentions &&
      /^\/[A-Za-z0-9][A-Za-z0-9._-]*(?=\s|$)/.test(content)
    ) {
      const controller = new AbortController();
      resolution.current = controller;
      setResolving(true);
      setNotice("");
      try {
        const list = await readCommandCatalog();
        if (controller.signal.aborted) return;
        text = resolveSkillAlias(text, list.commands);
      } catch {
        if (!controller.signal.aborted) setNotice(t.skillsUnchecked);
        return;
      } finally {
        resolution.current = null;
        setResolving(false);
      }
    }
    if (recalledText !== undefined) setText(recalledText);
    if (canQueue) {
      const mode = otherWay ? other(selectedWorkingMode) : selectedWorkingMode;
      if (mode === "steer") onSteer(text);
      else onFollowUp(text);
    } else (alternate ?? onSendNow)(text);
  };
  const sendLabel =
    namedSend?.label ??
    (shellOn ? t.run : canQueue ? MODE[selectedWorkingMode].label : t.send);
  const sendTip =
    namedSend?.label ??
    (shellOn
      ? running
        ? t.stillRunning
        : t.runIn(shell?.workspaceLabel ?? "")
      : canQueue
        ? t.workingTip(
            MODE[selectedWorkingMode].label,
            MODE[selectedWorkingMode].long,
            ALT,
            MODE[other(selectedWorkingMode)].shortcutLabel,
          )
        : dictating
          ? t.dictateAndSend
          : t.sendTip);

  // ---- keys ----
  const restoreInFlight = useRef(false);
  const restoreQueue = useCallback(() => {
    if (
      !onRestoreQueue ||
      restoreAvailability.state !== "enabled" ||
      restoreInFlight.current
    )
      return;
    restoreInFlight.current = true;
    let result: void | Promise<void>;
    try {
      result = onRestoreQueue();
    } catch (error) {
      restoreInFlight.current = false;
      throw error;
    }
    if (result && typeof result.then === "function")
      void result.then(
        () => {
          restoreInFlight.current = false;
        },
        () => {
          restoreInFlight.current = false;
        },
      );
    else restoreInFlight.current = false;
  }, [onRestoreQueue, restoreAvailability.state]);
  const queuedWaiting =
    (queue?.steering.length ?? 0) + (queue?.followUp.length ?? 0) > 0;
  const onFieldKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = isMac ? e.metaKey : e.ctrlKey;
    if (
      mod &&
      !e.shiftKey &&
      !e.altKey &&
      e.key.toLowerCase() === "p" &&
      sources
    ) {
      e.preventDefault();
      return openFiles();
    }
    if (isImeKey(e)) return;
    if (open?.place === "caret" && open.kind === "file") {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        return toggleMark(sel, true);
      }
      const el = e.currentTarget;
      const atEnd =
        el.selectionStart === open.end && el.selectionEnd === open.end;
      const atStart =
        el.selectionStart === open.start + 1 &&
        el.selectionEnd === open.start + 1;
      if (
        ((e.key === "ArrowRight" && atEnd) ||
          (e.key === "ArrowLeft" && atStart)) &&
        sidewaysKey(e.key === "ArrowRight")
      ) {
        e.preventDefault();
        return;
      }
    }
    if (open?.place === "caret") {
      if (
        (e.key === "ArrowDown" || e.key === "ArrowUp") &&
        flat.some(pickable)
      ) {
        e.preventDefault();
        return move(e.key === "ArrowDown" ? 1 : -1);
      }
      if (e.key === "Escape") {
        e.preventDefault();
        return setOpen(null);
      }
      if (
        (e.key === "Enter" &&
          !e.shiftKey &&
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          pickable(flat[sel])) ||
        (e.key === "Tab" && !e.shiftKey && flat.some(pickable))
      ) {
        e.preventDefault();
        return accept(sel < 0 ? Math.max(0, flat.findIndex(pickable)) : sel);
      }
    }
    // The recall arrows stay at offset zero, leaving ordinary cursor moves
    // (including movement between wrapped lines) to the textarea.
    if (
      !open &&
      !dictationBusy &&
      !resolving &&
      !e.defaultPrevented &&
      !e.shiftKey &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.currentTarget.readOnly &&
      e.currentTarget.selectionStart === 0 &&
      e.currentTarget.selectionEnd === 0 &&
      (e.key === "ArrowUp" || e.key === "ArrowDown")
    ) {
      const up = e.key === "ArrowUp";
      // A waiting message is the one the person means: take it back as the
      // queue card's button does, even when the daemon has just taken it and
      // the card is still on screen for a moment. Never fall through to a
      // history copy in that same press.
      if (up && !recalled && value === "" && queuedWaiting) {
        e.preventDefault();
        if (restoreAvailability.state === "enabled") {
          onActivity?.();
          restoreQueue();
        }
        return;
      }
      if (readPrompt && (recalled || (up && value === ""))) {
        const prompt = readPrompt(recalled?.key, up ? -1 : 1);
        if (recalled || prompt) {
          e.preventDefault();
          onActivity?.();
        }
        if (prompt) setRecall({ ...prompt, original: draftValue });
        else if (!up) setRecall(undefined);
        return;
      }
    }
    // Esc with nothing open stops what Stop stops, as Esc does in Pi's TUI.
    if (e.key === "Escape" && !e.defaultPrevented && stopTarget?.run) {
      e.preventDefault();
      if (stopping !== "pending" && stopping !== "uncertain") stopTarget.run();
      return;
    }
    if (
      e.key !== "Enter" ||
      e.shiftKey ||
      (enterMakesLine && !(e.ctrlKey || e.metaKey))
    )
      return;
    e.preventDefault();
    if (namedSend && explaining) return;
    // As in Pi's TUI: Enter sends the chosen way, Alt+Enter once the other way.
    send(e.altKey && canQueue && !shellOn);
  };
  const listKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || isImeKey(e)) return;
    const mod = isMac ? e.metaKey : e.ctrlKey;
    if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "p") {
      e.preventDefault();
      e.stopPropagation();
      return openFiles();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      return move(e.key === "ArrowDown" ? 1 : -1);
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return close(true);
    }
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      if (open.place === "button" && open.kind === "file")
        return toggleMark(sel, true);
      return accept(sel < 0 ? 0 : sel);
    }
    if (e.key === "Enter") {
      e.preventDefault();
      return accept(sel);
    }
    // → at the end of the search and ← at its start move in the tree.
    const input = e.currentTarget;
    if (
      ((e.key === "ArrowRight" &&
        input.selectionStart === input.value.length) ||
        (e.key === "ArrowLeft" &&
          input.selectionStart === 0 &&
          input.selectionEnd === 0)) &&
      kindOf(open) === "file" &&
      sidewaysKey(e.key === "ArrowRight")
    )
      e.preventDefault();
  };
  // Ctrl/⌘+P from anywhere in the page that is not another text input.
  const fileShortcut = useRef(openFiles);
  fileShortcut.current = openFiles;
  useEffect(() => {
    if (!sources || auxiliary) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (
        !mod ||
        e.shiftKey ||
        e.altKey ||
        e.key.toLowerCase() !== "p" ||
        e.defaultPrevented
      )
        return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.(".ah-choice-in")) return;
      // A composer held hidden under a question keeps its keys to itself.
      if (!box.current || box.current.closest("[hidden], [inert]")) return;
      if (
        target &&
        target !== field.current &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
          target.isContentEditable)
      )
        return;
      e.preventDefault();
      fileShortcut.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sources, auxiliary]);
  // The dictation shortcut from anywhere in the page that is not another
  // text input or a dialog: it starts as the mic does and ends as Valmis.
  // An auxiliary field (the icon wish) keeps its own mic but must not take
  // the page's shortcut words when it is the first composer on a page.
  const dictationKey = useRef<(() => void) | null>(null);
  dictationKey.current =
    speech && csrf && !shellOn && !fieldDisabled && !fieldReason && !auxiliary
      ? () => {
          if (sendingDictation) return;
          if (dictating) void dictation.stop();
          else dictation.start(value, dictationCaret());
        }
      : null;
  const dictationShortcut = useDictationShortcut();
  const shortcutMatches = useRef(dictationShortcut.matches);
  shortcutMatches.current = dictationShortcut.matches;
  useEffect(() => {
    if (auxiliary) return;
    const onKey = (e: KeyboardEvent) => {
      if (!shortcutMatches.current(e) || e.defaultPrevented) return;
      const run = dictationKey.current;
      if (!box.current || box.current.closest("[hidden], [inert]")) return;
      const target = e.target as HTMLElement | null;
      // Each visible composer may install this listener. The focused
      // composer's controls must win regardless of listener order.
      const disclosed = target
        ?.closest?.('[aria-expanded="true"][aria-controls]')
        ?.getAttribute("aria-controls");
      const owner =
        target?.closest?.(".ah-composer") ??
        (disclosed
          ? document.getElementById(disclosed)?.querySelector(".ah-composer")
          : undefined);
      if (owner ? owner !== guideRoot.current : localDictationShortcut) return;
      // A dialog or list over the conversation keeps its own keys.
      const over = target?.closest?.('dialog, [role="dialog"], .ah-choice-in');
      if (!run || (over && !over.contains(box.current))) return;
      if (
        target &&
        target !== field.current &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
          target.isContentEditable)
      )
        return;
      e.preventDefault();
      if (!e.repeat) run();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [auxiliary, localDictationShortcut]);
  // A button's list closes on a press outside the composer.
  useEffect(() => {
    if (open?.place !== "button") return;
    const down = (e: MouseEvent) => {
      if (!box.current?.closest(".ah-composer")?.contains(e.target as Node))
        setOpen(null);
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open?.place]);

  // ---- the list beside the field ----
  const headText = !open
    ? ""
    : kindOf(open) === "cmd"
      ? (sources?.skillMentions?.heading ??
        (open.place !== "caret" || open.atStart
          ? t.commandsAndSkills
          : t.mentionCommand))
      : shellOn
        ? t.filesToCommand
        : t.filesIn(sources?.workspaceName ?? "");
  const fieldList = open ? (
    <FieldList
      listId={listId}
      kind={open.kind}
      from={open.place}
      head={headText}
      note={
        open.kind !== "file" || shellOn
          ? undefined
          : open.query
            ? files.list && files.query === open.query
              ? ft.matchCount(files.list.matched)
              : undefined
            : tree.changed !== undefined
              ? ft.changedCount(tree.changed)
              : undefined
      }
      query={open.query}
      groups={groups}
      selected={sel}
      marks={open.marks}
      searchInput={open.place === "button"}
      skillSearch={
        open.kind === "cmd" ? sources?.skillMentions?.search : undefined
      }
      emptyText={open.query ? t.noMatches(open.query) : ft.noFiles}
      preview={sources?.preview}
      folder={
        selected?.type === "folder"
          ? tree.listings.get(selected.path)
          : undefined
      }
      onQuery={(query) =>
        setOpen({
          ...open,
          query,
          reveal: undefined,
          sel: AUTO,
          selKey: undefined,
          // Into or out of a search, the folders start again as they open.
          folding: !query !== !open.query ? unfolded : open.folding,
        })
      }
      onKeyDown={listKeys}
      onPick={(i) =>
        flat[i]?.type === "folder"
          ? toggleRow(i)
          : open.marks.length && open.kind === "file"
            ? toggleMark(i, false)
            : accept(i)
      }
      onHover={(i) => {
        if (open.sel !== i)
          setOpen({ ...open, sel: i, selKey: rowKey(flat[i]) });
      }}
      onMark={(i) => toggleMark(i, false)}
      onClearMarks={() => setOpen({ ...open, marks: [] })}
      onAdd={() => accept(sel)}
    />
  ) : null;
  // While the in-field list is open the text keeps the caret's two lines,
  // scrolled so the line where the choice goes shows; closed, it scrolls
  // back to the caret.
  const listAt = fieldList && open ? open.start : -1;
  useLayoutEffect(() => {
    const el = field.current;
    const b = box.current;
    if (!el || !b) return;
    const c = caretTop(el, listAt >= 0 ? listAt : el.selectionStart);
    el.scrollTop =
      listAt >= 0
        ? Math.max(0, c.y - c.line - c.pad)
        : Math.max(0, c.y - el.clientHeight + 2 * c.line);
    b.dataset.clipped = String(listAt >= 0 && el.scrollTop > 0);
  }, [listAt]);

  // ---- the area's parts ----
  // Equal texts may repeat in Pi's queue; the nth occurrence is the key.
  const seen = new Map<string, number>();
  const queued = [
    ...(queue?.steering ?? []).map((text, i) => ({
      kind: "steer" as Mode,
      text,
      stuck: !working && i < stuckSteeringCount,
    })),
    ...(queue?.followUp ?? []).map((text) => ({
      kind: "follow_up" as Mode,
      text,
      stuck: false,
    })),
  ];
  const counts = new Map<string, number>();
  for (const q of queued) counts.set(q.text, (counts.get(q.text) ?? 0) + 1);
  const rows = queued.map((q) => {
    const id = `${q.kind}:${q.text}`;
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return {
      ...q,
      question:
        counts.get(q.text) === 1 ? queueQuestions?.get(q.text) : undefined,
      key: `${id}:${n}`,
    };
  });
  const queueLabel = rows.some((q) => q.stuck)
    ? t.messageQueue
    : t.waitingForAgent;
  const queueCard =
    queued.length || (!queueKnown && working) ? (
      <section
        data-testid="composer-queue"
        className="ah-cq"
        aria-label={queueLabel}
      >
        <div className="ah-cq-head">
          <span>
            {queueLabel}{" "}
            {queueKnown ? (
              <span className="ah-cq-n">{queued.length}</span>
            ) : null}
          </span>
          {onRestoreQueue && queued.length ? (
            <button
              data-testid="composer-restore-queue"
              type="button"
              className="ah-cq-restore"
              title={t.restoreTip}
              disabled={restoreAvailability.state !== "enabled"}
              onClick={restoreQueue}
            >
              <Icon name="restore" />
              <span>{t.restore}</span>
            </button>
          ) : null}
        </div>
        {queueKnown ? (
          <ul className="ah-cq-list">
            {rows.map((q) => (
              <li
                key={q.key}
                className={`ah-cq-row ah-cq-${q.kind}`}
                data-stuck={q.stuck || undefined}
              >
                <span className="ah-cq-kind">
                  <Icon name={modeIcon[q.kind]} />
                  {MODE[q.kind].queued}
                </span>
                <div className="ah-cq-content">
                  {q.question ? (
                    <div className="ah-cq-question">{q.question}</div>
                  ) : null}
                  <div className="ah-cq-text">{messageText(q.text)}</div>
                  <AttachmentChips attachments={attachmentsIn(q.text)} />
                </div>
                <span className="ah-cq-when">
                  {q.stuck ? (
                    t.steeringUndelivered
                  ) : q.kind === "steer" ? (
                    <>
                      <span className="ah-choice-dot" aria-hidden="true" />
                      {t.atNextStep}
                    </>
                  ) : (
                    t.whenTurnEnds
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ah-cq-unknown">{t.queueUnknown}</p>
        )}
      </section>
    ) : null;
  const shellLabel = shellOn ? (
    <span
      data-testid="command-mode"
      data-excluded={shellExcluded(value)}
      className="ah-crow-shell"
      id={shellLabelId}
    >
      <span className="ah-crow-bang" aria-hidden="true">
        {shellExcluded(value) ? "!!" : "!"}
      </span>
      <span className="ah-crow-shelltext">
        {t.commandIn(<code>{shell?.workspaceLabel}</code>)}
      </span>
      <span data-testid="command-context" className="ah-crow-ctx">
        {shellExcluded(value) ? t.onlyForYou : t.agentSeesOutput}
      </span>
    </span>
  ) : null;
  // The row's aids have no hover help, which covered the text being
  // written; their names carry them also as icons (useRowFit).
  const listButton = (kind: "cmd" | "file") => (
    <button
      data-testid={kind === "cmd" ? "command-palette" : "file-picker"}
      data-skill-mentions={
        (kind === "cmd" && !!sources?.skillMentions) || undefined
      }
      type="button"
      className="ah-crow-btn"
      data-composer-list={kind}
      aria-haspopup="listbox"
      aria-expanded={open?.place === "button" && open.kind === kind}
      aria-label={
        kind === "cmd" ? (sources?.skillMentions?.label ?? t.commands) : t.file
      }
      disabled={fieldDisabled || dictating || sideOnly}
      onMouseDown={(e) => {
        lastCaret.current = fieldCaret();
        e.preventDefault();
      }}
      onClick={() => fromButton(kind)}
    >
      <Icon name={kind === "cmd" ? "slash" : "at"} />
      <span className="ah-crow-lbl">
        {kind === "cmd"
          ? (sources?.skillMentions?.label ?? t.commands)
          : t.file}
      </span>
    </button>
  );
  const busy = working || !!running;
  const placeholder = shellOn
    ? ""
    : !canQueue
      ? (idlePlaceholder ?? t.idlePlaceholder)
      : t.workingPlaceholder(
          selectedWorkingMode === "steer"
            ? t.steerPlaceholder
            : t.followUpPlaceholder,
          ALT,
          MODE[other(selectedWorkingMode)].shortcutLabel,
        );

  const rowAids = (
    <>
      {canAttach ? (
        <span
          className="ah-crow-attach"
          // The paperclip takes the focus as it is pressed; whether the
          // field had it is read just before the file picker opens.
          onPointerDownCapture={(event) => {
            if (event.currentTarget.contains(event.target as Node))
              pickedFromField.current =
                document.activeElement === field.current;
          }}
          onKeyDownCapture={(event) => {
            if (event.currentTarget.contains(event.target as Node))
              pickedFromField.current = false;
          }}
        >
          <AttachmentMenu
            disabled={!attachable || dictating}
            onAttach={() => {
              if (attachmentGuide) setPickerOpen(true);
              picker.current?.click();
            }}
          />
        </span>
      ) : null}
      {sources ? (
        <>
          {shellOn ? shellLabel : listButton("cmd")}
          {listButton("file")}
        </>
      ) : (
        shellLabel
      )}
    </>
  );
  const rowModel = modelPicker ? (
    <div className="ah-composer-model">{modelPicker}</div>
  ) : null;
  const rowChip =
    canQueue && !shellOn ? (
      <button
        data-testid="composer-mode"
        data-mode={selectedWorkingMode}
        type="button"
        className={`ah-crow-chip ah-crow-chip-${selectedWorkingMode}`}
        aria-label={t.modeLabel(
          MODE[selectedWorkingMode].label,
          MODE[other(selectedWorkingMode)].label,
        )}
        title={t.modeTip(
          MODE[selectedWorkingMode].label,
          MODE[selectedWorkingMode].long,
          ALT,
        )}
        onClick={() => onModeChange(other(selectedWorkingMode))}
      >
        <Icon name={modeIcon[selectedWorkingMode]} />
        <span>{MODE[selectedWorkingMode].label}</span>
        {selectedWorkingMode === "follow_up" ? (
          // A phone's row has room for the short label only.
          <span className="ah-crow-chip-short">{t.followUpShort}</span>
        ) : null}
        <Icon name="swap" className="ah-crow-swap" />
      </button>
    ) : null;
  const rowRun =
    running && !working ? (
      <span
        className="ah-crow-run"
        title={running.state === "held" ? t.waitingForStart : t.commandRunning}
      >
        <span className="ah-crow-bang" aria-hidden="true">
          {running.excludeFromContext ? "!!" : "!"}
        </span>
        <code>{running.command}</code>
        <span className="ah-crow-clock">
          {running.state === "held" || running.startedAt === undefined
            ? t.waiting
            : mmss(now - running.startedAt)}
        </span>
      </span>
    ) : null;
  const rowStop = stopTarget ? (
    <TooltipButton
      data-testid="composer-stop"
      data-stop-target={stopTarget.kind}
      type="button"
      className="ah-crow-stop"
      aria-label={stopTarget.label}
      aria-busy={agentStopping || undefined}
      title={stopTarget.tip}
      // TooltipButton replaces its trigger for native disabled buttons.
      // Keep the trigger mounted during a recheck, even when it cannot act.
      aria-disabled={!stopTarget.run || undefined}
      disabled={stopping === "pending" || stopping === "uncertain"}
      onClick={stopTarget.run}
    >
      {agentStopping ? (
        <span className="ah-command-spinner" aria-hidden="true" />
      ) : (
        <Icon name="stop" />
      )}
    </TooltipButton>
  ) : null;
  const alternative = namedSend?.alternate;
  const rowSend = (
    <>
      {alternative && (
        <TooltipButton
          data-testid={alternative.testId}
          type="button"
          className="ah-crow-send"
          data-named="quiet"
          title={alternative.label}
          aria-disabled={!sendReady || alternative.disabled || undefined}
          onClick={() => {
            if (sendReady && !alternative.disabled)
              void send(false, undefined, alternative.accept);
          }}
        >
          {alternative.label}
        </TooltipButton>
      )}
      <TooltipButton
        data-mode={shellOn ? "shell" : working ? selectedWorkingMode : "send"}
        data-testid={namedSend?.testId ?? "send"}
        data-named={
          namedSend ? (namedSend.quiet ? "quiet" : "primary") : undefined
        }
        type="button"
        className="ah-crow-send"
        aria-label={sendLabel}
        title={sendTip}
        aria-disabled={!sendReady || undefined}
        aria-busy={resolving || sendState === "pending" || undefined}
        onClick={(event) => {
          const button = event.currentTarget;
          const pointer = event.nativeEvent as PointerEvent;
          const focusEditor =
            event.detail > 0 &&
            pointer.pointerType !== "touch" &&
            !touchScreen()
              ? () => {
                  const input = field.current;
                  const active = document.activeElement;
                  if (
                    input &&
                    !input.disabled &&
                    !input.readOnly &&
                    (active === button || active === document.body)
                  )
                    input.focus({ preventScroll: true });
                }
              : undefined;
          // A press on a blocked send hears why (sendDraft).
          if (
            sendReady ||
            (!namedSend && ((shellOn && running) || (!shellOn && value.trim())))
          )
            void send(false, focusEditor);
        }}
      >
        {namedSend?.label ?? <Icon name={shellOn ? "run" : "up"} />}
      </TooltipButton>
    </>
  );
  const mic = !!speech && !!csrf && !shellOn;
  const editField = (input: HTMLTextAreaElement) => {
    const { value, selectionStart } = input;
    onActivity?.();
    onChange(value);
    fromText(value, selectionStart);
  };

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape from any control inside an auxiliary field closes that field.
    <section
      className={`ah-composer${!shownDraft.trim() && availability.state === "enabled" ? " ah-composer-empty" : ""}${suppressAvailabilityReason ? " ah-composer-notice-explains-block" : ""}${sideAsking ? " ah-composer-side-asking" : ""}`}
      aria-label={purpose?.label ?? t.writeMessage}
      ref={guideRoot}
      onKeyDown={
        onCloseField
          ? (event) => {
              if (
                event.key !== "Escape" ||
                event.defaultPrevented ||
                isImeKey(event)
              )
                return;
              event.preventDefault();
              event.stopPropagation();
              onCloseField();
            }
          : undefined
      }
    >
      {attachmentGuideEnabled && (
        <AttachmentGuidePin
          guide={attachmentGuide}
          root={guideRoot}
          pickerOpen={pickerOpen}
          uploading={pendingFiles.length > 0}
          uploadFailed={!!uploadFailure || !!refusedFiles.length || !!overflow}
          hasAttachment={attachments.length > 0}
          hasQuestion={!!whole.trim()}
          blocked={
            !canAttach || shellOn || sideAsking || dictating
              ? guideText.attachUnavailable
              : !attachable
                ? unavailableReason(availability)
                : undefined
          }
          hidden={attachmentGuideHidden}
        />
      )}
      {queueCard}
      {goal ? (
        <GoalChip
          goal={goal}
          onRemove={
            fieldDisabled
              ? undefined
              : () => {
                  setText(value, false);
                  field.current?.focus();
                }
          }
          onUnwrap={
            fieldDisabled
              ? undefined
              : () => {
                  const text = unwrapGoal(goal, value);
                  setText(text, false);
                  requestAnimationFrame(() => {
                    field.current?.focus();
                    field.current?.setSelectionRange(text.length, text.length);
                  });
                }
          }
        />
      ) : null}
      <DictationCeiling view={dictation.view} />
      {overflow && dismissedOverflow !== overflowKey ? (
        <WarningBanner
          data-testid="attachment-overflow"
          data-reason={overflow.reason}
          tone="danger"
          title={sizes.notSent}
          actions={
            <TooltipButton
              className={controlClassName({
                size: "inline",
                presentation: "icon",
                variant: "quiet",
              })}
              data-testid="attachment-refusal-dismiss"
              aria-label={t.dismissAttachmentRefusal}
              title={t.dismissAttachmentRefusal}
              onClick={() => setDismissedOverflow(overflowKey)}
            >
              <Icon name="cross" />
            </TooltipButton>
          }
        >
          {overflow.reason === "count"
            ? sizes.overCount(overflow.count)
            : sizes.overBytes(overflow.count, sizes.size(overflow.bytes))}
        </WarningBanner>
      ) : null}
      {canAttach ? (
        <>
          <input
            ref={picker}
            type="file"
            accept={localTypes?.join(",") ?? attachmentAccept ?? undefined}
            multiple={!inline}
            hidden
            onChange={(event) => {
              setPickerOpen(false);
              void addFiles(
                Array.from(event.target.files ?? []),
                focusAfterAttach(pickedFromField.current),
              );
              event.target.value = "";
            }}
          />
          <AttachmentRefusal
            refused={
              uploadFailure
                ? [
                    ...refusedFiles,
                    { ...uploadFailure, waiting: pendingFiles.length - 1 },
                  ]
                : refusedFiles
            }
            onDismiss={
              uploadFailure
                ? undefined
                : () => {
                    field.current?.focus();
                    setRefusedFiles([]);
                  }
            }
            onRetry={() => {
              field.current?.focus();
              setUploadFailure(undefined);
            }}
          />
        </>
      ) : null}
      {beforeField}
      <AttachmentChips
        attachments={[
          ...attachments.map((item) =>
            justSaved.includes(item.source) ? { ...item, saved: true } : item,
          ),
          ...(localPreview && localPreview.file === localFile
            ? [
                {
                  image: true,
                  local: true,
                  url: localPreview.url,
                  name: localFile.name,
                  source: "",
                },
              ]
            : []),
          ...pendingFiles.map((item, index) => ({
            image: false,
            name: item.file.name,
            url: item.id,
            source: "",
            pending: true,
            progress:
              uploadProgress?.id === item.id
                ? uploadProgress.loaded / item.file.size
                : 0,
            failed: uploadFailure?.id === item.id,
            waiting:
              uploadProgress?.id !== item.id && uploadFailure?.id !== item.id,
            blocked: selection.blocked[index],
          })),
        ]}
        onRemove={
          fieldDisabled
            ? undefined
            : (index) => {
                if (inline) onLocalFile?.(undefined);
                else if (index < attachments.length) removeAttachment(index);
                else {
                  const item = pending.current[index - attachments.length];
                  if (uploadProgress?.id === item?.id)
                    uploadController.current?.abort();
                  if (uploadFailure?.id === item?.id)
                    setUploadFailure(undefined);
                  updatePending(
                    pending.current.filter((entry) => entry.id !== item?.id),
                  );
                }
              }
        }
      />
      <div
        ref={box}
        className={`ah-cbox${shellOn ? " ah-cbox-shell" : ""}${fieldDisabled ? " ah-cbox-disabled" : ""}${dictating ? " ah-cbox-dictating" : ""}${fieldList ? " ah-cbox-listing" : ""}`}
      >
        {fieldQuote}
        {dictating ? <DictationLive dictation={dictation} /> : null}
        <textarea
          hidden={dictating}
          data-testid={purpose?.testId ?? "message-input"}
          autoComplete="off"
          data-working={working}
          ref={field}
          className="ah-cbox-field"
          aria-label={purpose?.label ?? t.messageToAgent}
          aria-describedby={shellOn ? shellLabelId : undefined}
          aria-autocomplete={sources ? "list" : undefined}
          aria-controls={open && open.place === "caret" ? listId : undefined}
          aria-activedescendant={
            open?.place === "caret" && sel >= 0
              ? optionId(listId, sel)
              : undefined
          }
          placeholder={placeholder}
          rows={1}
          spellCheck={!shellOn}
          value={value}
          disabled={fieldDisabled}
          readOnly={fieldAvailability.state === "read_only"}
          onPointerDown={onActivity}
          // A press in the text closes an in-field button list, and writing
          // goes on where the press put the caret.
          onMouseDown={() => {
            if (open?.place === "button") setOpen(null);
          }}
          // A render between native input and React's bubbling change can
          // restore the old controlled value and erase the edit. Save it
          // before the event reaches native listeners inside the composer.
          onInputCapture={(e) => editField(e.currentTarget)}
          onChange={(e) => {
            if (e.nativeEvent.type === "change") editField(e.currentTarget);
          }}
          onPaste={(event) => {
            const images = Array.from(event.clipboardData.files).filter(
              (file) => file.type.startsWith("image/"),
            );
            if (canAttach && images.length) {
              event.preventDefault();
              void addFiles(images, true);
            }
          }}
          onKeyDown={onFieldKey}
          onKeyUp={(e) => {
            if (
              ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) &&
              !(
                open?.place === "caret" &&
                e.currentTarget.selectionStart === open.end
              )
            )
              fromText(e.currentTarget.value, e.currentTarget.selectionStart);
          }}
          onClick={(e) =>
            fromText(e.currentTarget.value, e.currentTarget.selectionStart)
          }
          onBlur={(e) => {
            lastCaret.current = [
              e.currentTarget.selectionStart,
              e.currentTarget.selectionEnd,
            ];
            caretText.current = e.currentTarget.value;
            window.setTimeout(() => {
              setOpen((o) =>
                o?.place === "caret" &&
                !box.current?.contains(document.activeElement)
                  ? null
                  : o,
              );
            }, 120);
          }}
        />
        {fieldList}
        <div
          ref={row}
          className={`ah-crow${busy ? " ah-crow-busy" : ""}${dictating ? " ah-crow-dictating" : ""}`}
        >
          <span className="ah-crow-lz">
            {rowAids}
            <span className="ah-crow-grow" />
            {rowModel}
            {dictating ? (
              <DictationBar dictation={dictation} onCancel={dictation.cancel} />
            ) : null}
          </span>
          {rowChip}
          {rowRun}
          {rowStop}
          {rowChip || rowRun || rowStop ? (
            <span className="ah-crow-sep" aria-hidden="true" />
          ) : null}
          {mic ? (
            <span className="ah-crow-mslot">
              <DictationSlotControl
                dictation={dictation}
                text={value}
                caret={dictationCaret}
                disabled={fieldDisabled || !!fieldReason}
              />
            </span>
          ) : null}
          {rowSend}
        </div>
      </div>
      {fieldReason && !suppressAvailabilityReason ? (
        <WarningBanner subject="availability" tone="neutral">
          {fieldReason}
        </WarningBanner>
      ) : null}
      {waiting && draftValue.trim() ? (
        <WarningBanner data-testid="composer-waiting" tone="progress">
          <Icon
            name="clock"
            width={13}
            height={13}
            className="ah-composer-waiting-mark"
            aria-hidden="true"
          />
          {waiting}
        </WarningBanner>
      ) : null}
      {agentStopping ? (
        <p
          data-testid="composer-notice"
          data-stopping={stopping}
          className="ah-visually-hidden"
          role="status"
        >
          {t.stopping}
        </p>
      ) : stopping || commandNotice || notice ? (
        <WarningBanner
          data-testid="composer-notice"
          data-state={stopping}
          subject={
            stopping
              ? "stop"
              : commandNotice
                ? "shell"
                : (noticeEvent.subject ?? "composer")
          }
          lifetime={stopping || commandNotice ? "condition" : "event"}
          actions={
            !stopping && !commandNotice ? (
              <TooltipButton
                data-testid="notice-close"
                className={controlClassName({
                  size: "inline",
                  presentation: "icon",
                  variant: "quiet",
                })}
                aria-label={t.dismissNotice}
                title={t.dismissNotice}
                onClick={() => {
                  field.current?.focus();
                  setNotice("");
                }}
              >
                <Icon name="cross" />
              </TooltipButton>
            ) : undefined
          }
          tone={
            stopping === "pending"
              ? "progress"
              : (!stopping && noticeEvent.subject) ||
                  commandNotice ||
                  stopping === "uncertain"
                ? "neutral"
                : "danger"
          }
        >
          {stopping === "pending" ? (
            <>
              <span className="ah-command-spinner" aria-hidden="true" />{" "}
              {t.stopping}
            </>
          ) : stopping === "uncertain" ? (
            t.stopUncertain
          ) : stopping === "rejected" ? (
            t.stopRejected
          ) : (
            commandNotice || notice
          )}
        </WarningBanner>
      ) : null}
      {speech ? (
        <DictationNoticeView
          dictation={dictation}
          text={value}
          caret={dictationCaret}
          onOpenSettings={speech.onOpenSettings}
        />
      ) : null}
      {sendState === "rejected" ? (
        <InlineNotice
          title={t.rejectedTitle}
          description={t.rejectedDetail}
          tone="danger"
        />
      ) : null}
    </section>
  );
}

```
