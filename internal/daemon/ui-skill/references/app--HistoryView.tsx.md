# app/HistoryView.tsx

Generated from web/src/app/HistoryView.tsx; do not edit.

```tsx
import {
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AgentHeader,
  AssistantMessage,
  Button,
  ConversationFrame,
  ConversationStream,
  ConversationTimeline,
  InlineNotice,
  Markdown,
  type RailRename,
  UnknownEvent,
  UserMessage,
} from "../components";
import {
  AgentLetter,
  AgentMessageContext,
  type QuotedMessage,
  SentAgentMessageRow,
} from "../components/AgentMessage";
import { AgentTurn, ThinkingRow, type TurnStep } from "../components/AgentTurn";
import { archiveAction } from "../components/ArchiveControls";
import { attachmentsIn, messageText } from "../components/AttachmentChips";
import { agentPresentation } from "../components/agentPresentation";
import {
  BackgroundStrip,
  hasKnownWorkers,
} from "../components/BackgroundStrip";
import { BashToolCard } from "../components/BashToolCard";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { ArchivedFoot } from "../components/ConversationArchive";
import { DaySeparator } from "../components/ConversationTimes";
import { CommandRun } from "../components/composer/CommandRun";
import { localDay, messageClock } from "../components/conversationTimes";
import { FileToolCard, fileStat } from "../components/FileToolCard";
import type { MarkState } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import {
  ConversationLine,
  ParticipantMessage,
  SharedViewer,
} from "../components/Multiplayer";
import { activityMark } from "../components/markState";
import { OutputBox } from "../components/OutputBox";
import { PiBoundary, PiToolUse } from "../components/PiBlocks";
import {
  ProcessAwareToolUse,
  ProcessCompletion,
  ProcessProvider,
  ProcessStartCard,
} from "../components/ProcessTray";
import { RecapCard, useMinuteNow } from "../components/RecapCard";
import { SentQuote } from "../components/ReplyQuote";
import { RestartNoticeMarker } from "../components/RestartNotice";
import { RewindMenu } from "../components/Rewind";
import { RunsMovedMarker } from "../components/RunsMoved";
import { WakeLineMarker } from "../components/ScheduledWake";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { SessionSettingsRow } from "../components/SessionSettingsRow";
import { SkillInvocation } from "../components/SkillInvocation";
import { UpgradeNoticeLine } from "../components/UpgradeNotice";
import { WaitReminderMarker } from "../components/WaitReminder";
import { formatDate, liveText, useText } from "../i18n";
import { historyViewText } from "../text/historyView";
import { largeContentText } from "../text/largeContent";
import { modelsText } from "../text/models";
import { openQuestionsText } from "../text/openQuestions";
import { schedulesText } from "../text/schedules";
import { useAgentMessageControls, useMessageLink } from "./agentMessages";
import { agentTitle } from "./agentTitle";
import { refusedTurnLine } from "./aiSignIn";
import { useBrowserShell } from "./BrowserShell";
import { type BashFailure, toolStopped } from "./bashFailure";
import {
  HandoffLinks,
  HandoffOpening,
  useConversationHandoff,
} from "./ConversationHandoff";
import type { ToolTiming } from "./conversationEvents";
import {
  type ConversationStore,
  useConversationMetadata,
  useWindow,
} from "./conversationStore";
import {
  currentRecap,
  historyEligibility,
  readRecap,
  renameConversation,
} from "./conversations";
import { ArchivedHelpers, HelperRestoreNote } from "./HelperArchiveFlow";
import {
  type BlockChunk,
  fullTextBlock,
  type HistoryBlock,
  type HistoryEntry,
  readHistory,
  sentAgentMessages,
} from "./history";
import { historyWork } from "./historyWork";
import { collapsedImageBytes, collapsedImageCount } from "./largeContent";
import { aiRule, refusalReason, startProblemReason } from "./mutations";
import { nameRefused } from "./namingRefusal";
import { useNewConversationAsk } from "./newConversationAsk";
import { sshTarget } from "./ownMachines";
import { OwnMachineUseProvider, useOpenMachines } from "./ownMachineUse";
import { providerLimitResetDescription } from "./providerLimitReset";
import { readRowMatcher } from "./readState";
import { ChooseRewindContext, RewindEntryRow } from "./rewindView";
import { ScheduleChangeLine, ScheduledRunLine } from "./ScheduleLines";
import {
  ScheduleMemoryNote,
  type ScheduleMemoryState,
} from "./ScheduleMemoryNote";
import { ServerBrowserWaitHeader } from "./ServerBrowser";
import { SpinoffProvider } from "./SpinoffConversation";
import { useStoragePressure } from "./StoragePressure";
import { SearchJumpBand, useJumpToHit, useSearchJump } from "./searchJump";
import { latestSettings } from "./sessionSettings";
import type { Agent } from "./snapshot";
import { TurnBrowserSource } from "./TurnBrowserSource";
import { TurnChangesRoot, TurnChangesSource } from "./TurnChangesSource";
import { moveConversation, useConversationEnds } from "./useConversationEnds";
import { useNewSinceAway } from "./useNewSinceAway";
import {
  feedRows,
  giveOpeningToReader,
  isReadingScrollKey,
  pageTowardBeginning,
  readingPlaceAt,
  rowIndexOf,
  scrollToEnd,
  useOpeningPosition,
  useReturnToPlace,
} from "./useReadingPosition";
import { useSettledWarning } from "./useSettledWarning";
import { useTranscriptOpening } from "./useTranscriptOpening";
import { NoticeEntry, useAssetsControl } from "./ViewHost";
import { useWorkerRefusalRows } from "./WorkerRefusalRows";
import { EditorHeaderControls } from "./WorkspaceEditor";

const txt = liveText(historyViewText);

/** A failed reply's short row, when the host named why: a refused sign-in
 * (the warning above the field says the rest) or a failure it classified
 * (history entry turn_failure). The provider's own words stay in native
 * history; otherwise the failed state alone is shown. */
export function failedTurnLine(entry: HistoryEntry): string | undefined {
  if (entry.refused_by) return refusedTurnLine(entry.refused_by);
  return entry.turn_failure ? txt.turnFailures[entry.turn_failure] : undefined;
}
function TurnFailureLine({
  entry,
  message,
}: {
  entry: HistoryEntry;
  message: string;
}) {
  const line = <span data-testid="turn-short">{message}</span>;
  return entry.turn_failure === "provider_transcript_damaged" ? (
    <div className="ah-turn-short">{line}</div>
  ) : (
    <ServiceFailureRow status="info" message={line} />
  );
}
const modelTxt = liveText(modelsText);

export function ProviderLimitNotice({
  limit,
}: {
  limit: NonNullable<HistoryEntry["provider_limit"]>;
}) {
  const provider = limit.provider;
  const route =
    provider && Object.hasOwn(modelTxt.routes, provider)
      ? modelTxt.routes[provider as keyof typeof modelTxt.routes]
      : provider;
  if (limit.warning) {
    const { percent, window } = limit.warning;
    return (
      <InlineNotice
        data-testid="provider-usage-warning"
        title={txt.providerUsageWarning(
          route ?? "",
          txt.usageWindow(window),
          percent,
        )}
        tone="neutral"
      />
    );
  }
  return (
    <ServiceFailureRow
      data-testid="provider-limit"
      status="info"
      message={route ? txt.providerLimit(route) : txt.unknownProviderLimit}
      detail={providerLimitResetDescription(limit)}
    />
  );
}
const sizes = liveText(largeContentText);
const scheduleWords = liveText(schedulesText);
/** The scheduled run's speaker, never "Sinä" (round 6, direction 2). */
const scheduler = () => scheduleWords.scheduler;

// A tab-local preference changes presentation only, never the native block.
const resultEdge = new Map<string, "head" | "tail">();

/** Whether the element has come into view; it stays true after that. */
function useSeen(place: RefObject<HTMLElement | null>, wanted: boolean) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!wanted || seen || !place.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver((rows) => {
      if (rows.some((row) => row.isIntersecting)) setSeen(true);
    });
    observer.observe(place.current);
    return () => observer.disconnect();
  }, [place, wanted, seen]);
  return seen;
}

function ReadableBlock({
  block,
  index,
  entryKey,
  agentId: ownAgentId,
  revision: ownRevision,
  onLogin,
  toolName,
  plainText = false,
  hasImage = false,
  part,
  loadMissingPreview = false,
  picture = false,
}: {
  loadMissingPreview?: boolean;
  /** An image somebody sent: it is read when it comes into view and
   * shows as the picture alone. Other image blocks wait for a press. */
  picture?: boolean;
  hasImage?: boolean;
  part?: "skill_arguments";
  plainText?: boolean | "user" | "command";
  block: HistoryBlock;
  toolName?: string;
  index: number;
  entryKey: string;
  agentId?: string;
  revision?: string;
  onLogin?: () => void;
}) {
  // A participant reads blocks through the share, with the conversation and
  // revision its history page named; the owner's route is never used.
  const shared = useContext(SharedViewer);
  const agentId = shared ? shared.agentId : ownAgentId;
  const revision = shared ? shared.revision : ownRevision;
  const [loaded, setLoaded] = useState<{
    text: string;
    offset: number;
    data: string;
    complete: boolean;
    mediaType: string;
  }>();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [edge, setEdge] = useState<"head" | "tail">(
    resultEdge.get(toolName ?? "") ?? (toolName === "bash" ? "tail" : "head"),
  );
  const request = useRef<AbortController | null>(null);
  const preview = useRef<HTMLPreElement | null>(null);
  // Loaded content belongs to one native block. A turn's text keeps this
  // element when its streamed reply becomes the saved one (TurnText).
  const source = `${entryKey}:${revision}:${index}:${part ?? ""}`;
  const [loadedFor, setLoadedFor] = useState(source);
  const current = useRef(source);
  current.current = source;
  const place = useRef<HTMLDivElement>(null);
  const seen = useSeen(place, picture);
  if (loadedFor !== source) {
    setLoadedFor(source);
    // A sent message does not change when the conversation goes on, so its
    // picture stays instead of being read again for every new revision.
    if (!picture || !loaded?.complete) setLoaded(undefined);
    setPending(false);
    setFailed(false);
  }
  const displayedText = loaded?.text ?? block.text ?? "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: a read for the previous source must not land in this one.
  useEffect(() => () => request.current?.abort(), [source]);
  useLayoutEffect(() => {
    if (preview.current && toolName && displayedText.length)
      preview.current.scrollTop =
        edge === "tail" ? preview.current.scrollHeight : 0;
  }, [edge, toolName, displayedText]);
  const more = async () => {
    if (!agentId || !revision || pending) return;
    const base = shared
      ? `/api/v1/shared/${encodeURIComponent(shared.share)}/blocks/${entryKey}/${index}`
      : `/api/v1/agents/${agentId}/entries/${entryKey}/blocks/${index}`;
    setPending(true);
    setFailed(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      let next = loaded;
      // Images cannot render until their base64 payload is complete. A single
      // action fetches a normal-sized image; larger ones retain a page control.
      // Every image response is limited to 1 MiB, text to 64 KiB.
      const batch = block.type === "image" ? 8 : 1;
      for (let page = 0; page < batch; page++) {
        const offset = next?.offset ?? 0;
        const url = `${base}?${new URLSearchParams({ revision, offset: String(offset), limit_bytes: block.type === "image" ? "1048576" : "65536" })}`;
        const response = await fetch(part ? `${url}&part=${part}` : url, {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: { "X-Open-Habitat-Wire-Additions": "1" },
        });
        const value = await readHistory(response);
        if (!("chunk" in value)) throw new Error("invalid block");
        const chunk = value as BlockChunk;
        if (
          chunk.part !== part ||
          chunk.agent_id !== agentId ||
          chunk.native_revision !== revision ||
          chunk.entry_key !== entryKey ||
          chunk.block_index !== index ||
          chunk.offset !== offset ||
          (!chunk.chunk.complete &&
            (chunk.chunk.next_offset === undefined ||
              chunk.chunk.next_offset <= offset)) ||
          (next && chunk.chunk.media_type !== next.mediaType)
        )
          throw new Error("invalid block");
        const text = (next?.text ?? "") + (chunk.chunk.text ?? "");
        const data = (next?.data ?? "") + (chunk.chunk.data ?? "");
        if (text.length + data.length > 64 * 1024 * 1024)
          throw new Error("oversize block");
        next = {
          text,
          data,
          offset: chunk.chunk.next_offset ?? offset,
          complete: chunk.chunk.complete,
          mediaType: chunk.chunk.media_type,
        };
        if (controller.signal.aborted || current.current !== source) return;
        setLoaded(next);
        if (next.complete) break;
      }
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      if ((error as Error).message === "identity_lost") onLogin?.();
      else setFailed(true);
    } finally {
      // A read that a newer source replaced leaves that one's state alone.
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  };
  // Thinking can consume the entry's entire preview budget. A saved reply
  // still needs its first page, not an empty card or a hidden stage. Read once
  // per source; failures retain the ordinary explicit retry control.
  // biome-ignore lint/correctness/useExhaustiveDependencies: more changes with loading state; only a new source/preview should start an automatic read.
  useEffect(() => {
    if (loadMissingPreview && block.readable && !block.text?.trim())
      void more();
  }, [
    loadMissingPreview,
    source,
    block.readable,
    block.text,
    agentId,
    revision,
  ]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: as above; a failed read waits for the next revision or a press.
  useEffect(() => {
    if (picture && seen && block.readable && !loaded?.complete) void more();
  }, [picture, seen, source, block.readable]);
  // A read of a revision the conversation has just passed is refused, and
  // the next revision reads again: that is not a failure to show.
  const pictureFailed = useSettledWarning(picture && failed, source);
  const control =
    block.readable && agentId && revision && !loaded?.complete ? (
      <Button
        data-testid="history-block-load"
        size="row"
        label={
          pending ? txt.loading : loaded ? txt.loadMoreBlock : txt.loadBlock
        }
        pending={pending}
        onPress={more}
      />
    ) : null;
  const warning = failed ? (
    <InlineNotice
      title={txt.blockFailed}
      description={txt.blockFailedDetail}
      tone="warning"
    />
  ) : null;
  switch (block.type) {
    case "process_event":
      return block.process_event ? (
        <ProcessCompletion event={block.process_event} />
      ) : (
        <PiBoundary>{txt.processEntryMissing}</PiBoundary>
      );
    case "text": {
      const text = displayedText;
      const whole = loaded?.complete || !block.readable;
      return (
        <div className={toolName ? "ah-pi-result" : undefined}>
          {toolName ? (
            <fieldset className="ah-pi-edge">
              <legend>{txt.previewEdge(toolName)}</legend>
              {(["head", "tail"] as const).map((option) => (
                <ControlButton
                  variant="quiet"
                  size="row"
                  key={option}
                  aria-pressed={edge === option}
                  onPress={() => {
                    resultEdge.set(toolName, option);
                    setEdge(option);
                  }}
                >
                  {option === "head" ? txt.head : txt.tail}
                </ControlButton>
              ))}
            </fieldset>
          ) : null}
          {plainText === "user" && !toolName ? (
            // The message's attachments show as chips below it.
            <Markdown text={messageText(text, hasImage && whole)} breaks />
          ) : plainText === "command" ? (
            <OutputBox text={text} complete={whole} />
          ) : toolName || plainText ? (
            <pre ref={preview}>{text}</pre>
          ) : (
            <Markdown text={text} />
          )}
          {toolName && edge === "tail" && !whole ? (
            <PiBoundary>{txt.tailMissing}</PiBoundary>
          ) : null}
          {block.readable && !loaded?.complete ? (
            <PiBoundary>{txt.previewEnds}</PiBoundary>
          ) : null}
          {control}
          {warning}
        </div>
      );
    }
    case "thinking":
      return (
        <div>
          <ThinkingRow
            text={loaded?.text ?? block.text ?? ""}
            redacted={block.redacted}
          />
          {control}
          {warning}
        </div>
      );
    case "image": {
      const shown =
        loaded?.complete &&
        loaded.data &&
        ["image/png", "image/jpeg", "image/gif", "image/webp"].includes(
          loaded.mediaType,
        ) ? (
          <img
            className="ah-history-image"
            alt={txt.imageAlt}
            src={`data:${loaded.mediaType};base64,${loaded.data}`}
          />
        ) : null;
      return (
        <div ref={place}>
          {picture && shown ? null : (
            <p>{txt.image(block.mime_type || txt.unknownFormat)}</p>
          )}
          {shown}
          {!picture || pictureFailed ? control : null}
          {!picture || pictureFailed ? warning : null}
        </div>
      );
    }
    case "toolCall":
      return (
        <details>
          <summary>{txt.toolArguments(block.tool_name || txt.tool)}</summary>
          {loaded?.text ? <pre>{loaded.text}</pre> : null}
          {control}
          {warning}
        </details>
      );
    default:
      return <p>{txt.unknownBlock}</p>;
  }
}
function bashCommand(value: string): string {
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      "command" in parsed &&
      typeof parsed.command === "string"
    )
      return parsed.command;
  } catch {
    /* Show opaque native arguments as text. */
  }
  return value;
}
function BashCall({
  block,
  index,
  entryKey,
  agentId,
  revision,
  output,
  failureCause,
  running,
  onLogin,
  onCommand,
}: {
  block: HistoryBlock;
  onCommand?: (id: string, command: string) => void;
  index: number;
  entryKey: string;
  agentId?: string;
  revision?: string;
  output?: string;
  failureCause?: BashFailure;
  running: boolean;
  onLogin?: () => void;
}) {
  const [command, setCommand] = useState(block.text ?? "");
  const [error, setError] = useState(false);
  const [partial, setPartial] = useState(false);
  useEffect(() => {
    if (!block.readable || !agentId || !revision) return;
    const controller = new AbortController();
    const url = `/api/v1/agents/${agentId}/entries/${entryKey}/blocks/${index}?${new URLSearchParams({ revision, offset: "0", limit_bytes: "65536" })}`;
    void fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(readHistory)
      .then((value) => {
        if (
          !("chunk" in value) ||
          value.agent_id !== agentId ||
          value.native_revision !== revision ||
          value.entry_key !== entryKey ||
          value.block_index !== index ||
          value.offset !== 0 ||
          value.chunk.media_type !== "text/plain"
        )
          throw new Error("invalid block");
        if (!controller.signal.aborted) {
          setCommand(value.chunk.text ?? "");
          if (block.tool_call_id)
            onCommand?.(
              block.tool_call_id,
              bashCommand(value.chunk.text ?? "").split("\n")[0],
            );
          setPartial(!value.chunk.complete);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if ((error as Error).message === "identity_lost") onLogin?.();
        else setError(true);
      });
    return () => controller.abort();
  }, [
    block.readable,
    block.tool_call_id,
    agentId,
    revision,
    entryKey,
    index,
    onLogin,
    onCommand,
  ]);
  return (
    <>
      <BashToolCard
        command={bashCommand(command)}
        failureCause={failureCause}
        output={output}
        running={running}
      />
      {error ? <PiBoundary>{txt.commandFailed}</PiBoundary> : null}
      {partial ? <PiBoundary>{txt.commandPreviewEnds}</PiBoundary> : null}
    </>
  );
}
function FileUse({
  block,
  index,
  entryKey,
  agentId,
  revision,
  onLogin,
  result,
  live,
  expansion,
}: {
  block: HistoryBlock;
  index: number;
  entryKey: string;
  agentId?: string;
  revision?: string;
  onLogin?: () => void;
  result?: HistoryEntry;
  live?: LiveTool;
  expansion?: { get: () => boolean | undefined; set: (value: boolean) => void };
}) {
  const [argumentsText, setArgumentsText] = useState(block.text ?? "");
  const [error, setError] = useState(false);
  const [fullOutput, setFullOutput] = useState<string>();
  useEffect(() => {
    if (!block.readable || !agentId || !revision) return;
    const controller = new AbortController();
    void fullTextBlock(agentId, revision, entryKey, index, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setArgumentsText(value);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if ((error as Error).message === "identity_lost") onLogin?.();
        else setError(true);
      });
    return () => controller.abort();
  }, [block.readable, agentId, revision, entryKey, index, onLogin]);
  const resultIndex =
    result?.blocks?.findIndex((b) => b.type === "text" && b.readable) ?? -1;
  const resultKey = result?.entry_key;
  const resultRevision = result?.native_revision ?? revision;
  useEffect(() => {
    if (!agentId || !resultRevision || !resultKey || resultIndex < 0) return;
    const controller = new AbortController();
    void fullTextBlock(
      agentId,
      resultRevision,
      resultKey,
      resultIndex,
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) setFullOutput(value);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if ((error as Error).message === "identity_lost") onLogin?.();
        else setError(true);
      });
    return () => controller.abort();
  }, [agentId, resultRevision, resultKey, resultIndex, onLogin]);
  const output =
    fullOutput ??
    result?.blocks
      ?.filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("\n") ??
    live?.output;
  return (
    <PiToolUse
      name={block.tool_name ?? txt.tool}
      targetText={(() => {
        try {
          const a: unknown = JSON.parse(argumentsText);
          return a &&
            typeof a === "object" &&
            "path" in a &&
            typeof a.path === "string"
            ? a.path
            : undefined;
        } catch {
          return undefined;
        }
      })()}
      stat={fileStat(
        block.tool_name ?? "",
        argumentsText,
        output,
        !!result?.is_error || live?.state === "failed",
      )}
      state={
        result?.is_error
          ? "failed"
          : result
            ? "succeeded"
            : toolState(live?.state)
      }
      expansion={expansion}
      timing={live?.timing}
    >
      <FileToolCard
        name={block.tool_name ?? ""}
        argumentsText={argumentsText}
        output={output}
        failed={!!result?.is_error || live?.state === "failed"}
      />
      {error ? <PiBoundary>{txt.fileFailed}</PiBoundary> : null}
    </PiToolUse>
  );
}
/**
 * A reply's text in a turn. The streamed and the saved reply render through
 * this same element, so a turn that settles keeps its DOM and any selection
 * in it, also when the saved reply is only a preview of a long one.
 */
export function TurnText(props: Parameters<typeof ReadableBlock>[0]) {
  return (
    <div className="ah-ordered-blocks" data-reply-entry={props.entryKey}>
      <ReadableBlock {...props} loadMissingPreview />
    </div>
  );
}
function OrderedBlocks({
  blocks,
  entryKey,
  agentId,
  revision,
  onLogin,
  results,
  liveTools,
  toolName,
  toolExpansion,
  plainText = false,
  firstIndex = 0,
  attachedImages = false,
}: {
  plainText?: boolean | "user";
  /** The message's image attachments show as chips, so its image blocks are skipped. */
  attachedImages?: boolean;
  blocks: HistoryBlock[];
  /** The native index of the first block when these are a slice of an entry. */
  firstIndex?: number;
  toolExpansion?: (callId: string) => {
    get: () => boolean | undefined;
    set: (value: boolean) => void;
  };
  toolName?: string;
  liveTools?: Map<string, LiveTool>;
  results?: Map<string, HistoryEntry>;
  entryKey: string;
  agentId?: string;
  revision?: string;
  onLogin?: () => void;
}) {
  const [commands, setCommands] = useState<Record<string, string>>({});
  // Many large pictures in one entry show as one folded row until opened, so
  // the rest of the history reads past them (twenty screenshots are tens of
  // megabytes). A person's own attachments show as thumbnails instead.
  const [picturesOpen, setPicturesOpen] = useState(false);
  const pictures = attachedImages
    ? []
    : blocks.filter((block) => block.type === "image");
  const pictureBytes = pictures.reduce((sum, b) => sum + (b.bytes ?? 0), 0);
  const firstPicture = blocks.findIndex((block) => block.type === "image");
  const folded =
    !picturesOpen &&
    pictures.length >= collapsedImageCount &&
    pictureBytes >= collapsedImageBytes;
  const onCommand = useCallback(
    (id: string, text: string) =>
      setCommands((previous) =>
        previous[id] === text ? previous : { ...previous, [id]: text },
      ),
    [],
  );
  return (
    <div className="ah-ordered-blocks">
      {blocks.map((block, position) => {
        const index = firstIndex + position;
        if (attachedImages && block.type === "image") return null;
        if (folded && block.type === "image")
          return position === firstPicture ? (
            <div
              key={`${entryKey}:${revision}:pictures`}
              data-testid="history-pictures-folded"
              className="ah-collapsed-pictures"
            >
              <Icon name="image" width={16} height={16} aria-hidden="true" />
              <span className="ah-collapsed-pictures-text">
                {txt.picturesCollapsed(
                  pictures.length,
                  sizes.size(pictureBytes),
                )}
                <span className="ah-collapsed-pictures-detail">
                  {txt.picturesCollapsedDetail}
                </span>
              </span>
              <ControlButton
                data-testid="history-pictures-open"
                size="row"
                variant="quiet"
                onPress={() => setPicturesOpen(true)}
              >
                {txt.openPictures}
              </ControlButton>
            </div>
          ) : null;
        return block.type === "toolCall" &&
          block.tool_call_id &&
          ["read", "write", "edit"].includes(block.tool_name ?? "") ? (
          <FileUse
            key={`${entryKey}:${revision}:${block.tool_call_id}`}
            block={block}
            index={index}
            entryKey={entryKey}
            agentId={agentId}
            revision={revision}
            onLogin={onLogin}
            result={results?.get(block.tool_call_id)}
            live={liveTools?.get(block.tool_call_id)}
            expansion={toolExpansion?.(block.tool_call_id)}
          />
        ) : block.type === "toolCall" && block.tool_call_id ? (
          <ProcessAwareToolUse
            argumentsText={block.text}
            result={results
              ?.get(block.tool_call_id)
              ?.blocks?.filter((b) => b.type === "text")
              .map((b) => b.text ?? "")
              .join("\n")}
            key={`${entryKey}:${revision}:${block.tool_call_id}`}
            name={block.tool_name || txt.tool}
            stat={fileStat(
              block.tool_name ?? "",
              block.text ?? "",
              results
                ?.get(block.tool_call_id)
                ?.blocks?.filter((b) => b.type === "text")
                .map((b) => b.text ?? "")
                .join("\n"),
            )}
            failureCause={
              results?.get(block.tool_call_id)?.failure_cause ??
              liveTools?.get(block.tool_call_id)?.failureCause
            }
            serviceOutcomes={
              results?.has(block.tool_call_id)
                ? results.get(block.tool_call_id)?.tool_outcomes
                : liveTools?.get(block.tool_call_id)?.serviceOutcomes
            }
            keepMounted={block.tool_name === "bash"}
            timing={liveTools?.get(block.tool_call_id)?.timing}
            expansion={toolExpansion?.(block.tool_call_id)}
            targetText={
              block.tool_name === "bash"
                ? (commands[block.tool_call_id] ??
                  (block.text
                    ? bashCommand(block.text).split("\n")[0]
                    : undefined))
                : undefined
            }
            remoteHost={
              block.tool_name === "bash"
                ? sshTarget(
                    commands[block.tool_call_id] ??
                      bashCommand(block.text ?? ""),
                  )
                : undefined
            }
            state={toolOutcome(
              results?.get(block.tool_call_id),
              liveTools?.get(block.tool_call_id),
            )}
          >
            {block.tool_name === "process" ? (
              <ProcessStartCard
                argumentsText={block.text ?? ""}
                result={
                  results
                    ?.get(block.tool_call_id)
                    ?.blocks?.filter((b) => b.type === "text")
                    .map((b) => b.text ?? "")
                    .join("\n") ?? liveTools?.get(block.tool_call_id)?.output
                }
              />
            ) : block.tool_name === "bash" ? (
              <BashCall
                failureCause={
                  results?.get(block.tool_call_id)?.failure_cause ??
                  liveTools?.get(block.tool_call_id)?.failureCause
                }
                onCommand={onCommand}
                block={block}
                index={index}
                entryKey={entryKey}
                agentId={agentId}
                revision={revision}
                output={
                  results
                    ?.get(block.tool_call_id)
                    ?.blocks?.filter((b) => b.type === "text")
                    .map((b) => b.text ?? "")
                    .join("\n") ?? liveTools?.get(block.tool_call_id)?.output
                }
                running={!results?.has(block.tool_call_id)}
              />
            ) : (
              <>
                <ReadableBlock
                  plainText={plainText}
                  block={block}
                  index={index}
                  entryKey={entryKey}
                  agentId={agentId}
                  revision={revision}
                  onLogin={onLogin}
                />
                {liveTools?.get(block.tool_call_id)?.output &&
                !results?.has(block.tool_call_id) ? (
                  <>
                    <strong>{txt.latestUpdate}</strong>
                    <pre>{liveTools.get(block.tool_call_id)?.output}</pre>
                  </>
                ) : null}
                {results?.get(block.tool_call_id) ? (
                  <>
                    <strong>{txt.result}</strong>
                    <ResultBlocks
                      entry={results.get(block.tool_call_id) as HistoryEntry}
                      agentId={agentId}
                      revision={revision}
                      onLogin={onLogin}
                    />
                  </>
                ) : null}
              </>
            )}
          </ProcessAwareToolUse>
        ) : (
          <ReadableBlock
            plainText={plainText}
            hasImage={attachedImages || blocks.some((b) => b.type === "image")}
            key={`${entryKey}:${revision}:${index}`}
            block={block}
            toolName={toolName}
            index={index}
            entryKey={entryKey}
            agentId={agentId}
            revision={revision}
            onLogin={onLogin}
          />
        );
      })}
    </div>
  );
}

// pi-processes sends XML-shaped plain text, not HTML/Markdown. Select only
// its human summary for the heading; keep the full public content inspectable.
function processSummary(entry: HistoryEntry): string | undefined {
  if (entry.entry_type || entry.blocks?.length !== 1) return;
  const text = entry.blocks[0].text;
  if (
    !text?.startsWith("<process_event ") ||
    !text.trimEnd().endsWith("</process_event>")
  )
    return;
  const summary = /<summary>([\s\S]*?)<\/summary>/.exec(text)?.[1];
  return summary?.replace(
    /&(lt|gt|quot|apos|amp);/g,
    (_, entity: string) =>
      ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[entity] ?? "",
  );
}

export function Entry({
  entry,
  pending,
  onLogin,
  agentId,
  revision,
  results,
  liveTools,
  toolExpansion,
  workspaceId,
}: {
  entry: HistoryEntry;
  /** Local presentation only; never enters the native-history store. */
  pending?: {
    waiting?: "waiting" | "failed";
    delivery?: "pending" | "accepted";
    label?: string;
  };
  toolExpansion?: (callId: string) => {
    get: () => boolean | undefined;
    set: (value: boolean) => void;
  };
  liveTools?: Map<string, LiveTool>;
  results?: Map<string, HistoryEntry>;
  onLogin?: () => void;
  agentId?: string;
  revision?: string;
  workspaceId?: string;
}) {
  const chooseRewind = useContext(ChooseRewindContext);
  const questions = useText(openQuestionsText);
  if (entry.entry_type === "open_question") {
    return (
      <aside className="ah-pi-extension" role="note">
        <span>{questions.asked}</span>
        <p>{entry.content.text}</p>
      </aside>
    );
  }
  if (entry.entry_type === "question_moved") {
    return (
      <aside
        className="ah-pi-extension"
        role="note"
        data-testid="question-moved"
      >
        {workspaceId && entry.question_moved ? (
          <a
            href={`/workspaces/${workspaceId}?conversation=pi:${entry.question_moved.to}`}
          >
            {questions.moved}
          </a>
        ) : (
          <span>{questions.moved}</span>
        )}
      </aside>
    );
  }
  if (entry.runs_moved) {
    return (
      <RunsMovedMarker fact={entry.runs_moved} workspaceId={workspaceId} />
    );
  }
  if (entry.ai_rule) {
    const rule = aiRule(entry.ai_rule);
    if (rule)
      return (
        <ServiceFailureRow
          status="blocked"
          data-testid="ai-rule-refusal"
          data-reply-entry={entry.entry_key}
          message={refusalReason("capability_off", 409, rule)}
        />
      );
  }
  if (entry.notice) return <NoticeEntry notice={entry.notice} />;
  if (entry.restart)
    return (
      <RestartNoticeMarker notice={entry.restart} timestamp={entry.timestamp} />
    );
  if (entry.wait_reminder)
    return <WaitReminderMarker reminder={entry.wait_reminder} />;
  if (entry.scheduled_wake)
    return <WakeLineMarker line={entry.scheduled_wake} />;
  if (entry.upgrade_notice)
    return <UpgradeNoticeLine line={entry.upgrade_notice} />;
  const processBlocks = entry.blocks?.filter((b) => b.type === "process_event");
  if (processBlocks?.length)
    return (
      <>
        {processBlocks.map((b, i) =>
          b.process_event ? (
            <ProcessCompletion
              // biome-ignore lint/suspicious/noArrayIndexKey: Native block indexes identify immutable history blocks.
              key={`${entry.entry_key}:${i}`}
              event={b.process_event}
            />
          ) : null,
        )}
      </>
    );
  const content = entry.content;
  // The native wrapper contains private source metadata. Copy a portable
  // invocation instead; this reconstructs intent, not the original command bytes.
  const copy = () =>
    void navigator.clipboard?.writeText(
      entry.skill
        ? `/skill:${entry.skill.name}${content.text ? ` ${content.text}` : ""}`
        : content.text,
    );
  const notificationSummary = processSummary(entry);
  return (
    <>
      {entry.kind === "user" ? (
        <UserMessage
          sourceText={content.text}
          speaker={entry.scheduled_run ? scheduler() : undefined}
          at={!pending ? atOf(entry) : undefined}
          onCopy={copy}
          actions={
            !pending && chooseRewind ? (
              <RewindMenu
                testId={`message-menu-${entry.entry_key}`}
                onChoose={() => chooseRewind(entry)}
              />
            ) : undefined
          }
          quote={
            entry.reply_to ? (
              <SentQuote
                entryKey={entry.reply_to.entry_key}
                excerpt={entry.reply_to.excerpt}
                offer={entry.reply_to.offer}
              />
            ) : undefined
          }
          waiting={pending?.waiting}
          delivery={pending?.delivery}
          deliveryState={pending?.label}
          skill={
            entry.skill && entry.blocks?.[0]?.type === "text" ? (
              <SkillInvocation
                name={entry.skill.name}
                description={entry.skill.description}
              >
                <ReadableBlock
                  block={entry.blocks[0]}
                  index={0}
                  entryKey={entry.entry_key}
                  agentId={agentId}
                  revision={entry.native_revision ?? revision}
                  onLogin={onLogin}
                />
              </SkillInvocation>
            ) : undefined
          }
        >
          {entry.skill || entry.blocks?.length ? (
            <>
              {entry.skill ? (
                <ReadableBlock
                  block={{
                    type: "text",
                    text: content.text,
                    readable: !content.complete,
                  }}
                  index={0}
                  part="skill_arguments"
                  plainText="user"
                  entryKey={entry.entry_key}
                  agentId={agentId}
                  revision={entry.native_revision ?? revision}
                  onLogin={onLogin}
                />
              ) : null}
              {entry.blocks?.length ? (
                <OrderedBlocks
                  plainText="user"
                  // The host gives Pi each attached image as an image block
                  // too; the chip already shows it and opens the preview.
                  attachedImages={attachmentsIn(content.text).some(
                    (a) => a.image,
                  )}
                  firstIndex={entry.skill ? 1 : 0}
                  blocks={entry.skill ? entry.blocks.slice(1) : entry.blocks}
                  results={results}
                  liveTools={liveTools}
                  toolExpansion={toolExpansion}
                  entryKey={entry.entry_key}
                  agentId={agentId}
                  revision={entry.native_revision ?? revision}
                  onLogin={onLogin}
                />
              ) : undefined}
            </>
          ) : undefined}
        </UserMessage>
      ) : null}
      {/* Native history omits the stop reason; a saved tool-use message may
          precede the rest of a still-running turn. */}
      {entry.kind === "assistant" ? (
        <AssistantMessage
          onCopy={copy}
          streamState={entry.stop_reason === "error" ? "failed" : undefined}
        >
          {entry.stop_reason === "error" &&
          (entry.refused_by || entry.turn_failure) ? (
            <TurnFailureLine
              entry={entry}
              message={failedTurnLine(entry) ?? ""}
            />
          ) : entry.blocks ? (
            <OrderedBlocks
              blocks={entry.blocks}
              results={results}
              liveTools={liveTools}
              toolExpansion={toolExpansion}
              entryKey={entry.entry_key}
              agentId={agentId}
              revision={entry.native_revision ?? revision}
              onLogin={onLogin}
            />
          ) : (
            <Markdown text={content.text} />
          )}
        </AssistantMessage>
      ) : null}
      {entry.kind === "assistant" &&
      entry.stop_reason === "error" &&
      !failedTurnLine(entry) &&
      (!entry.provider_limit || entry.provider_limit.warning) ? (
        <ServiceFailureRow status="info" message={txt.unclassifiedFailure} />
      ) : null}
      {entry.provider_limit ? (
        <ProviderLimitNotice limit={entry.provider_limit} />
      ) : null}
      {entry.kind === "tool" ? (
        <PiToolUse
          name={entry.content.text.split("\n", 1)[0] || txt.tool}
          state={toolOutcome(entry)}
          serviceOutcomes={entry.tool_outcomes}
          timing={
            entry.tool_call_id
              ? liveTools?.get(entry.tool_call_id)?.timing
              : undefined
          }
        >
          <ResultBlocks
            entry={entry}
            agentId={agentId}
            revision={revision}
            onLogin={onLogin}
          />
        </PiToolUse>
      ) : null}
      {entry.kind === "bash" ? (
        <CommandRun
          label={txt.localCommand}
          source="history"
          command={entry.blocks?.[0]?.text ?? ""}
          excludeFromContext={entry.exclude_from_context ?? false}
          state={
            entry.cancelled
              ? "cancelled"
              : entry.exit_code !== undefined
                ? "finished"
                : "uncertain"
          }
          exitCode={entry.exit_code}
          output=""
        >
          {entry.blocks?.[0]?.readable ? (
            <div className="ah-cmd-output-block">
              <strong>{txt.command}</strong>
              <ReadableBlock
                plainText="command"
                block={entry.blocks[0]}
                index={0}
                entryKey={entry.entry_key}
                agentId={agentId}
                revision={entry.native_revision ?? revision}
                onLogin={onLogin}
              />
            </div>
          ) : null}
          {entry.blocks?.slice(1).map((block, index) => (
            <div
              className="ah-cmd-output-block"
              // biome-ignore lint/suspicious/noArrayIndexKey: Native output block positions are stable within an entry.
              key={`${entry.entry_key}:${index + 1}`}
            >
              <ReadableBlock
                plainText="command"
                block={block}
                index={index + 1}
                entryKey={entry.entry_key}
                agentId={agentId}
                revision={entry.native_revision ?? revision}
                onLogin={onLogin}
              />
            </div>
          ))}
          {!entry.blocks?.slice(1).length ? (
            <OutputBox text={txt.noOutput} />
          ) : null}
          {entry.output_truncated ? (
            <PiBoundary>{txt.outputTruncated}</PiBoundary>
          ) : null}
        </CommandRun>
      ) : null}
      {entry.kind === "unknown" ? (
        entry.entry_type || entry.blocks?.length ? (
          <aside
            className={entry.entry_type ? "ah-pi-marker" : "ah-pi-extension"}
            role="note"
          >
            <span>
              {(txt.markers as Record<string, string>)[
                entry.entry_type ?? ""
              ] ??
                (entry.entry_type
                  ? txt.agentMarker
                  : notificationSummary
                    ? txt.processNotice
                    : txt.extensionMessage)}
            </span>
            {notificationSummary ? <p>{notificationSummary}</p> : null}
            {entry.blocks?.length ? (
              notificationSummary ? (
                <details>
                  <summary>{txt.noticeContent}</summary>
                  <OrderedBlocks
                    plainText
                    blocks={entry.blocks}
                    entryKey={entry.entry_key}
                    agentId={agentId}
                    revision={entry.native_revision ?? revision}
                    onLogin={onLogin}
                  />
                </details>
              ) : (
                <OrderedBlocks
                  plainText={!entry.entry_type}
                  blocks={entry.blocks}
                  entryKey={entry.entry_key}
                  agentId={agentId}
                  revision={entry.native_revision ?? revision}
                  onLogin={onLogin}
                />
              )
            ) : null}
          </aside>
        ) : (
          <UnknownEvent
            kindLabel={txt.agentEvent}
            safeSummary={txt.unsupported(entry.entry_type ?? txt.unknownType)}
            // The host gives an unknown entry no text; copy what is shown.
            onCopy={() =>
              void navigator.clipboard?.writeText(
                txt.unsupported(entry.entry_type ?? txt.unknownType),
              )
            }
          />
        )
      ) : null}
    </>
  );
}
function ResultBlocks({
  entry,
  agentId,
  revision,
  onLogin,
}: {
  entry: HistoryEntry;
  agentId?: string;
  revision?: string;
  onLogin?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  if (entry.blocks?.length)
    return (
      <OrderedBlocks
        blocks={entry.blocks}
        toolName={entry.content.text.split("\n", 1)[0] || txt.tool}
        entryKey={entry.entry_key}
        agentId={agentId}
        revision={entry.native_revision ?? revision}
        onLogin={onLogin}
      />
    );
  const text = entry.content.text;
  return (
    <div className="ah-pi-result">
      <pre>{expanded ? text : text.slice(0, 12000)}</pre>
      {text.length > 12000 ? (
        <>
          <PiBoundary>{txt.previewEndsShort}</PiBoundary>
          <Button
            data-testid="history-output-toggle"
            size="row"
            label={expanded ? txt.collapseOutput : txt.showOutput}
            onPress={() => setExpanded(!expanded)}
          />
        </>
      ) : null}
    </div>
  );
}

/** A saved result decides; before it, the live event does. */
function toolOutcome(result?: HistoryEntry, live?: LiveTool) {
  if (result)
    return result.is_error
      ? toolStopped(result.failure_cause)
        ? "cancelled"
        : "failed"
      : "succeeded";
  const state = toolState(live?.state);
  return state === "failed" && toolStopped(live?.failureCause)
    ? "cancelled"
    : state;
}

// Place results at their native call position; an orphan result (e.g. the
// previous history page holds the call) still has its own accessible row.
function toolState(
  state?: string,
): "forming" | "running" | "succeeded" | "failed" | "cancelled" | "unknown" {
  return state === "forming" ||
    state === "running" ||
    state === "succeeded" ||
    state === "failed" ||
    state === "cancelled"
    ? state
    : "unknown";
}
export type LiveTool = {
  timing?: ToolTiming;
  state?: string;
  output?: string;
  failureCause?: BashFailure;
  serviceOutcomes?: HistoryEntry["tool_outcomes"];
};

export function useHistoryLiveTools(
  entries: HistoryEntry[],
  finished: ReadonlyMap<string, ToolTiming> | undefined,
  liveItems: readonly (LiveTool & { kind: string; callId?: string })[],
) {
  const calls = useMemo(
    () =>
      new Set(
        entries.flatMap((entry) => [
          entry.tool_call_id,
          ...(entry.blocks ?? []).map((block) => block.tool_call_id),
        ]),
      ),
    [entries],
  );
  const next = new Map<string, LiveTool>();
  for (const [id, timing] of finished ?? [])
    if (calls.has(id)) next.set(id, { timing });
  for (const {
    kind,
    callId,
    timing,
    state,
    output,
    failureCause,
    serviceOutcomes,
  } of liveItems)
    if (kind === "tool" && callId && calls.has(callId))
      next.set(callId, {
        timing,
        state,
        output,
        failureCause,
        serviceOutcomes,
      });
  const [tools, setTools] = useState(next);
  // Text deltas rebuild the provisional items too. Only tool facts displayed
  // in native history can invalidate the saved projection.
  if (
    tools.size !== next.size ||
    [...next].some(([id, tool]) => {
      const old = tools.get(id);
      return (
        !old ||
        old.state !== tool.state ||
        old.output !== tool.output ||
        old.serviceOutcomes?.join() !== tool.serviceOutcomes?.join() ||
        old.timing?.startedAt !== tool.timing?.startedAt ||
        old.timing?.finishedAt !== tool.timing?.finishedAt ||
        old.failureCause?.kind !== tool.failureCause?.kind ||
        old.failureCause?.amount !== tool.failureCause?.amount ||
        old.failureCause?.status_line !== tool.failureCause?.status_line
      );
    })
  ) {
    setTools(next);
    return next;
  }
  return tools;
}

/**
 * The aborted replies a server restart cut rather than the person. Pi saves
 * both alike; the host tells them apart. The catch-up Habitat gave the agent
 * after a restart says whether the turn Pi was working on never finished
 * (interrupted_turn). That turn is the one the catch-up's run continues: the
 * turn before the person's message that woke it, or the turn just before an
 * automatic wake. While the conversation still rests, the snapshot says the
 * same of its latest turn. Either way the cut turn is named only when it
 * ended in an aborted reply; a prompt Pi never answered has no stop to show.
 */
function restartCutReplies(entries: HistoryEntry[], lastCut?: boolean) {
  const cut = new Set<string>();
  // The current turn's aborted reply, the previous turn's, and whether the
  // newest conversation message is the person's.
  let current: string | undefined;
  let previous: string | undefined;
  let afterPerson = false;
  for (const entry of entries) {
    if (entry.kind === "user") {
      previous = current;
      current = undefined;
      afterPerson = true;
    } else if (entry.kind === "assistant") {
      current = entry.stop_reason === "aborted" ? entry.entry_key : undefined;
      afterPerson = false;
    } else if (entry.restart) {
      const continued = afterPerson ? previous : current;
      if (
        continued &&
        entry.restart.interrupted_turn &&
        entry.restart.stopped?.cause === "restart"
      )
        cut.add(continued);
    }
  }
  if (lastCut && !afterPerson && current) cut.add(current);
  return cut;
}

export function timelineItems(...args: Parameters<typeof savedTimeline>) {
  return savedTimeline(...args).items;
}

/** The day separator standing in front of the person's messages that
 * native history has not saved yet, or none when the last saved entry is
 * already on today's day. A message being sent is today's by definition,
 * so its separator is drawn with it: the saved message then arrives under
 * a separator that is already there and does not move. */
export function unsavedDayItem(lastDay: number | undefined, now = Date.now()) {
  if (localDay(now) === lastDay) return undefined;
  return {
    id: "day:unsaved",
    kind: "day",
    content: <DaySeparator at={now} />,
  };
}

/** The timeline's items and the day of the last saved entry drawn, which
 * decides whether the next message begins a new day. */
export function savedTimeline(
  entries: HistoryEntry[],
  onLogin?: () => void,
  agentId?: string,
  revision?: string,
  liveTools?: Map<string, LiveTool>,
  toolExpansion?: (callId: string) => {
    get: () => boolean | undefined;
    set: (value: boolean) => void;
  },
  live?: LiveTurnInput,
  /** Palaa tähän's chosen message: it and what follows dim while the
   * sheet is open. */
  dimFrom?: string,
  /** The host says the conversation rests after a server restart cut its
   * latest turn (snapshot rest cause restart with interrupted_turn). */
  restartCut?: boolean,
  /** Whether the last commit drew this turn as the running turn. */
  wasRunning?: (id: string) => boolean,
  handoffFrom?: { workspace: string; previous: string },
  /** The conversation is shared with other people (snapshot fact). */
  sharedConversation?: boolean,
  workspaceId?: string,
) {
  return prepareSavedTimeline(
    entries,
    onLogin,
    agentId,
    revision,
    liveTools,
    toolExpansion,
    dimFrom,
    restartCut,
    handoffFrom,
    sharedConversation,
    workspaceId,
  ).withLiveTail(live, wasRunning);
}

/** Prepare from the current native history, then replace only the row that
 * actually carries the unsaved tail. A new history read always projects anew. */
export function prepareSavedTimeline(
  entries: HistoryEntry[],
  onLogin?: () => void,
  agentId?: string,
  revision?: string,
  liveTools?: Map<string, LiveTool>,
  toolExpansion?: Parameters<typeof savedTimeline>[5],
  dimFrom?: string,
  restartCut?: boolean,
  handoffFrom?: { workspace: string; previous: string },
  /** The conversation is shared with other people (snapshot fact). */
  sharedConversation?: boolean,
  workspaceId?: string,
  showOffers?: ReadonlyMap<string, React.ReactNode>,
  scheduleMemoryState?: ScheduleMemoryState,
) {
  // An older page can arrive before recovery, and the resolving reply can
  // arrive separately through the journal. Reconcile only the named attempts.
  const superseded = new Set<string>();
  let reconciled: HistoryEntry[] | undefined;
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.kind !== "assistant") continue;
    if (
      entry.provider_limit &&
      !entry.provider_limit.warning &&
      superseded.has(entry.entry_key)
    ) {
      reconciled ??= entries.slice();
      reconciled[i] = { ...entry, provider_limit: undefined };
    }
    for (const key of entry.provider_limit_supersedes ?? [])
      superseded.add(key);
  }
  entries = reconciled ?? entries;
  const latestCompaction = entries.findLast(
    (entry) => entry.entry_type === "compaction",
  );
  const cutByRestart = restartCutReplies(entries, restartCut);
  // A shared conversation's stopped line names nobody, since the page cannot
  // know which of its people pressed Stop. The snapshot's joined people say
  // so even when the loaded history has no membership line or participant
  // message, and either history entry marks it shared too.
  const shared =
    sharedConversation ||
    entries.some(
      (entry) => entry.participant_message || entry.conversation_line,
    );
  const {
    order: nativeOrder,
    calls,
    results,
    markers,
    visible,
    attachedTo,
    deferred,
  } = historyWork(entries);
  // Every agent message this conversation holds, by id, for a quote's
  // accessible name; and the message drawn last, so a quote of the message
  // directly above it is not repeated.
  const messages = new Map<string, QuotedMessage>();
  for (const entry of entries) {
    if (entry.agent_message)
      messages.set(entry.agent_message.message_id, {
        peerId: entry.agent_message.from_agent_id,
        title: entry.agent_message.title,
        at: savedAt(entry),
      });
    for (const sent of sentAgentMessages(entry))
      messages.set(sent.message_id, {
        self: true,
        at: savedAt(entry),
      });
  }
  // The message last drawn and the timeline item it is in: a quote hides
  // when its original is that message and nothing was drawn after it.
  let lastMessage: { id: string; item: number } | undefined;
  const justAbove = (id?: string) =>
    !!id && lastMessage?.id === id && lastMessage.item >= items.length - 1;
  const items: {
    id: string;
    kind: string;
    content: React.ReactNode;
    /** Native key of the rendered timeline row. */
    awayEntry?: string;
    /** Latest history entry represented by a grouped row. */
    awayThrough?: string;
    /** Native entries owned by the row, not a contiguous history range. */
    awayMembers?: readonly string[];
    /** The last message in a turn, distinct from its trailing tool results. */
    messageThrough?: string;
    /** This turn carries the live part of the running turn. */
    live?: boolean;
  }[] = [];
  let turn: HistoryEntry[] = [];
  const attachments = new Map<HistoryEntry, HistoryEntry[]>();
  const afterTurn: (typeof items)[number][] = [];
  const flushAfterTurn = () => {
    for (const item of afterTurn) items.push(item);
    afterTurn.length = 0;
  };
  // A turn is named after the person's message that started it, so the
  // running turn keeps its identity when its first saved entry arrives.
  let turnId: string | undefined;
  let turnStart: number | undefined;
  const steps = (entry: HistoryEntry): TurnStep[] => {
    const blocks: HistoryBlock[] = entry.blocks?.length
      ? entry.blocks
      : entry.content.text
        ? [{ type: "text", text: entry.content.text }]
        : [];
    const revisionOf = entry.native_revision ?? revision;
    const at = savedAt(entry);
    const node = (block: HistoryBlock, index: number) => (
      <OrderedBlocks
        blocks={[block]}
        firstIndex={index}
        entryKey={entry.entry_key}
        results={results}
        liveTools={liveTools}
        toolExpansion={toolExpansion}
        agentId={agentId}
        revision={revisionOf}
        onLogin={onLogin}
      />
    );
    // A reply answers the whole saved message; its first text carries the
    // corner control (reply-to-message).
    const firstText = blocks.findIndex(
      (b) => b.type === "text" && (b.text?.trim() || b.readable),
    );
    return blocks.flatMap((block, index): TurnStep[] => {
      const key = `${entry.entry_key}:${index}`;
      const sent =
        block.type === "toolCall" && block.tool_call_id
          ? sentAgentMessages(results.get(block.tool_call_id))
          : [];
      if (sent.length) {
        const result = results.get(block.tool_call_id ?? "");
        return sent.map((fact, sentIndex): TurnStep => {
          const hideQuote = justAbove(fact.quote?.message_id);
          lastMessage = { id: fact.message_id, item: items.length };
          return {
            kind: "message",
            key:
              sent.length === 1
                ? key
                : `${key}:${sentIndex}:${fact.message_id}`,
            at,
            node: (
              <SentAgentMessageRow
                messageId={fact.message_id}
                state={fact.state}
                delivery={fact.delivery}
                peerId={fact.to}
                peerTitle={fact.title}
                peerWorkspace={fact.workspace_id}
                at={result ? savedAt(result) : undefined}
                text={fact.text}
                truncated={fact.text_truncated}
                quote={fact.quote}
                quoted={
                  fact.quote ? messages.get(fact.quote.message_id) : undefined
                }
                hideQuote={hideQuote}
              />
            ),
          };
        });
      }
      lastMessage = undefined;
      if (block.type === "text")
        return [
          {
            kind: "text",
            key,
            text: block.text ?? "",
            readable: block.readable,
            replyEntry:
              entry.kind === "assistant" && index === firstText
                ? entry.entry_key
                : undefined,
            at,
            node: (
              <TurnText
                block={block}
                index={index}
                entryKey={entry.entry_key}
                agentId={agentId}
                revision={revisionOf}
                onLogin={onLogin}
              />
            ),
          },
        ];
      if (block.type === "thinking")
        return [{ kind: "thinking", key, at, node: node(block, index) }];
      if (block.type === "toolCall")
        return [
          {
            kind: "tool",
            key,
            at,
            failed:
              !!block.tool_call_id &&
              toolOutcome(
                results.get(block.tool_call_id),
                liveTools?.get(block.tool_call_id),
              ) === "failed",
            node: node(block, index),
          },
        ];
      return [{ kind: "other", key, at, node: node(block, index) }];
    });
  };
  const endsTurn = (entry: HistoryEntry | undefined) =>
    entry?.blocks?.at(-1)?.type === "text" ||
    (!!entry && !entry.blocks?.length && !!entry.content.text);
  let replaceTail:
    | ((
        live: LiveTurnInput,
        wasRunning?: (id: string) => boolean,
      ) => typeof items)
    | undefined;
  const flush = (last = false) => {
    if (!turn.length) return;
    const group = turn;
    turn = [];
    const id = turnId ?? group[0].entry_key;
    // The person's message this group answers, when it starts the turn.
    const userKey = turnId?.startsWith("turn:") ? turnId.slice(5) : undefined;
    const startedAt = turnStart;
    turnId = turnStart = undefined;
    const ended = endsTurn(group.at(-1));
    // A refused sign-in is one short row: the warning above the field says
    // the rest, and the provider's own words stay in native history. A
    // failure the host could name otherwise says what it was and what to do.
    const lastEntry = group[group.length - 1];
    const failure =
      lastEntry.stop_reason === "error" ? failedTurnLine(lastEntry) : undefined;
    const drawn = failure ? group.slice(0, -1) : group;
    // A turn counts once, but results and outgoing letters sit at their
    // call, not at their later native position. Include them in its extent.
    let through = lastEntry;
    const members = group.map((entry) => entry.entry_key);
    for (const entry of drawn) {
      for (const block of entry.blocks ?? []) {
        const result =
          block.type === "toolCall" && block.tool_call_id
            ? results.get(block.tool_call_id)
            : undefined;
        if (result) {
          members.push(result.entry_key);
          if (
            (nativeOrder.get(result) ?? -1) > (nativeOrder.get(through) ?? -1)
          )
            through = result;
        }
      }
    }
    const savedSteps = group.flatMap((entry): TurnStep[] => [
      ...(failure && entry === lastEntry ? [] : steps(entry)),
      ...(attachments.get(entry) ?? []).flatMap((attachment): TurnStep[] => {
        members.push(attachment.entry_key);
        if (
          (nativeOrder.get(attachment) ?? -1) > (nativeOrder.get(through) ?? -1)
        )
          through = attachment;
        if (!attachment.notice) return [];
        lastMessage = undefined;
        return [
          {
            kind: "attachment",
            key: attachment.entry_key,
            node: <NoticeEntry notice={attachment.notice} />,
          },
        ];
      }),
    ]);
    attachments.clear();
    const show = userKey ? showOffers?.get(userKey) : undefined;
    if (show)
      savedSteps.push({
        kind: "attachment",
        key: `show:${userKey}`,
        node: show,
      });
    const notices = group.flatMap((entry): TurnStep[] =>
      entry.provider_limit
        ? [
            {
              kind: "notice",
              key: `${entry.entry_key}:limit`,
              node: <ProviderLimitNotice limit={entry.provider_limit} />,
            },
          ]
        : [],
    );
    if (
      lastEntry.stop_reason === "error" &&
      !failure &&
      // A limit retired by a successful retry is not an unclassified error.
      !superseded.has(lastEntry.entry_key) &&
      !group.some(
        (entry) => entry.provider_limit && !entry.provider_limit.warning,
      )
    ) {
      notices.push({
        kind: "notice",
        key: `${lastEntry.entry_key}:failure`,
        node: (
          <ServiceFailureRow status="info" message={txt.unclassifiedFailure} />
        ),
      });
    }
    const row = (live?: LiveTurnInput): (typeof items)[number] => ({
      id,
      kind: "assistant",
      awayEntry: group[0].entry_key,
      awayThrough: through.entry_key,
      awayMembers: members,
      messageThrough: group.findLast((entry) => entry.kind === "assistant")
        ?.entry_key,
      live: !!live || undefined,
      content: (
        <AgentTurn
          startedAt={startedAt}
          failed={group.at(-1)?.stop_reason === "error"}
          failure={
            failure ? (
              <TurnFailureLine entry={lastEntry} message={failure} />
            ) : undefined
          }
          stopped={
            group.at(-1)?.stop_reason === "aborted"
              ? {
                  at: savedAt(group[group.length - 1]),
                  by: cutByRestart.has(group[group.length - 1].entry_key)
                    ? "restart"
                    : undefined,
                  shared,
                }
              : undefined
          }
          steps={[
            ...savedSteps,
            ...(live && !ended ? live.steps : []),
            ...notices,
          ]}
          working={live?.working ?? false}
          activity={live?.activity}
          workPreview={live?.workPreview}
          duration={live?.duration}
          changes={(reserve) => (
            <TurnChangesSource
              entries={group}
              results={results}
              agentId={agentId}
              revision={revision}
              startedAt={startedAt}
              userKey={userKey}
              reserveRow={reserve && last && ended}
            />
          )}
          browser={
            <TurnBrowserSource
              entries={group}
              results={results}
              agentId={agentId}
              revision={revision}
              working={!!live?.working}
              order={nativeOrder.get(through) ?? entries.length}
            />
          }
        />
      ),
    });
    const index = items.length;
    items.push(row());
    if (last && lastEntry.stop_reason !== "error") {
      replaceTail = (live, wasRunning) => {
        // The last saved reply can arrive before the idle status. Keep the
        // running row until the run ends, without repeating its live text.
        if (ended && !(live.working && wasRunning?.(id))) return items;
        return items.with(index, dim(row(live), index));
      };
    }
    flushAfterTurn();
  };
  // conversation-times: the day of the last saved entry drawn. A turn
  // begins on a new day when its first message's day differs from it, so a
  // turn that runs past midnight stays whole and the next one says the day.
  let lastDay: number | undefined;
  const daySeparator = (entry: HistoryEntry) => {
    const at = savedAt(entry);
    if (at === undefined) return;
    const day = localDay(at);
    if (day !== lastDay)
      items.push({
        id: `day:${entry.entry_key}`,
        kind: "day",
        content: <DaySeparator at={at} />,
      });
  };
  for (const entry of visible) {
    const owner = attachedTo.get(entry);
    if (owner) {
      const owned = attachments.get(owner) ?? [];
      owned.push(entry);
      attachments.set(owner, owned);
      continue;
    }
    // Bookkeeping can arrive during tool execution; don't split the turn.
    if (deferred.has(entry)) {
      afterTurn.push(
        entry.schedule_change
          ? {
              id: `schedule-change:${entry.entry_key}`,
              kind: "habitat-line",
              content: <ScheduleChangeLine fact={entry.schedule_change} />,
            }
          : {
              id: entry.entry_key,
              kind: entry.kind,
              awayEntry: entry.entry_key,
              content: <Entry entry={entry} workspaceId={workspaceId} />,
            },
      );
      if (!turn.length) flushAfterTurn();
      continue;
    }
    if (entry.entry_type === "handoff_opening") {
      flush();
      daySeparator(entry);
      turnId = `turn:${entry.entry_key}`;
      turnStart = savedAt(entry);
      items.push({
        id: entry.entry_key,
        kind: "user",
        awayEntry: entry.entry_key,
        content: (
          <HandoffOpening text={entry.content.text} from={handoffFrom} />
        ),
      });
      lastDay = dayOf(entry) ?? lastDay;
      continue;
    }
    // A shared conversation's participant message starts a turn as the
    // owner's message does; Habitat's line stands between turns.
    if (entry.participant_message) {
      flush();
      daySeparator(entry);
      turnId = `turn:${entry.entry_key}`;
      turnStart = savedAt(entry);
      const at = savedAt(entry);
      items.push({
        id: entry.entry_key,
        kind: "participant",
        awayEntry: entry.entry_key,
        content: (
          <ParticipantMessage
            fact={entry.participant_message}
            at={at === undefined ? undefined : messageClock(at)}
          >
            {entry.blocks?.map((block, index) =>
              block.type === "image" ? (
                <ReadableBlock
                  // biome-ignore lint/suspicious/noArrayIndexKey: the native block index is its address.
                  key={`${entry.entry_key}:${index}`}
                  picture
                  block={block}
                  index={index}
                  entryKey={entry.entry_key}
                  agentId={agentId}
                  revision={revision}
                  onLogin={onLogin}
                />
              ) : null,
            )}
          </ParticipantMessage>
        ),
      });
      lastDay = dayOf(entry) ?? lastDay;
      continue;
    }
    // A message from another conversation starts a turn as the person's
    // message does, in the person's message geometry with its sender named.
    // It is never drawn as the person's own words.
    if (entry.kind === "user" && entry.agent_message) {
      flush();
      daySeparator(entry);
      turnId = `turn:${entry.entry_key}`;
      turnStart = savedAt(entry);
      const fact = entry.agent_message;
      const hideQuote = justAbove(fact.quote?.message_id);
      lastMessage = { id: fact.message_id, item: items.length };
      items.push({
        id: entry.entry_key,
        kind: "user",
        awayEntry: entry.entry_key,
        content: (
          <AgentLetter
            messageId={fact.message_id}
            peerId={fact.from_agent_id}
            peerTitle={fact.title}
            peerWorkspace={fact.workspace_id}
            at={savedAt(entry)}
            text={entry.content.text}
            truncated={!entry.content.complete}
            quote={fact.quote}
            quoted={
              fact.quote ? messages.get(fact.quote.message_id) : undefined
            }
            hideQuote={hideQuote}
          />
        ),
      });
      lastDay = dayOf(entry) ?? lastDay;
      continue;
    }
    if (entry.conversation_line) {
      flush();
      items.push({
        id: entry.entry_key,
        kind: "habitat-line",
        awayEntry: entry.entry_key,
        content: <ConversationLine fact={entry.conversation_line} />,
      });
      continue;
    }
    if (entry.kind === "rewind") {
      flush();
      items.push({
        id: entry.entry_key,
        kind: "rewind",
        awayEntry: entry.entry_key,
        content: <RewindEntryRow entry={entry} entries={entries} />,
      });
      continue;
    }
    const marker = markers.get(entry.entry_key);
    if (marker) {
      flush();
      items.push({
        id: entry.entry_key,
        kind: "marker",
        awayEntry: entry.entry_key,
        content:
          agentId && entry === latestCompaction && entry.schedule_memory ? (
            <ScheduleMemoryNote
              agentId={agentId}
              checkpoint={entry.entry_key}
              note={entry.schedule_memory}
              entries={entries}
              state={
                shared && scheduleMemoryState
                  ? { ...scheduleMemoryState, control: undefined }
                  : scheduleMemoryState
              }
            />
          ) : (
            <SessionSettingsRow marker={marker} />
          ),
      });
      continue;
    }
    if (entry.kind === "assistant" || entry.provider_limit?.warning) {
      // A native warning belongs to the reply that follows it, not to the
      // collapsed work or to a separate message between the prompt and reply.
      // A native assistant entry may contain tool calls before the final text.
      if (turn.length && endsTurn(turn.at(-1))) flush();
      turn.push(entry);
    } else {
      if (
        entry.kind === "user" ||
        entry.kind === "bash" ||
        entry.kind === "unknown"
      )
        flush();
      if (entry.kind === "user") {
        daySeparator(entry);
        turnId = `turn:${entry.entry_key}`;
        turnStart = savedAt(entry);
        // A scheduled run's conversation opens with Habitat's line, then
        // the prompt as the Ajastin's message.
        if (entry.scheduled_run)
          items.push({
            id: `schedule-run:${entry.entry_key}`,
            kind: "habitat-line",
            content: (
              <ScheduledRunLine
                fact={entry.scheduled_run}
                entryKey={entry.entry_key}
              />
            ),
          });
      }
      if (
        entry.kind !== "tool" ||
        !entry.tool_call_id ||
        !calls.has(entry.tool_call_id)
      )
        items.push({
          id: entry.entry_key,
          kind: entry.kind,
          // Automated bookkeeping isn't new conversation content. The
          // resulting reply or card still counts as its own row.
          awayEntry:
            entry.scheduled_run || entry.scheduled_wake
              ? undefined
              : entry.entry_key,
          content: (
            <Entry
              entry={entry}
              results={results}
              liveTools={liveTools}
              toolExpansion={toolExpansion}
              onLogin={onLogin}
              agentId={agentId}
              revision={revision}
              workspaceId={workspaceId}
            />
          ),
        });
    }
    lastDay = dayOf(entry) ?? lastDay;
  }
  if (turn.length) flush(true);
  else if (
    turnId &&
    (items.at(-1)?.kind === "user" || items.at(-1)?.kind === "participant")
  ) {
    // Pi has saved the person's message but nothing of its answer yet.
    const id = turnId;
    replaceTail = (live) => [
      ...items,
      dim(
        {
          id,
          kind: "assistant",
          live: true,
          content: (
            <AgentTurn
              steps={live.steps}
              working={live.working}
              activity={live.activity}
              workPreview={live.workPreview}
              duration={live.duration}
            />
          ),
        },
        items.length,
      ),
    ];
  }
  const from = dimFrom ? items.findIndex((i) => i.id === dimFrom) : -1;
  function dim(item: (typeof items)[number], index: number) {
    return from < 0 || index < from
      ? item
      : {
          ...item,
          content: (
            <div
              className="ah-rewind-left"
              data-rewind-target={index === from || undefined}
            >
              {item.content}
            </div>
          ),
        };
  }
  if (from >= 0)
    for (let i = from; i < items.length; i++) items[i] = dim(items[i], i);
  return {
    items,
    lastDay,
    withLiveTail: (
      live?: LiveTurnInput,
      wasRunning?: (id: string) => boolean,
    ) => ({
      items: live && replaceTail ? replaceTail(live, wasRunning) : items,
      lastDay,
    }),
  };
}

/** When Pi saved a native entry; history without a timestamp has no time. */
function savedAt(entry: HistoryEntry): number | undefined {
  const at = entry.timestamp ? Date.parse(entry.timestamp) : Number.NaN;
  return Number.isFinite(at) ? at : undefined;
}
const atOf = (entry: HistoryEntry) => {
  const ms = savedAt(entry);
  return ms === undefined ? undefined : { ms };
};
const dayOf = (entry: HistoryEntry) => {
  const ms = savedAt(entry);
  return ms === undefined ? undefined : localDay(ms);
};

/** The running turn's unsaved tail, shown as the end of its turn. */
export type LiveTurnInput = {
  working: boolean;
  activity?: string;
  workPreview?: Parameters<typeof AgentTurn>[0]["workPreview"];
  duration?: string;
  steps: TurnStep[];
};
const noProcessEvents = () => () => {};
export function HistoryView(props: Parameters<typeof HistoryViewContent>[0]) {
  return (
    <SpinoffProvider
      key={`${props.store.identity}:${props.agent.agent_id}`}
      parent={props.agent.agent_id}
      recheck={props.agent.history}
      onLogin={props.onLogin}
      timeline={timelineItems}
      place={{
        parentTitle: agentTitle(props.agent.title),
        workspaceId: props.workspaceId,
        workspaceName: props.workspaceName,
        csrf: props.csrf,
      }}
    >
      <ProcessProvider
        key={props.agent.agent_id}
        id={props.agent.agent_id}
        csrf={props.csrf}
        onLogin={props.onLogin}
        onStatusEvent={noProcessEvents}
      >
        <OwnMachineUseProvider
          key={`${props.store.identity}:${props.agent.agent_id}`}
        >
          <HistoryViewContent {...props} />
        </OwnMachineUseProvider>
      </ProcessProvider>
    </SpinoffProvider>
  );
}
function HistoryViewContent({
  agent,
  workspaceName,
  workspacePath,
  workspaceId,
  onLogin,
  store,
  onRestore,
  archiveNotice,
  onArchive,
  onTitleComplete,
  onRename,
  csrf,
  restoreBlockedReason,
  archiveBusy = false,
  archiving = false,
}: {
  agent: Agent;
  workspaceName: string;
  workspacePath?: string;
  workspaceId: string;
  onLogin: () => void;
  store: ConversationStore;
  onRestore?: (origin?: "foot") => void;
  archiveNotice?: React.ReactNode;
  onArchive?: () => void;
  onTitleComplete?: () => void;
  onRename?: Pick<RailRename, "save" | "state">;
  csrf?: string;
  restoreBlockedReason?: string;
  archiveBusy?: boolean;
  archiving?: boolean;
}) {
  const openMachines = useOpenMachines();
  const agentMessageControls = useAgentMessageControls(store, agent.agent_id);
  useMessageLink(agent.agent_id);
  const window = useWindow(store, agent.agent_id);
  const storagePressure = useStoragePressure();
  useEffect(() => {
    if (storagePressure.check) void store.reconnect(agent.agent_id);
  }, [storagePressure.check, store, agent.agent_id]);

  // The workspace's shells; this view has no composer to send a selection to.
  const shell = useBrowserShell({
    workspaceId,
    workspaceLabel: workspaceName,
    csrf,
    onLogin,
  });
  const [eligibility, setEligibility] =
    useState<Awaited<ReturnType<typeof historyEligibility>>>();
  // The browser cannot write here: a worker's request starts a new one.
  const workerAsk = useNewConversationAsk({
    identity: store.identity,
    parentId: agent.agent_id,
    workspaceId,
    parentTitle: agentTitle(agent.title),
    csrf,
    onLogin,
  });
  const handoff = useConversationHandoff(agent.agent_id, csrf);
  const assets = useAssetsControl(
    agent.agent_id,
    handoff.ancestors,
    workspaceId,
  );
  useEffect(() => {
    let controller = new AbortController();
    const probe = () => {
      controller.abort();
      controller = new AbortController();
      const signal = controller.signal;
      if (agent.history === "readable")
        void historyEligibility(agent.agent_id, signal)
          .then((answer) => {
            if (!signal.aborted) setEligibility(answer);
          })
          .catch((error) => {
            if (!signal.aborted) {
              setEligibility(undefined);
              if ((error as Error).message === "identity_lost") onLogin();
            }
          });
    };
    setEligibility(undefined);
    probe();
    const timer = globalThis.setInterval(probe, 5000);
    return () => {
      globalThis.clearInterval(timer);
      controller.abort();
    };
  }, [agent.agent_id, agent.history, onLogin]);
  // A snapshot is not a fresh write precondition. Keep actions blocked until
  // this opening's own census has returned a positive answer.
  const process =
    eligibility?.continuation === "writer_present"
      ? "writer_present"
      : (eligibility?.process ?? "unknown");
  const mayWrite =
    process === "not_observed" && !!csrf && agent.history === "readable";
  // The header's mark from what the snapshot says of the agent, as the rail
  // draws it: a writer elsewhere may be working, waiting or have failed, and
  // a history nobody writes rests.
  const historyMark: MarkState =
    process === "writer_present"
      ? agent.failure !== undefined && !agent.run_active
        ? "error"
        : agent.pending_question
          ? "waiting"
          : activityMark(
              agentPresentation({
                process: "terminal_observed_live",
                runActive: agent.run_active,
                waitingOn: agent.waiting_on,
                pendingQuestion: !!agent.pending_question,
              }).activity,
            )
      : process === "not_observed"
        ? agent.failure !== undefined
          ? "error"
          : "done"
        : "unknown";
  const blockedReason =
    process === "writer_present" ? txt.writerRunning : txt.processUnconfirmed;
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(false);
  useEffect(() => {
    const cached = store.read(agent.agent_id);
    store.view(agent.agent_id);
    // Terminal histories have no controller events to fall back on. Re-read a
    // warm window on opening if the daemon's file watcher stopped unexpectedly.
    if (cached && !["loading", "error"].includes(cached.state))
      void store.reconnect(agent.agent_id);
  }, [agent.agent_id, store]);
  const [recap, setRecap] = useState<Awaited<
    ReturnType<typeof readRecap>
  > | null>(null);
  const [recapDismissed, setRecapDismissed] = useState(false);
  const recapNow = useMinuteNow();
  useEffect(() => {
    let active = true;
    setRecap(null);
    setRecapDismissed(false);
    if (agent.history === "readable")
      void readRecap(agent.agent_id)
        .then((value) => {
          if (active) setRecap(value);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [agent.agent_id, agent.history]);
  // Nothing here regenerates a terminal history's recap, and an outdated one
  // is not the current situation.
  const shownRecap = recap
    ? currentRecap(recap.recap, recap.latest_message)
    : null;
  const retained = window?.entries ?? [];
  const { presentTranscript, retainedOnMount } = useTranscriptOpening(
    retained.length > 0,
  );
  const recapAfter =
    presentTranscript && !recapDismissed ? recap?.latest_message : undefined;
  const entries = presentTranscript ? retained : [];
  const settings = latestSettings(retained);
  const stream = useRef<HTMLElement>(null);
  const anchor = useRef<{ key: string; offset: number } | undefined>(undefined);
  // The scroll offset at which the anchor last held. A different offset is
  // the reader's newer scroll that its scroll event has not captured yet.
  const anchoredAt = useRef<number | undefined>(undefined);
  const following = useRef(true);
  const opening = useRef(true);
  const selectedHistory = useRef(agent.agent_id);
  useLayoutEffect(() => {
    if (selectedHistory.current !== agent.agent_id) {
      selectedHistory.current = agent.agent_id;
      anchor.current = undefined;
      anchoredAt.current = undefined;
      following.current = true;
      opening.current = true;
    }
  }, [agent.agent_id]);
  const capture = (paging = false) => {
    const viewport = stream.current;
    if (!viewport || (!paging && opening.current)) return;
    if (
      !paging &&
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 2
    ) {
      following.current = true;
      anchor.current = undefined;
      anchoredAt.current = undefined;
      store.savePosition(agent.agent_id);
      return;
    }
    if (!paging && following.current) return;
    const heldAt = anchoredAt.current;
    if (
      !paging &&
      anchor.current &&
      heldAt !== undefined &&
      Math.abs(viewport.scrollTop - heldAt) < 1
    )
      return;
    following.current = false;
    const place = readingPlaceAt(viewport, entries);
    if (place) {
      anchor.current = place;
      anchoredAt.current = viewport.scrollTop;
      store.savePosition(agent.agent_id, place);
    }
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a route change or a recap inserted before the saved row can move it without changing entries.
  useLayoutEffect(() => {
    const viewport = stream.current;
    const saved = anchor.current;
    if (!viewport || opening.current) return;
    if (!saved) {
      if (following.current) scrollToEnd(viewport);
      return;
    }
    const index = rowIndexOf(entries, saved.key);
    const row = feedRows(viewport)[index];
    const shift = row
      ? row.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top -
        saved.offset
      : 0;
    if (Math.abs(shift) >= 1) viewport.scrollTop += shift;
    if (row) anchoredAt.current = viewport.scrollTop;
  }, [entries, agent.agent_id, recapAfter]);
  // Opening can reveal deferred rows in this commit. Install the observer
  // and input handlers before those rows can paint, not afterward.
  // biome-ignore lint/correctness/useExhaustiveDependencies: observe the timeline children mounted by this history window.
  useLayoutEffect(() => {
    const viewport = stream.current;
    if (!viewport) return;
    const readerInput = () => {
      following.current = false;
    };
    const scrollbar = (event: PointerEvent) => {
      if (event.target === viewport) readerInput();
    };
    const readerKey = (event: KeyboardEvent) => {
      if (isReadingScrollKey(event.key)) readerInput();
    };
    // Rows can finish rendering without new entries (the lazy Markdown
    // renderer, a tool summary). Keep the reader's row where it was for
    // those resizes too, unless the reader has since scrolled elsewhere.
    const keep = () => {
      const saved = anchor.current;
      const at = anchoredAt.current;
      if (!saved) return;
      if (
        at !== undefined &&
        Math.abs(
          viewport.scrollTop -
            Math.min(
              at,
              Math.max(0, viewport.scrollHeight - viewport.clientHeight),
            ),
        ) >= 1
      )
        return;
      const row = feedRows(viewport)[rowIndexOf(entries, saved.key)];
      if (!row) return;
      const shift =
        row.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top -
        saved.offset;
      if (Math.abs(shift) >= 1) viewport.scrollTop += shift;
      anchoredAt.current = viewport.scrollTop;
    };
    const update = () => {
      if (opening.current) return;
      if (following.current) scrollToEnd(viewport);
      else keep();
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    for (const child of viewport.children) observer.observe(child);
    viewport.addEventListener("wheel", readerInput, { passive: true });
    viewport.addEventListener("touchmove", readerInput, { passive: true });
    viewport.addEventListener("pointerdown", scrollbar);
    viewport.addEventListener("keydown", readerKey);
    update();
    return () => {
      observer.disconnect();
      viewport.removeEventListener("wheel", readerInput);
      viewport.removeEventListener("touchmove", readerInput);
      viewport.removeEventListener("pointerdown", scrollbar);
      viewport.removeEventListener("keydown", readerKey);
    };
  }, [entries, agent.agent_id]);
  // A conversation opened from a search hit (⌘K): read back to the hit and
  // hold it in the middle, as the reading anchor holds a reader's place.
  const searchJump = useSearchJump(agent.agent_id);
  const olderForJump = useCallback(
    () => store.older(agent.agent_id),
    [store, agent.agent_id],
  );
  const hold = useCallback(
    (held: { key: string; offset: number }) => {
      const viewport = stream.current;
      const row = viewport && feedRows(viewport)[rowIndexOf(entries, held.key)];
      if (!viewport || !row) return false;
      following.current = false;
      anchor.current = { key: held.key, offset: held.offset };
      viewport.scrollTop +=
        row.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top -
        held.offset;
      anchoredAt.current = viewport.scrollTop;
      return true;
    },
    [entries],
  );
  const holdForJump = useCallback(
    (held: { key: string; offset: number }) => {
      // The hit holds the view even before its row is laid out.
      following.current = false;
      anchor.current = { key: held.key, offset: held.offset };
      anchoredAt.current = undefined;
      store.savePosition(agent.agent_id, held);
      hold(held);
    },
    [store, agent.agent_id, hold],
  );
  const jumpState = useJumpToHit({
    jump: presentTranscript ? searchJump : undefined,
    entries,
    next: window?.next,
    older: olderForJump,
    feed: stream,
    hold: holdForJump,
  });
  const state =
    agent.history !== "readable" ? "error" : (window?.state ?? "loading");
  const workerRefusalRows = useWorkerRefusalRows(agent.agent_id, entries, {
    before: window?.next,
  });
  const timeline = timelineItems(
    entries,
    onLogin,
    agent.agent_id,
    window?.revision,
    undefined,
    undefined,
    undefined,
    undefined,
    agent.rest?.cause === "restart" && !!agent.interrupted_turn,
    undefined,
    handoff.previous
      ? { workspace: workspaceId, previous: handoff.previous }
      : undefined,
    !!agent.people?.some((person) => person.state === "joined"),
    workspaceId,
  );
  const sinceAway = useNewSinceAway({
    scope:
      presentTranscript && state === "ready"
        ? JSON.stringify([store.identity, agent.agent_id])
        : undefined,
    id: presentTranscript && state === "ready" ? agent.agent_id : undefined,
    store,
    entries,
    timeline,
    feed: stream,
    following,
    hold: () => capture(true),
    skip: !!searchJump,
  });
  const readMetadata = useConversationMetadata(store);
  const sharedRead = readMetadata.readPositions.get(agent.agent_id);
  const successor = handoff.successor
    ? {
        href: `/workspaces/${workspaceId}?conversation=${handoff.successor.agent_id}`,
        title: handoff.successor.title,
      }
    : undefined;
  const readCorner = useMemo(() => {
    if (!sharedRead) return;
    const read = readRowMatcher(entries, sharedRead);
    return {
      isRead: (entryKey: string) => read({ key: entryKey, through: entryKey }),
      putBack: (entryKey: string) =>
        store.putBackRead(agent.agent_id, entries, entryKey),
    };
  }, [sharedRead, entries, store, agent.agent_id]);
  const historyReady = presentTranscript && state !== "loading";
  const returning = useReturnToPlace({
    id: agent.agent_id,
    store,
    entries,
    next: window?.next,
    feed: stream,
    skip: !!searchJump,
    ready:
      historyReady &&
      (state !== "error" || entries.length > 0) &&
      sinceAway.ready,
    adopt: hold,
    onCancel: (viewport) => {
      giveOpeningToReader(viewport, opening, following);
      capture(true);
    },
  });
  useOpeningPosition({
    feed: stream,
    opening,
    following,
    historyReady,
    returning,
    findingHit:
      !!searchJump &&
      !!(entries.length || window?.next) &&
      jumpState !== "shown" &&
      jumpState !== "missing",
    sinceAway,
  });
  const followEnd = (viewport: HTMLElement, animate: boolean) => {
    following.current = true;
    anchor.current = undefined;
    anchoredAt.current = undefined;
    store.savePosition(agent.agent_id);
    moveConversation(
      viewport,
      viewport.scrollHeight - viewport.clientHeight,
      animate,
    );
  };
  const heldPlace = useRef({ hold, capture });
  heldPlace.current = { hold, capture };
  const ends = useConversationEnds({
    scope: agent.agent_id,
    feed: stream,
    enabled: historyReady && entries.length > 0,
    before: window?.next,
    cut: window?.historyCut,
    loadOlder: (before) => pageTowardBeginning(store, agent.agent_id, before),
    atBeginning: (viewport) => {
      moveConversation(viewport, 0, false);
      capture(true);
    },
    atEnd: followEnd,
    markRead: sinceAway.markRead,
    restorePlace: (viewport) => {
      const wasFollowing = following.current;
      const place = readingPlaceAt(viewport, entries);
      const top = viewport.scrollTop;
      return () => {
        if (wasFollowing) followEnd(viewport, false);
        else if (place && heldPlace.current.hold(place))
          store.savePosition(agent.agent_id, place);
        else {
          moveConversation(viewport, top, false);
          heldPlace.current.capture(true);
        }
      };
    },
  });
  const loadMore = async () => {
    if (!window?.next || busy) return;
    capture(true);
    setBusy(true);
    try {
      await store.readOlder(agent.agent_id);
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      else store.markStale(agent.agent_id);
    } finally {
      setBusy(false);
    }
  };
  const turnChangesScope = useMemo(
    () => ({ path: workspacePath }),
    [workspacePath],
  );
  return (
    <ConversationFrame terminalDock={shell.dock}>
      <AgentHeader
        openMachines={openMachines}
        terminal={shell.toggle}
        editorControl={<EditorHeaderControls />}
        browserWait={<ServerBrowserWaitHeader csrf={csrf} />}
        title={agentTitle(agent.title)}
        activityLabel={
          process === "not_observed"
            ? txt.notRunning
            : process === "writer_present"
              ? txt.running
              : txt.processUnknown
        }
        activityKind={
          process === "not_observed"
            ? "neutral"
            : process === "writer_present"
              ? "working"
              : "unknown"
        }
        activityMark={historyMark}
        controlKind="read-only"
        controlLabel={txt.readOnly}
        settings={settings}
        detailsFacts={[
          {
            label: txt.workspace,
            value: workspacePath ?? txt.unknown,
            copy: !!workspacePath,
          },
          {
            label: txt.model,
            value: settings.model ?? txt.unknown,
            copy: !!settings.model,
          },
          { label: txt.thinking, value: settings.thinking ?? txt.unknown },
          { label: txt.control, value: txt.readOnly },
          {
            label: txt.started,
            value: agent.started_at
              ? formatDate(new Date(agent.started_at), {
                  dateStyle: "short",
                  timeStyle: "medium",
                })
              : txt.unknown,
          },
          { label: txt.nativeId, value: agent.agent_id, copy: true },
        ]}
        rename={
          csrf
            ? {
                availability: mayWrite
                  ? { state: "enabled" }
                  : { state: "disabled", reason: blockedReason },
                state: onRename?.state?.(
                  agent.agent_id,
                  agent.worktree_id ?? workspaceId,
                ),
                onSave: async (name) => {
                  try {
                    if (onRename)
                      await onRename.save(
                        agent.agent_id,
                        name,
                        agent.worktree_id ?? workspaceId,
                      );
                    else
                      await renameConversation(
                        agent.agent_id,
                        agent.worktree_id ?? workspaceId,
                        name,
                        csrf,
                      );
                  } catch (error) {
                    if ((error as Error).message === "identity_lost") onLogin();
                    throw nameRefused(error);
                  }
                  if (!onRename) onTitleComplete?.();
                },
              }
            : undefined
        }
        archiveReason={
          agent.archive === "archived" || mayWrite ? undefined : blockedReason
        }
        archive={{
          state: agent.archive ?? "unknown",
          empty:
            state === "empty" || (state === "ready" && retained.length === 0),
          eligible: agent.archive === "archived" || mayWrite,
          busy: archiveBusy,
          blockedReason:
            agent.archive === "archived"
              ? (restoreBlockedReason ??
                (!onRestore ? txt.restoreUnavailable : undefined))
              : mayWrite
                ? undefined
                : blockedReason,
          onArchive: () => {
            if (mayWrite) onArchive?.();
          },
          onRestore: () => onRestore?.(),
        }}
        workspaceLabel={workspaceName}
        workspaceHref={`/workspaces/${workspaceId}`}
        detailsExpanded={details}
        onToggleDetails={() => setDetails(!details)}
      />
      <ConversationStream
        streamRef={stream}
        endKeys={historyReady && entries.length > 0}
        onScroll={() => capture()}
      >
        <HandoffLinks
          handoff={handoff}
          workspace={workspaceId}
          openingShown={
            presentTranscript &&
            entries.some((entry) => entry.entry_type === "handoff_opening")
          }
        />
        {presentTranscript && window?.next && state !== "error" ? (
          <div className="ah-history-pager">
            <Button
              data-testid="older-history"
              size="row"
              label={busy ? txt.loading : txt.loadOlder}
              pending={busy}
              onPress={loadMore}
            />
          </div>
        ) : null}
        {window?.cutOff && (
          <InlineNotice
            data-testid="history-cut-off"
            tone="warning"
            title={txt.cutOff}
            description={txt.cutOffDetail}
          />
        )}
        <TurnChangesRoot.Provider value={turnChangesScope}>
          <AgentMessageContext.Provider value={agentMessageControls}>
            <ConversationTimeline
              quietOpening={retainedOnMount}
              state={
                !presentTranscript
                  ? "loading"
                  : storagePressure.full &&
                      ["stale", "error", "unavailable"].includes(state)
                    ? entries.length
                      ? "ready"
                      : "loading"
                    : state
              }
              items={[...timeline, ...workerRefusalRows]}
              recap={
                recapAfter
                  ? {
                      after: recapAfter,
                      content: (
                        <RecapCard
                          recap={shownRecap}
                          latestAt={recap?.latest_message_at}
                          now={recapNow}
                          pending={false}
                          error={false}
                          unavailable
                          unavailableReason={txt.recapNeedsContinue}
                          onDismiss={() => setRecapDismissed(true)}
                        />
                      ),
                    }
                  : undefined
              }
              sinceAway={sinceAway}
              readCorner={readCorner}
              emptyLabel={txt.empty}
              ends={ends}
              onJumpToLatest={ends.end}
              problem={{
                title: txt.unavailable,
                description: txt.unavailableDetail,
              }}
            />
          </AgentMessageContext.Provider>
        </TurnChangesRoot.Provider>
        {agent.archive !== "archived" ? (
          <HelperRestoreNote agent={agent.agent_id} />
        ) : null}
      </ConversationStream>
      <SearchJumpBand jump={searchJump} state={jumpState} />
      {agent.archive === "archived" ? (
        <ArchivedFoot
          archivedAt={agent.archived_at}
          restoreReason={
            archiveAction({
              state: "archived",
              eligible: true,
              busy: archiveBusy,
              blockedReason:
                restoreBlockedReason ??
                (!onRestore ? txt.restoreUnavailable : undefined),
              onArchive: () => {},
              onRestore: () => {},
            }).reason || undefined
          }
          onRestore={() => onRestore?.("foot")}
          notice={archiveNotice}
          successor={successor}
        >
          {archiving ? null : <ArchivedHelpers agent={agent.agent_id} />}
        </ArchivedFoot>
      ) : (
        <div className="ah-read-only-footer">
          <div>
            <strong data-testid="read-only-indicator">{txt.readOnly}</strong>
            <p>
              {eligibility?.continuation === "writer_present"
                ? txt.writerBlocks
                : eligibility?.continuation === "history_damaged"
                  ? startProblemReason("history_damaged")
                  : eligibility?.continuation === "unproven"
                    ? txt.unproven
                    : txt.notFromBrowser}
            </p>
          </div>
          {/* A browser conversation is never continued from here: once it is
              visible again it opens with its composer, and Pi starts on send. */}
          <LinkRow
            data-testid="new-conversation-link"
            href={`/workspaces/${workspaceId}`}
            kind="inline"
          >
            {txt.newConversation}
          </LinkRow>
        </div>
      )}
      <BackgroundStrip
        ask={workerAsk}
        assets={assets}
        reserveWorkerRow={hasKnownWorkers(agent)}
      />
      {shell.panel}
    </ConversationFrame>
  );
}

```
