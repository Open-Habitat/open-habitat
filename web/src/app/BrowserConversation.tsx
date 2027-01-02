import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router";
import "./composerStack.css";
import {
  AgentHeader,
  Button,
  Composer,
  ConversationFrame,
  ConversationStream,
  ConversationTimeline,
  HeldStartFailure,
  InlineNotice,
  OutboxMessage,
  PermissionLine,
  PermissionQuestion,
  SendObservation,
  UndeliveredMessage,
  WaitingMessage,
  WorkingProgress,
} from "../components";
import { AgentMessageContext } from "../components/AgentMessage";
import {
  AgentTurn,
  elapsedLabel,
  ThinkingRow,
  type TurnStep,
} from "../components/AgentTurn";
import {
  type ArchiveControlsProps,
  archiveAction,
} from "../components/ArchiveControls";
import {
  attachmentsIn,
  joinAttachments,
  splitAttachments,
} from "../components/AttachmentChips";
import {
  agentPresentation,
  waitSinceCaption,
} from "../components/agentPresentation";
import {
  BackgroundStrip,
  hasKnownWorkers,
  type WorkerAsk,
} from "../components/BackgroundStrip";
import { BashToolCard } from "../components/BashToolCard";
import { CompactionNotice } from "../components/CompactionNotice";
import { ContextPage } from "../components/ContextPage";
import { ContextRing } from "../components/ContextRing";
import { ContextView } from "../components/ContextView";
import { ControlButton, controlClassName } from "../components/ControlElements";
import { ArchivedFoot } from "../components/ConversationArchive";
import {
  LinkCard,
  LinkDroppedNotice,
  LinkHeldNotice,
  LinkHiddenNotice,
  LinkMark,
} from "../components/ConversationLink";
import { ConversationWeight } from "../components/ConversationWeight";
import { CommandRun } from "../components/composer/CommandRun";
import { EditorReplaceNote } from "../components/EditorReplaceNote";
import { FileToolCard, fileStat } from "../components/FileToolCard";
import type { MarkState } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import { LineReview } from "../components/LineReview";
import { preloadMarkdown } from "../components/Markdown";
import { ModelChip } from "../components/ModelChip";
import { providerPrefix, refused } from "../components/ModelPicker";
import { QueuedParticipantMessage } from "../components/Multiplayer";
import { activityMark, waitTargetOf } from "../components/markState";
import type { RailRename } from "../components/Navigation";
import { NoticeStack, NoticeStackProvider } from "../components/NoticeStack";
import {
  OpenQuestionsList,
  OpenQuestionsNotice,
  type PanelQuestion,
} from "../components/OpenQuestions";
import { PhoneWaitingRow } from "../components/PhoneWaitingRow";
import {
  ProcessAwareToolUse,
  ProcessProvider,
  ProcessStartCard,
  ProcessWaitingChip,
  useProcessView,
} from "../components/ProcessTray";
import { QuickModelPicker } from "../components/QuickModelPicker";
import { RecapCard, useMinuteNow } from "../components/RecapCard";
import {
  ComposerQuote,
  ReplyContext,
  type ReplyControl,
  type ReplyOffer,
} from "../components/ReplyQuote";
import { automaticWakeExpected, RestCard } from "../components/RestartNotice";
import { ServerResourcesAdvice } from "../components/ServerResources";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import {
  SideAnswerAsk,
  SideAnswerCard,
  SideAnswerClosed,
  SideAnswerHint,
  type SideAnswerState,
} from "../components/SideAnswer";
import { SpinoffContext } from "../components/Spinoffs";
import { goalRequest } from "../components/StartHere";
import { WarningBanner, WarningBannerView } from "../components/WarningBanner";
import { UnpresentedEvents } from "../components/WorkingProgress";
import {
  WorkspaceSignInPrompt,
  WorkspaceSubscriptionChip,
  workspaceSubscriptionReason,
} from "../components/WorkspaceSubscriptions";
import { wakeFull } from "../components/wakeTime";
import { formatDate, liveText, textNow, useLanguage, useText } from "../i18n";
import { factSeparator, sentences } from "../i18n/facts";
import { agentShowText } from "../text/agentShow";
import { browserConversationText } from "../text/browserConversation";
import { conversationHandoffText } from "../text/conversationHandoff";
import { heldMessagesText } from "../text/heldMessages";
import { newConversationText } from "../text/newConversation";
import { openQuestionsText } from "../text/openQuestions";
import { permissionQuestionText } from "../text/permissionQuestion";
import { scheduledWakeText } from "../text/scheduledWake";
import { scheduleMemoryText } from "../text/scheduleMemory";
import { sideAnswerText } from "../text/sideAnswer";
import { workspaceModelText } from "../text/workspaceModel";
import {
  AISignedInNotice,
  AISignInWarning,
  ClaudeRenewedNotice,
  useAISignIn,
  useOpenConversation,
  wentAfterSignIn,
} from "./AISignIn";
import {
  useExperimentalFeature,
  useSessionPreferences,
} from "./accountPreferences";
import { useAgentMessageControls, useMessageLink } from "./agentMessages";
import { type ShowOffer, useShowOffers } from "./agentShow";
import {
  type AIProvider,
  clearWaiting,
  conversationProvider,
  failuresSeen,
  readWaiting,
  recordRefusalRestoration,
  refusedTurn,
  sendCommand,
  signedInFor,
  signIns,
  useWaiting,
  waitingLine,
  writeWaiting,
} from "./aiSignIn";
import { useBrowserShell } from "./BrowserShell";
import { toolStopped } from "./bashFailure";
import { BrowserCardOrderProvider } from "./browserCardOrder";
import { useConversationActions } from "./ConversationActions";
import { ConversationGitStatus } from "./ConversationGitStatus";
import {
  HandoffCard,
  HandoffLinks,
  HandoffOpening,
  useConversationHandoff,
} from "./ConversationHandoff";
import { ConversationModelChip } from "./ConversationModelChip";
import { compactionNotice } from "./compactionNotice";
import { useCompaction } from "./compactionView";
import { conversationBuiltins } from "./composerBuiltins";
import {
  readCommands,
  readFiles,
  readFileTree,
  readPreview,
  type StartPage,
} from "./composerReads";
import { useContextDetail } from "./contextDetail";
import { contextUsage } from "./contextUsage";
import { provisionalItems } from "./conversationEvents";
import {
  appendLinkMessage,
  linkMessageLimit,
  setLinkArrival,
  useLinkArrival,
} from "./conversationLink";
import type { ConversationStore } from "./conversationStore";
import {
  isBehindJournal,
  useAgentNotices,
  useConversationMetadata,
} from "./conversationStore";
import {
  abortBash,
  currentRecap,
  type HeldStopTarget,
  NotAdmitted,
  type Recap,
  type RecapFailureReason,
  RecapGenerationFailed,
  type ReplyTo,
  type ReturnedReply,
  readRecap,
  renameConversation,
  requestRecap,
  resolveUndelivered,
  runBash,
  type Session,
  type Status,
  turnUnderway,
  type Undelivered,
} from "./conversations";
import { messageFor } from "./editorChanges";
import {
  recoveredCreationChoice,
  retireFirstMessageDraft,
} from "./firstMessages";
import {
  authoredGoals,
  composerGoals,
  conversationGoal,
  creationGuideOwner,
  draftKeepsGoal,
  goalConversationName,
  guideOpensItself,
  guideOwner,
  prepareField,
  readFirstSkill,
  setGuide,
  useGuide,
  usePreparedField,
} from "./goalGuide";
import { ArchivedHelpers, HelperRestoreNote } from "./HelperArchiveFlow";
import {
  Entry,
  type LiveTurnInput,
  ProviderLimitNotice,
  prepareSavedTimeline,
  TurnText,
  timelineItems,
  unsavedDayItem,
  useHistoryLiveTools,
} from "./HistoryView";
import {
  piNotRunning,
  readHeld,
  restoreToDraft,
  useHeldMessages,
} from "./heldMessages";
import type { HistoryEntry } from "./history";
import type { ReviewTurn } from "./lineReview";
import { latestOutput, latestThought, useLiveWork } from "./liveWork";
import {
  ApprovalCard,
  OwnerPeopleBand,
  settledWaiting,
  TakeBackCard,
  useSharedOwner,
  useTakeBackOffers,
  WaitingCard,
  withWaitingCards,
} from "./MultiplayerOwner";
import { useMessageIdentity } from "./messageIdentity";
import { refusalReason, startProblemReason } from "./mutations";
import { NewConversationStartPage } from "./NewConversationStartPage";
import { type NextWaiting, NextWaitingDock } from "./NextWaitingDock";
import { nameRefused } from "./namingRefusal";
import { type SendWindowEvent, useNextWaitingWindow } from "./nextWaiting";
import { type OfferReplyControl, useProvideOfferReply } from "./offerReply";
import {
  enqueue,
  enqueueFirst,
  hostReachable,
  readOutbox,
  remove as removeFromOutbox,
  statusInstance,
  useOutbox,
  useOutboxLead,
} from "./outbox";
import { sshTarget } from "./ownMachines";
import {
  OwnMachineUseProvider,
  useOpenMachines,
  useOwnMachineHosts,
} from "./ownMachineUse";
import {
  type Creation,
  CreationEmpty,
  CreationNotice,
  CreationNotices,
  creationBlock,
  creationHeader,
  LoadingNotice,
  loadingHeader,
  useCreation,
} from "./PendingConversation";
import { PiModelSelector } from "./PiModelSelector";
import { shortModel, usePiModels } from "./PiModels";
import { PiQuestion } from "./PiQuestion";
import { usePermissionQuestion } from "./permissionQuestion";
import { usePlaceNavigation } from "./placeNavigation";
import { useBridgeExpected } from "./processWarmup";
import { loadedPrompts } from "./promptRecall";
import {
  clarificationDraftKey,
  entryKeyOfDraftKey,
  type QuestionPanelMemory,
  useQuestionPanelMemory,
  withClearedDraft,
  withDraft,
  withField,
  withOwnedQuestionAnswer,
  withoutPending,
  withPending,
  withScroll,
  withSelected,
} from "./questionPanelState";
import { useQuickModelList } from "./quickModelList";
import { useReadingLayoutSpace } from "./readingLayoutSpace";
import { readRowMatcher } from "./readState";
import { useRecapHold, useRecapPresentationHold } from "./recapHold";
import { useReload } from "./reloadView";
import { replyExcerpt, replyText } from "./replyExcerpt";
import { useRest } from "./rest";
import { useReturnedMessages } from "./returnedMessages";
import { RewindProvider, useRewind } from "./rewindView";
import { ServerBrowserWaitHeader } from "./ServerBrowser";
import { useServerResources } from "./ServerResources";
import { SpinoffProvider } from "./SpinoffConversation";
import { StartPageRead } from "./StartPageRead";
import { useStoragePressure } from "./StoragePressure";
import {
  clearSearchJump,
  jumpToReply,
  SearchJumpBand,
  useJumpToHit,
  useSearchJump,
} from "./searchJump";
import {
  lostSendArrived,
  useSentMessages,
  shownQueue as withSentQueue,
} from "./sentMessages";
import { latestSettings } from "./sessionSettings";
import { settingsHref } from "./settingsRoute";
import { useShareGuide } from "./shareGuide";
import { requestSideAnswer, SideAnswerFailed } from "./sideAnswer";
import type { Agent, Snapshot, Workspace } from "./snapshot";
import { type Spinoffs, taskfleetReplyKey } from "./spinoffs";
import { TurnChangesRoot } from "./TurnChangesSource";
import {
  keepEditorAfterEmptyPress,
  transcriptPointIsEmpty,
} from "./transcriptPress";
import { useTurnIdentity } from "./turnIdentity";
import { repliesToGuide, useAttachmentGuide } from "./useAttachmentGuide";
import { historyCardDelay, useConversation } from "./useConversation";
import {
  type ConversationDraft,
  DraftValue,
  mergeReturnedDraft,
  useDraftValue,
} from "./useConversationDraft";
import { moveConversation, useConversationEnds } from "./useConversationEnds";
import { draftModelKey, useDraftModelChoice } from "./useDraftModelChoice";
import { useNewSinceAway } from "./useNewSinceAway";
import {
  giveOpeningToReader,
  isReadingIntro,
  pageTowardBeginning,
  readingPlaceAt,
  useFollowLatest,
  useOpeningPosition,
  useReadingPositionLayout,
  useReturnToPlace,
} from "./useReadingPosition";
import { useSettledWarning } from "./useSettledWarning";
import { useTranscriptOpening } from "./useTranscriptOpening";
import {
  GuideHeaderControl,
  NoticeEntry,
  QuestionOffer,
  useAssetsControl,
  usePanelInheritance,
  useQuestionsSlot,
} from "./ViewHost";
import { WakeDock } from "./WakeDock";
import { useWorkerRefusalRows } from "./WorkerRefusalRows";
import {
  EditorHeaderControls,
  useEditorActivity,
  useReplaceNotes,
} from "./WorkspaceEditor";
import { requestPhases, requestText } from "./workerRequests";
import { choiceForWorkspace } from "./workspaceSubscriptions";

const txt = liveText(browserConversationText);
const permissionTxt = liveText(permissionQuestionText);

function bashCommand(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      parsed &&
      typeof parsed === "object" &&
      "command" in parsed &&
      typeof parsed.command === "string"
    )
      return parsed.command;
  } catch {
    /* Keep native text. */
  }
  return value;
}

// The status RPC retains only 64 diagnostic native events. Its loss bit is
// expected in long sessions even when the journal and native history are intact.
// Only a live turn is drawn from the event tail: a fresh or settled
// conversation reads native history, from which nothing can be missed. A live
// tail given up at its bound is no gap either: the stream stayed contiguous
// and native history holds everything saved. Only events the browser missed
// are, until a native read begun after them has joined.
export function showMissedEvents(liveMissed: boolean, current?: Status) {
  const live =
    current?.run_active ??
    (current?.state === "accepted" || current?.state === "pending");
  return (
    !!live &&
    (liveMissed ||
      !!(current?.event_loss && current.native_history !== "present"))
  );
}

function renderReplacedBranch(
  entries: HistoryEntry[],
  shared: boolean,
  workspaceId: string,
) {
  return (
    <BrowserCardOrderProvider>
      <ol className="ah-feed">
        {timelineItems(
          entries,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          shared,
          workspaceId,
        ).map((item) => (
          <li key={item.id} data-kind={item.kind}>
            {item.content}
          </li>
        ))}
      </ol>
    </BrowserCardOrderProvider>
  );
}

function DraftComposer({
  source,
  getWaiting,
  outboxAccepts,
  ...props
}: Omit<ComponentProps<typeof Composer>, "value"> & {
  source: ConversationDraft;
  getWaiting?: (value: string) => ComponentProps<typeof Composer>["waiting"];
  outboxAccepts: boolean;
}) {
  const value = useDraftValue(source, (text) => text);
  return (
    <Composer
      {...props}
      value={value}
      sendWhenReady={
        props.sendWhenReady || (outboxAccepts && !attachmentsIn(value).length)
      }
      waiting={getWaiting?.(value)}
    />
  );
}

function DraftWaitingDock({
  source,
  open,
  reserve,
  ...props
}: ComponentProps<typeof NextWaitingDock> & { source: ConversationDraft }) {
  const empty = useDraftValue(
    source,
    (text) => !!(open || reserve) && text.length === 0,
  );
  return (
    <NextWaitingDock
      {...props}
      open={open && empty}
      reserve={reserve && empty}
    />
  );
}

type LocalHandoff = {
  from: string;
  to: string;
  title: string;
  identity: string;
  csrf: string;
  workers?: Spinoffs["runs"];
  questions?: Agent["open_questions"];
  selection?: { text: string; start: number; end: number };
};

export function BrowserConversation(
  props: Omit<
    Parameters<typeof BrowserConversationContent>[0],
    "localHandoff" | "rememberHandoff"
  >,
) {
  const [handoff, rememberHandoff] = useState<LocalHandoff>();
  const handoffText = useText(conversationHandoffText);
  const { id, csrf, identity } = props;
  const sameBinding = handoff?.identity === identity && handoff?.csrf === csrf;
  const localHandoff = sameBinding && handoff?.to === id ? handoff : undefined;
  const arrived = useRef<LocalHandoff>(undefined);
  useLayoutEffect(() => {
    if (!handoff) return;
    if (localHandoff) arrived.current = localHandoff;
    // Navigation may commit after the start acknowledgement. Once arrived,
    // though, Back/Forward is ordinary navigation, not another continuation.
    if (
      !sameBinding ||
      (!localHandoff && (id !== handoff.from || arrived.current === handoff))
    ) {
      arrived.current = undefined;
      rememberHandoff(undefined);
    }
  }, [handoff, id, localHandoff, sameBinding]);
  // Status and snapshot each learn when the native session becomes readable.
  const [nativeHistory, setNativeHistory] = useState<string>();
  const snapshotHistory = props.recoverySnapshot?.agents.find(
    (agent) => agent.agent_id === props.id,
  )?.history;
  // One view per conversation. A conversation created here keeps the view
  // (and the field the person is typing in) that it was created in.
  const view = props.viewKey ?? `${props.identity}:${props.id}`;
  return (
    <>
      <span
        className="ah-visually-hidden"
        role="status"
        data-testid="handoff-arrival"
      >
        {localHandoff?.title ? handoffText.arrived(localHandoff.title) : null}
      </span>
      <SpinoffProvider
        key={view}
        parent={props.id}
        recheck={`${snapshotHistory}:${nativeHistory}`}
        onLogin={props.onLogin}
        timeline={timelineItems}
        place={{
          parentTitle: props.title,
          workspaceId: props.workspace.workspace_id,
          workspaceName: props.workspace.display_name ?? props.workspace.name,
          csrf: props.csrf,
          githubState: props.recoverySnapshot?.auth?.native_github.state,
        }}
      >
        <ProcessProvider
          key={view}
          id={props.id}
          csrf={props.csrf}
          onLogin={props.onLogin}
          onStatusEvent={props.onStatusEvent}
        >
          <OwnMachineUseProvider key={view}>
            <NoticeStackProvider>
              <BrowserConversationContent
                {...props}
                localHandoff={localHandoff}
                rememberHandoff={rememberHandoff}
                onNativeHistory={setNativeHistory}
              />
            </NoticeStackProvider>
          </OwnMachineUseProvider>
        </ProcessProvider>
      </SpinoffProvider>
    </>
  );
}
function BrowserConversationContent({
  workspace,
  archive,
  onArchive,
  archiveNotice,
  onDeferredStopAbandoned,
  onClose,
  onRename,
  archiveBusy,
  closeBusy,
  archiving,
  restoreBlockedReason,
  id,
  title,
  serverTitle,
  identity,
  store,
  journalOffline,
  serverUnavailable,
  connectionQuiet = false,
  recoverySnapshot,
  onStatusEvent,
  csrf,
  onLogin,
  onSessionCreated,
  onWorkspaceSignInChanged,
  onHandoffStarted,
  localHandoff,
  rememberHandoff,
  onNativeHistory,
  github,
  nextWaiting,
  creation,
  viewKey,
  onOpenLinkSetting,
  onRestoreWorkspace,
  newShellPlace,
  newShellPlaceShown = false,
  focusNewDraft = false,
  showClaudeRenewal = false,
  newShellBack,
}: {
  /** Opens Settings on the conversation links row, over this view. */
  onOpenLinkSetting?: () => void;
  onWorkspaceSignInChanged?: () => void;
  /** Shows the hidden workspace a conversation link pointed at again. */
  onRestoreWorkspace?: () => void;
  /** A conversation this tab is creating, shown until it has an ID. */
  creation?: Creation;
  /** The new shell's workspace place and # list, beside a new conversation's field. */
  newShellPlace?: (draft: ConversationDraft) => ReactNode;
  /** The place is on screen, so the explanation offer and back spacer give way. */
  newShellPlaceShown?: boolean;
  focusNewDraft?: boolean;
  showClaudeRenewal?: boolean;
  /** Where a new conversation opened from another conversation returns. */
  newShellBack?: { href: string; name: string };
  /** Names the view instead of the conversation ID; see BrowserConversation. */
  viewKey?: string;
  /** The walk to the next conversation waiting for the person (experimental). */
  nextWaiting?: NextWaiting;
  /** The person's GitHub connection, when it needs saying here: the app
   * reads it from the snapshot, not from this conversation. */
  github?: ReactNode;
  workspace: Workspace;
  archive?: Agent;
  onArchive?: (
    agent: Agent,
    archived: boolean,
    origin?: "foot",
  ) => Promise<boolean>;
  archiveNotice?: ReactNode;
  onDeferredStopAbandoned?: (identity: string) => void;
  onClose?: (agent: Agent) => Promise<unknown>;
  onRename?: Pick<RailRename, "save" | "state">;
  archiveBusy?: boolean;
  closeBusy?: boolean;
  archiving?: boolean;
  restoreBlockedReason?: string;
  id?: string;
  title?: string;
  serverTitle?: string;
  identity: string;
  store: ConversationStore;
  journalOffline: boolean;
  serverUnavailable: boolean;
  /** An outage episode is open (connectionNotice.ts): the frame's
   * connection banner owns it, so the notices that follow from it (state
   * uncertain, history not read, event gap, send outcome) stay quiet until
   * the view has recovered. Writes are guarded by the other two props. */
  connectionQuiet?: boolean;
  recoverySnapshot?: Snapshot;
  onStatusEvent: (
    listener: (
      id: string,
      kind: string,
      payload?: Record<string, unknown>,
    ) => void,
  ) => () => void;
  csrf?: string;
  onLogin: () => void;
  onSessionCreated: (session: Session) => void;
  onHandoffStarted?: () => void;
  localHandoff?: LocalHandoff;
  rememberHandoff: (handoff: LocalHandoff) => void;
  onNativeHistory?: (history?: string) => void;
}) {
  const transientNotices = useAgentNotices(store, id ?? "");
  const creating = !id && !!creation;
  const subscriptionState = recoverySnapshot?.workspace_subscriptions;
  const workspaceSignIn = choiceForWorkspace(subscriptionState, workspace);
  const conversationSignIn = id
    ? (archive?.subscription ??
      recoverySnapshot?.agents.find((agent) => agent.agent_id === id)
        ?.subscription)
    : undefined;
  const assignmentRevision = conversationSignIn?.assignment_revision;
  const subscriptionLabel = id
    ? conversationSignIn?.label
    : subscriptionState?.subscriptions.find(
        (sub) => sub.id === workspaceSignIn?.subscription_id,
      )?.label;
  const subscriptionWithheld = id
    ? conversationSignIn?.reason === "subscription_withheld"
    : subscriptionState?.recovery_only &&
      workspaceSignIn?.choice === "assigned";
  const subscriptionRefusal = subscriptionWithheld
    ? workspaceSubscriptionReason("subscription_withheld")
    : conversationSignIn && conversationSignIn.send_state !== "ready"
      ? workspaceSubscriptionReason(conversationSignIn.reason)
      : undefined;
  const subscriptionChip = subscriptionLabel ? (
    <WorkspaceSubscriptionChip label={subscriptionLabel} />
  ) : undefined;
  // The first message with no workspace waits for workspace creation before
  // anything is sent; the field keeps its text on refusal.
  const firstBusy = useRef(false);
  // This mount began as a creation; a conversation reopened later is not.
  const createdInView = useRef(!id);
  const emptyPressCleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => emptyPressCleanup.current?.(), []);
  const questionPanel = useQuestionPanelMemory(identity, id);
  const {
    key: questionDraftScope,
    memory: questionPanelMemory,
    update: updateQuestionPanel,
  } = questionPanel;
  // Ownership of the text is known before the open-question projection
  // catches up. Keep only a display fence here, not another copy of the send.
  const answerFences = useRef({
    scope: questionDraftScope,
    entries: new Map<string, { snapshot?: string; frontier?: string }>(),
  });
  if (answerFences.current.scope !== questionDraftScope)
    answerFences.current = { scope: questionDraftScope, entries: new Map() };
  const noteAnswerClaim = useCallback(
    (entryKey: string, command: string) => {
      const fences = answerFences.current;
      if (fences.scope !== questionDraftScope || fences.entries.has(entryKey))
        return;
      const metadata = store.readMetadata();
      const status = id ? metadata.statuses.get(id) : undefined;
      const receiptPosition =
        status?.command_id === command &&
        (status.send_receipt || status.ack) === "accepted"
          ? status.journal_cursor
          : undefined;
      fences.entries.set(entryKey, {
        snapshot: metadata.snapshotCursor,
        frontier: receiptPosition ?? store.journalFrontier(),
      });
    },
    [id, questionDraftScope, store],
  );
  const ownAnswerClaimed = useCallback(
    (command: string) =>
      updateQuestionPanel((memory) => {
        const own = memory.pending.find(
          (send) => send.command === command && send.kind === "answer",
        );
        if (own) noteAnswerClaim(own.entryKey, own.command);
        return withOwnedQuestionAnswer(memory, command);
      }),
    [noteAnswerClaim, updateQuestionPanel],
  );
  const {
    current,
    statusStale,
    statusLost,
    readingStatusAfterSend,
    opened,
    setOpenAttempt,
    entries,
    next,
    historyRevision,
    draftSource,
    receipt,
    sendObservation,
    problem,
    problemAwaitingRetry,
    busy,
    continuation,
    events,
    live,
    setConfirmStop,
    workingMode,
    setWorkingMode,
    finishedInBackground,
    details,
    setDetails,
    section,
    focusedOnOpen,
    feed,
    wasAtBottom,
    readingAnchor,
    unseen,
    setUnseen,
    awayFromLatest,
    setAwayFromLatest,
    captureAnchor,
    restoreAnchor,
    adoptPlace,
    positioningHistory,
    ambiguous,
    alive,
    generation,
    submittedKey,
    sendKey,
    uncertainKey,
    answeredKey,
    sentAfterKey,
    resentKey,
    lostSend,
    endUnknown,
    refresh,
    setBusy,
    setReceipt,
    setSendObservation,
    setContinuation,
    navigate,
    historyError,
    historyCut,
    cutOff,
  } = useConversation({
    workspace,
    id,
    identity,
    store,
    journalOffline,
    connectionQuiet,
    recoverySnapshot,
    onStatusEvent,
    onLogin,
    onClaimed: ownAnswerClaimed,
  });
  const coldHistory = useRef(entries.length === 0);
  const { presentTranscript, retainedOnMount } = useTranscriptOpening(
    entries.length > 0,
  );
  const storagePressure = useStoragePressure();
  const serverResources = useServerResources();
  const openServerPlace = usePlaceNavigation();
  // One object per page, so the composer keeps its dictation engine.
  const speech = useMemo(
    () => ({ onOpenSettings: () => navigate(settingsHref("sanelu")) }),
    [navigate],
  );
  const nativeHistory = current?.native_history;
  const emptyConversation = !next && !entries.some((e) => e.kind === "user");
  // Reserve the first-send layout before a kept message can appear. An
  // empty viewport isn't proof of an empty conversation: while status is
  // loading, use the catalogue's observation that no native history exists.
  const startedEmpty = useRef(false);
  if (
    emptyConversation &&
    (opened
      ? current?.state === "idle"
      : (nativeHistory ?? archive?.history) === "missing")
  )
    startedEmpty.current = true;
  useEffect(() => {
    onNativeHistory?.(nativeHistory);
  }, [nativeHistory, onNativeHistory]);
  useEffect(() => {
    if (storagePressure.check) void refresh(true, true);
  }, [storagePressure.check, refresh]);
  // A journal invalidation starts a status re-read, not an outage. Writes
  // remain blocked by statusStale immediately; only its warning waits for
  // the read so a normal first send does not flash an outage card.
  // During an outage the connection banner says it; these wait for the
  // recovery reads after it rather than appearing as it ends.
  // An ordinary send re-read can still be in flight when the first reply
  // arrives. The old empty status isn't a failure; a failed read clears
  // readingStatusAfterSend and restores the normal warning.
  const readingFirstSend =
    (createdInView.current || startedEmpty.current) &&
    nativeHistory === "missing" &&
    readingStatusAfterSend;
  const visibleStatusStale = useSettledWarning(
    statusStale && !connectionQuiet && !readingFirstSend,
    `${identity}/${id ?? ""}`,
  );
  const visibleHistoryError = useSettledWarning(
    historyError && !connectionQuiet,
    `${identity}/${id ?? ""}`,
  );
  // Missed events start a native re-read at once (conversationStore). A new
  // conversation's first snapshot is often behind the stream on a loaded
  // host, so the gap is marked and that read closes it moments later; the
  // notice waits for the read, as the stale-status warning does.
  const missedEvents = showMissedEvents(!!live?.missed, current);
  // A new conversation's first snapshot often trails the stream on a loaded
  // host, and the read that closes that gap can outlast the ordinary settle.
  // Give it the history-card wait so the gap card does not flash and push the
  // composer stack up and back down during the first turn.
  const visibleMissedEvents = useSettledWarning(
    missedEvents && !connectionQuiet,
    `${identity}/${id ?? ""}`,
    createdInView.current ? historyCardDelay : 800,
  );
  // The card waits for the quiet re-read (useConversation): a refusal it
  // fixes is never shown. A cut record is shown at once.
  const historyCard = useSettledWarning(
    historyError && !connectionQuiet,
    `${identity}/${id ?? ""}`,
    historyCut ? 800 : historyCardDelay,
  );
  // An explicit check shows that it ran: Checking… while it runs, and for
  // a history that still cannot be read, that it was checked.
  const [recheck, setRecheck] = useState<{
    key: string;
    state: "running" | "done";
    /** When it was done: a press that finds the same shows a new time. */
    at?: number;
  }>();
  const recheckKey = `${identity}/${id ?? ""}`;
  const recheckState = recheck?.key === recheckKey ? recheck.state : undefined;
  const checkedAt = formatDate(recheck?.at ?? Date.now(), {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
  const runRecheck = () => {
    if (
      continuation &&
      continuation !== "uncertain" &&
      continuation !== "pending"
    )
      setContinuation(undefined);
    setRecheck({ key: recheckKey, state: "running" });
    // Status reconciliation can start a history read after the check begins.
    // Wait for that read after refresh, not alongside it: reconnect may have
    // joined an in-flight read, while an earlier readNow saw nothing running.
    void refresh(true, true)
      .then(() =>
        Promise.all([id ? store.readNow(id) : undefined, held.recheck()]),
      )
      .finally(() =>
        setRecheck((r) =>
          r?.key === recheckKey && r.state === "running"
            ? { key: recheckKey, state: "done", at: Date.now() }
            : r,
        ),
      );
  };
  const conversationRecheck = (
    <Button
      data-testid="conversation-recheck"
      size="row"
      variant="secondary"
      label={recheckState === "running" ? txt.rechecking : txt.recheck}
      pending={recheckState === "running"}
      onPress={runRecheck}
    />
  );
  // A result belongs to the failure it checked: once the history reads
  // again, a later failure starts without one.
  useEffect(() => {
    if (!historyError) setRecheck(undefined);
  }, [historyError]);
  // Likewise a check belongs to the send whose outcome it looked for.
  useEffect(() => {
    void sendObservation?.command;
    setRecheck(undefined);
  }, [sendObservation?.command]);
  const visibleRecovery = useSettledWarning(
    !connectionQuiet &&
      !!(
        (ambiguous && !busy && sendObservation?.state !== "pending") ||
        current?.state === "uncertain" ||
        historyError ||
        (continuation && !["ready", "pending"].includes(continuation))
      ),
    `${identity}/${id ?? ""}`,
  );
  const nativeSettings = latestSettings(entries);
  const openMachines = useOpenMachines();
  const [modelExpanded, setModelExpanded] = useState(false);
  const guide = id
    ? guideOwner(identity, id)
    : creating
      ? creationGuideOwner(identity, workspace.workspace_id)
      : undefined;
  const startedGoal = useGuide(guide)?.goal;
  const modelDraft =
    id ?? (creation ? (creation.worktree ? "new-worktree" : "new") : undefined);
  const [draftChoice, setModelChoice] = useDraftModelChoice(
    modelDraft && draftModelKey(identity, workspace.workspace_id, modelDraft),
  );
  const recoveredChoice =
    !id && creation
      ? recoveredCreationChoice(identity, workspace.workspace_id)
      : undefined;
  const { data: models } = usePiModels();
  const modelChoice = emptyConversation
    ? (draftChoice ?? recoveredChoice)
    : undefined;
  const goalModel = startedGoal?.model
    ? /^([a-z0-9][a-z0-9._-]{0,39})\/(.+)$/.exec(startedGoal.model)
    : undefined;
  const goalChoice =
    !id && emptyConversation && goalModel
      ? {
          provider: goalModel[1],
          model: goalModel[2],
          thinking: startedGoal?.thinking,
        }
      : undefined;
  const selectedChoice = modelChoice ?? goalChoice;
  useEffect(() => {
    // Once native history contains a message, the draft intent is spent.
    if (!emptyConversation && draftChoice) setModelChoice(undefined);
  }, [emptyConversation, draftChoice, setModelChoice]);
  const canChooseFirstModel =
    emptyConversation && !current?.command_id && !busy && !ambiguous;
  const preferences = useSessionPreferences();
  const workspaceModel = !id
    ? preferences.workspaceModels[workspace.workspace_id]
    : undefined;
  const modelText = useText(workspaceModelText);
  const scheduleMemory = useText(scheduleMemoryText);
  const newShellText = useText(newConversationText);
  const selectedModel =
    (selectedChoice
      ? `${selectedChoice.provider ?? "openai-codex"}/${selectedChoice.model}`
      : undefined) ??
    nativeSettings.model ??
    (current?.startup_choice
      ? `${current.startup_choice.provider ?? "openai-codex"}/${current.startup_choice.model}`
      : undefined) ??
    (workspaceModel
      ? `${workspaceModel.provider}/${workspaceModel.model}`
      : undefined) ??
    (!id && models?.default_model
      ? `${models.default_provider ?? "openai-codex"}/${models.default_model}`
      : undefined);
  const activeScheduleModel = current?.active_schedule_model;
  const headerModel = activeScheduleModel
    ? `${activeScheduleModel.provider ?? "openai-codex"}/${activeScheduleModel.model}`
    : selectedModel;
  const selectedProvider = providerPrefix.exec(selectedModel ?? "")?.[1];
  const quick = useQuickModelList();
  const selectedCatalogModel = models?.models?.find(
    (model) =>
      (model.provider ?? "openai-codex") ===
        (selectedProvider ?? "openai-codex") &&
      model.id === selectedModel?.replace(providerPrefix, ""),
  );
  // A goal's model is a suggestion with a daemon fallback; only an applied
  // choice can block this send.
  const modelBlocked =
    !subscriptionLabel &&
    refused(selectedCatalogModel) &&
    (!goalChoice || !!modelChoice);
  const chatOnly = models?.routes?.some(
    (r) => r.provider === selectedProvider && r.interactive_only,
  );
  const displayModel = shortModel(selectedModel) ?? txt.modelUnknown;
  const contextState = contextUsage({
    entries,
    fragments: live?.fragments,
    model: headerModel,
    catalog: models,
  });
  // The context page (Sivu) replaces the conversation below the top bar;
  // the route says it is open so a reload or a shared link keeps it.
  const location = useLocation();
  const contextOpen =
    !!id && new URLSearchParams(location.search).get("context") === "1";
  // A compaction from the page reads it again when Pi has answered.
  const [contextRead, setContextRead] = useState(0);
  const contextDetail = useContextDetail(
    id,
    contextOpen,
    `${entries.at(-1)?.entry_key}:${entries.length}:${contextState?.phase}:${contextRead}`,
    contextState?.phase === "known" ? contextState.tokens : undefined,
    onLogin,
  );
  const toggleContext = () => {
    const q = new URLSearchParams(location.search);
    if (!contextOpen) {
      q.set("context", "1");
      navigate(`${location.pathname}?${q}`, { state: { contextFrom: true } });
      return;
    }
    // Opened from here: going back is closing. A direct link closes in place.
    if ((location.state as { contextFrom?: boolean } | null)?.contextFrom)
      navigate(-1);
    else {
      q.delete("context");
      navigate(`${location.pathname}${q.size ? `?${q}` : ""}`, {
        replace: true,
      });
    }
  };
  useMessageLink(id);
  const contextWasOpen = useRef(contextOpen);
  useEffect(() => {
    if (contextWasOpen.current && !contextOpen) {
      const phoneTrigger = document.querySelector<HTMLElement>(
        ".ah-agent-header .ah-phone-facts",
      );
      if (phoneTrigger?.getClientRects().length) phoneTrigger.focus();
      else
        document
          .querySelector<HTMLElement>(
            ".ah-agent-header [data-testid='context-ring']",
          )
          ?.focus();
    }
    contextWasOpen.current = contextOpen;
  }, [contextOpen]);
  const selectedThinking =
    selectedChoice?.thinking ??
    nativeSettings.thinking ??
    current?.startup_choice?.thinking ??
    workspaceModel?.thinking ??
    (!id ? models?.default_thinking : undefined);
  const quickValue = selectedModel
    ? {
        provider: selectedProvider ?? "openai-codex",
        model: selectedModel.replace(providerPrefix, ""),
        thinking: selectedThinking,
      }
    : undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the picker's UI resets on route change, not the draft choice.
  useEffect(() => {
    setModelExpanded(false);
  }, [workspace.workspace_id, id]);
  const { get: draftNow, change: changeDraft } = draftSource;
  // Recap and waiting states need to know whether a draft exists, not its text.
  const drafting = useDraftValue(draftSource, (text) => !!text.trim());
  // What the field's quote answers, for this conversation
  // only. The next message sent takes it; a slash command goes without it,
  // since Pi reads one only at the start of the text.
  const [replyTarget, setReplyTarget] = useState<{
    agent: string;
    key: string;
    excerpt: string;
    time?: string;
    question?: boolean;
    /** Set when the quote came back with a Stop-returned message. */
    returned?: boolean;
    /** An offer card, or one file of it (reply-view-file). */
    offer?: ReplyOffer & { id: string };
  }>();
  const replyNow =
    replyTarget && replyTarget.agent === id ? replyTarget : undefined;
  const takeReply = (text: string) => {
    if (!replyNow || text.startsWith("/")) return undefined;
    setReplyTarget(undefined);
    return {
      entry_key: replyNow.key,
      ...(replyNow.offer?.path ? { path: replyNow.offer.path } : {}),
    };
  };
  const restoreReturnedReply = useCallback(
    (reply?: ReturnedReply) => {
      if (!id) return;
      if (!reply) {
        setReplyTarget((old) => (old?.returned ? undefined : old));
        return;
      }
      setReplyTarget({
        agent: id,
        key: reply.entry_key,
        excerpt: reply.excerpt,
        question: reply.question,
        returned: true,
      });
    },
    [id],
  );
  const {
    restoreReturned: restoreReturnedDirect,
    hidden: hiddenReturned,
    prepareSend: prepareReturnedSend,
    detachReturned,
    restoreDetached,
    discardDetached,
  } = useReturnedMessages({
    identity,
    id,
    csrf,
    current,
    draftSource,
    draftNow,
    changeDraft,
    restoreReply: restoreReturnedReply,
    onLogin,
  });
  const restoreReturned = useCallback<typeof restoreReturnedDirect>(
    (items, merge) => {
      restoreReturnedDirect(items, merge);
      // Stop can return the daemon's copy before the status read that
      // acknowledged it. The message field owns the return, not two drafts.
      updateQuestionPanel((memory) =>
        items.reduce(
          (next, item) => withOwnedQuestionAnswer(next, item.message_id),
          memory,
        ),
      );
    },
    [restoreReturnedDirect, updateQuestionPanel],
  );
  // What the daemon holds or shows as not delivered is drawn from there, not
  // from this tab's record of having sent it.
  const daemonKey = [
    ...(current?.held ?? []).map((h) => h.command_id),
    ...(current?.undelivered ?? []).map((m) => m.message_id),
  ].join(" ");
  const daemonCommands = useMemo(
    () => new Set(daemonKey ? daemonKey.split(" ") : []),
    [daemonKey],
  );
  const alreadyDrafted = (command: string, text: string) => {
    const memory = questionPanel.read();
    const pending = memory.pending.find((send) => send.command === command);
    return (
      !!pending &&
      memory.drafts.some(
        ([key, draft]) =>
          key === pending.draftKey && draft.trim() === text.trim(),
      )
    );
  };
  const {
    own: ownMessage,
    onSent,
    queued,
    onQueued,
    retractRestored,
  } = useSentMessages({
    scope: `${identity}:${id ?? ""}`,
    entries,
    queue: current?.queue,
    daemonHas: daemonCommands,
    sendObservation,
    draftNow,
    changeDraft,
    restorationKey: id ? `${draftSource.key}:restored-send` : undefined,
    alreadyDrafted,
  });
  const liveWorking = !!(
    current?.run_active ??
    (current?.state === "working" || current?.state === "accepted")
  );
  const {
    acknowledgeLayoutAction,
    clear: clearLayoutSpace,
    retained: retainedLayoutSpace,
    sendLayoutOutcome,
  } = useReadingLayoutSpace({
    feed,
    scope: `${identity}/${id ?? ""}/${contextOpen}`,
    following: wasAtBottom,
    opening: positioningHistory,
    live: liveWorking && !statusStale,
    readingAnchor,
    contentKey: entries.findLast((entry) => entry.kind === "user")?.entry_key,
  });
  useReadingPositionLayout({
    entries,
    live,
    feed,
    opening: positioningHistory,
    wasAtBottom,
    readingAnchor,
    restoreAnchor,
    setUnseen,
  });
  // A conversation opened from a search hit (⌘K): read back to the hit,
  // hold it in the middle and mark its words.
  const searchJump = useSearchJump(id);
  const olderForJump = useCallback(
    () => (id ? store.older(id) : undefined),
    [id, store],
  );
  const holdForJump = useCallback(
    (anchor: { key: string; offset: number }) => {
      clearLayoutSpace();
      wasAtBottom.current = false;
      readingAnchor.current = anchor;
      if (id) store.savePosition(id, anchor);
      restoreAnchor(anchor, entries);
      setAwayFromLatest(true);
    },
    [
      id,
      store,
      entries,
      clearLayoutSpace,
      wasAtBottom,
      readingAnchor,
      restoreAnchor,
      setAwayFromLatest,
    ],
  );
  const jumpState = useJumpToHit({
    jump: presentTranscript ? searchJump : undefined,
    entries,
    next,
    older: olderForJump,
    feed,
    hold: holdForJump,
  });
  // A reply quote's original is outlined for a moment, then the view is
  // the person's own again (reply-to-message).
  useEffect(() => {
    if (searchJump?.kind !== "reply" || jumpState !== "shown") return;
    const timer = setTimeout(() => clearSearchJump(searchJump.agentId), 2000);
    return () => clearTimeout(timer);
  }, [searchJump, jumpState]);
  const { scrolled } = useFollowLatest({
    feed,
    id,
    opened,
    rows: presentTranscript ? entries.length : 0,
    opening: positioningHistory,
    wasAtBottom,
    readingAnchor,
    setAwayFromLatest,
    clearLayoutSpace,
    retainedLayoutSpace,
  });
  useEffect(() => {
    if (!finishedInBackground) return;
    const base = serverTitle ?? document.title;
    const marked = txt.attention(base);
    document.title = marked;
    return () => {
      if (document.title === marked) document.title = base;
    };
  }, [finishedInBackground, serverTitle]);
  const controlled =
    opened && !!current && current.workspace_id === workspace.workspace_id;
  // One side question beside the running work (ADR 0055, experimental). The
  // card lives in this view only and is gone when closed or on the next send.
  const sideAnswerOn = useExperimentalFeature("side-answer");
  const sideTxt = useText(sideAnswerText);
  // The text is in the ordinary tab draft, but its destination is not the
  // main conversation. Keep that intent across stale reads and reloads.
  const sideDraftKey = id ? `nah:${identity}:side-draft:${id}` : undefined;
  const sideAsking =
    !!sideDraftKey && sessionStorage.getItem(sideDraftKey) === "1";
  const [, renderSideDraft] = useState(0);
  const setSideAsking = useCallback(
    (asking: boolean) => {
      if (!sideDraftKey) return;
      if (asking) sessionStorage.setItem(sideDraftKey, "1");
      else sessionStorage.removeItem(sideDraftKey);
      renderSideDraft((n) => n + 1);
    },
    [sideDraftKey],
  );
  const [side, setSide] = useState<SideAnswerState>();
  const [sideClosed, setSideClosed] = useState<SideAnswerState>();
  const sideAbort = useRef<AbortController | undefined>(undefined);
  const sideModeAvailable =
    sideAnswerOn &&
    !subscriptionLabel &&
    !subscriptionRefusal &&
    opened &&
    controlled &&
    !!id &&
    !!csrf &&
    !statusStale &&
    !serverUnavailable;
  const sideDraftBlocked = sideModeAvailable
    ? undefined
    : subscriptionLabel || subscriptionRefusal
      ? workspaceSubscriptionReason("subscription_feature_unavailable")
      : serverUnavailable
        ? txt.serverLost
        : statusStale
          ? txt.statusStale
          : !controlled
            ? txt.waitIdleUncertain
            : sideTxt.unavailable;
  const sideTurnRunning =
    turnUnderway(current?.state, current?.run_active) ||
    !!current?.pending_question;
  const sideAskAvailable =
    sideModeAvailable &&
    sideTurnRunning &&
    archive?.archive === "active" &&
    // The main send may still return its words to this same field. Do not
    // let that recovery edit a newly started private side draft.
    !ambiguous &&
    sendObservation?.state !== "pending";
  const clearSideAnswer = useCallback(() => {
    sideAbort.current?.abort();
    sideAbort.current = undefined;
    setSide(undefined);
    setSideClosed(undefined);
  }, []);
  const askSideQuestion = useCallback(
    (raw: string) => {
      const question = raw.trim();
      if (!question || !id || !csrf || !sideModeAvailable) return;
      sideAbort.current?.abort();
      const controller = new AbortController();
      sideAbort.current = controller;
      setSideAsking(false);
      setSideClosed(undefined);
      setSide({ question, status: "waiting" });
      void requestSideAnswer(id, question, csrf, controller.signal).then(
        (result) => {
          if (controller.signal.aborted || sideAbort.current !== controller)
            return;
          sideAbort.current = undefined;
          setSide({
            question,
            status: "done",
            answer: result.answer,
            limited: result.limited,
          });
        },
        (error: unknown) => {
          if (controller.signal.aborted || sideAbort.current !== controller)
            return;
          sideAbort.current = undefined;
          if (error instanceof SideAnswerFailed && error.reason === "login")
            onLogin();
          setSide({ question, status: "failed" });
        },
      );
    },
    [sideModeAvailable, id, csrf, onLogin, setSideAsking],
  );
  const sendSideDraft = (text = draftNow()) => {
    if (!sideModeAvailable || !text.trim()) return;
    if (text === draftNow()) changeDraft("");
    askSideQuestion(text);
  };
  const routeSideDraft = (text: string) => {
    const stillSide =
      !!sideDraftKey && sessionStorage.getItem(sideDraftKey) === "1";
    if (!sideAsking && !stillSide) return false;
    // Send can await dictation or command lookup. If the person changed
    // where the field writes since that press, this press sends nowhere.
    if (sideAsking && stillSide) sendSideDraft(text);
    return true;
  };
  const startSideAsking = useCallback(() => {
    if (!sideModeAvailable) return;
    setSideAsking(true);
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLTextAreaElement>(
          ".ah-conversation-frame .ah-composer textarea",
        )
        ?.focus();
    });
  }, [sideModeAvailable, setSideAsking]);
  const closeSideAnswer = () => {
    if (side?.status === "waiting") {
      sideAbort.current?.abort();
      sideAbort.current = undefined;
      setSide(undefined);
      setSideClosed(undefined);
    } else if (side) {
      setSideClosed(side);
      setSide(undefined);
    }
  };
  const toSideDraft = (answer: string) => {
    const line =
      answer
        .split("\n")
        .map((row) => row.replace(/\*\*/g, "").trim())
        .find(Boolean) ?? "";
    // Keep an unfinished message in the field and put the carried text after it.
    changeDraft(appendLinkMessage(draftNow(), sideTxt.toDraftLine(line)));
  };
  useEffect(() => {
    const abort = () => {
      sideAbort.current?.abort();
      sideAbort.current = undefined;
    };
    window.addEventListener("pagehide", abort);
    return () => {
      window.removeEventListener("pagehide", abort);
      abort();
    };
  }, []);
  const dismissDetailsForTerminal = useCallback(() => {
    // The phone dock replaces the conversation; Details would cover its Back button.
    if (window.matchMedia("(max-width: 760px)").matches) setDetails(false);
  }, [setDetails]);
  // The workspace's shells: the top bar's toggle and the dock under the
  // composer. Vie keskusteluun adds a selection to this draft, unsent.
  const shell = useBrowserShell({
    workspaceId: workspace.workspace_id,
    workspaceLabel: workspace.display_name ?? workspace.name,
    csrf,
    onLogin,
    onPanelOpen: dismissDetailsForTerminal,
    onSendToConversation: controlled
      ? (text) => {
          const fence = text.includes("```") ? "````" : "```";
          const block = `${fence}\n${text}\n${fence}\n`;
          const draft = draftNow();
          changeDraft(
            draft.trim() ? `${draft.replace(/\s*$/, "\n\n")}${block}` : block,
          );
          requestAnimationFrame(() => {
            const field = document.querySelector<HTMLTextAreaElement>(
              ".ah-conversation-frame .ah-composer textarea",
            );
            field?.focus();
            field?.setSelectionRange(field.value.length, field.value.length);
          });
        }
      : undefined,
  });
  const [questionOutcome, setQuestionOutcome] = useState<
    "uncertain" | "stale" | null
  >(null);
  // Only the header may keep drawing the last observation during a normal
  // send reread. The composer and question actions still require fresh status.
  const headerStatusUnknown =
    statusStale &&
    (!readingStatusAfterSend ||
      statusLost ||
      connectionQuiet ||
      journalOffline ||
      serverUnavailable);
  // The permission question replaces the composer while it is open (2 Kenttä).
  const permission = usePermissionQuestion({
    question: statusStale ? undefined : current?.pending_question,
    questionForHeader: headerStatusUnknown
      ? undefined
      : current?.pending_question,
    agentId: current?.agent_id,
    identity,
    csrf,
    runActive: statusStale ? undefined : current?.run_active,
    refresh,
    onLogin,
  });
  const [recapView, setRecapView] = useState<{
    key: string;
    recap: Recap | null;
    latest: string;
    latestAt: string | null;
    unavailable: boolean;
  } | null>(null);
  const [recapAction, setRecapAction] = useState<{
    key: string;
    pending: boolean;
    error: boolean;
    uncertain: boolean;
    reason?: RecapFailureReason;
    /** The latest message when the person asked; a failure is about it. */
    through?: string;
  } | null>(null);
  const recapKey = `${identity}/${id ?? ""}`;
  const newestKey = entries.at(-1)?.entry_key;
  useEffect(() => {
    // A new native history entry can make a previously current recap stale.
    if (!id || !opened || !newestKey) return;
    // A recap is a native custom entry: revision changes without a new message key.
    void historyRevision;
    let cancelled = false;
    void readRecap(id)
      .then((result) => {
        if (!cancelled) {
          setRecapView({
            key: recapKey,
            recap: result.recap,
            latest: result.latest_message,
            latestAt: result.latest_message_at,
            unavailable: false,
          });
          if (result.recap?.through === result.latest_message)
            setRecapAction((previous) =>
              previous?.key === recapKey &&
              (previous.uncertain || previous.error)
                ? {
                    key: recapKey,
                    pending: false,
                    error: false,
                    uncertain: false,
                  }
                : previous,
            );
        }
      })
      .catch(() => {
        if (!cancelled)
          setRecapView((previous) => ({
            key: recapKey,
            recap: previous?.key === recapKey ? previous.recap : null,
            latest: previous?.key === recapKey ? previous.latest : "",
            latestAt: previous?.key === recapKey ? previous.latestAt : null,
            unavailable: true,
          }));
      });
    return () => {
      cancelled = true;
    };
  }, [id, opened, recapKey, newestKey, historyRevision]);
  const recapCurrent = recapView?.key === recapKey ? recapView : null;
  const recapNow = useMinuteNow();
  const [dismissedRecap, setDismissedRecap] = useState("");
  const dismissalKey = `oh:recap-dismissed:${recapKey}`;
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === dismissalKey)
        setDismissedRecap(`${dismissalKey}:${event.newValue ?? ""}`);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [dismissalKey]);
  const recapFingerprint = recapCurrent?.recap
    ? `${recapCurrent.recap.through}:${recapCurrent.recap.generated_at}`
    : "";
  let storedDismissal = "";
  try {
    storedDismissal = localStorage.getItem(dismissalKey) ?? "";
  } catch {
    /* Browser storage can be denied. */
  }
  const recapDismissed =
    !!recapFingerprint &&
    (dismissedRecap === `${dismissalKey}:${recapFingerprint}` ||
      storedDismissal === recapFingerprint);
  // A recap the daemon finished while the person was typing or reading waits
  // until they pause; one already showing stays, and one they asked for shows.
  const recapHold = useRecapHold({
    id,
    csrf,
    controlled:
      controlled && !statusStale && current.presence_available === true,
    drafting,
    feed,
    opened,
  });
  const { held: recapHeld } = useRecapPresentationHold({
    key: recapKey,
    fingerprint: recapFingerprint,
    received: !!recapCurrent,
    automatic: recapCurrent?.recap?.trigger === "automatic",
    activity: recapHold,
  });
  const dismissRecap = () => {
    if (!recapFingerprint) return;
    setDismissedRecap(`${dismissalKey}:${recapFingerprint}`);
    try {
      localStorage.setItem(dismissalKey, recapFingerprint);
    } catch {
      /* Keep it dismissed in this tab. */
    }
  };
  const recapRunning =
    controlled && turnUnderway(current?.state, current?.run_active);
  const shownRecap =
    recapCurrent && !recapHeld
      ? currentRecap(recapCurrent.recap, recapCurrent.latest, recapRunning)
      : null;
  // An outdated automatic recap simply waits for the daemon's next idle
  // recap. One the person asked for keeps its card as a quiet request, so
  // they need not wait for that idle interval.
  const outdatedRequest =
    !shownRecap &&
    !!recapCurrent?.recap &&
    recapCurrent.recap.trigger !== "automatic" &&
    controlled &&
    !!csrf &&
    !!id;
  const recapBusy = recapAction?.key === recapKey && recapAction.pending;
  // A failed request no longer describes the conversation once it moved on.
  const recapError =
    recapAction?.key === recapKey &&
    recapAction.error &&
    recapAction.through === recapCurrent?.latest;
  const recapUncertain = recapAction?.key === recapKey && recapAction.uncertain;
  // The daemon's newest attempt for the latest message failed. Without this
  // the card never appears when no recap was ever written, and an automatic
  // failure would look the same as a recap not yet due.
  const recapFailed =
    controlled &&
    !shownRecap &&
    recapCurrent?.latest &&
    current?.recap_failure?.through === recapCurrent.latest
      ? current.recap_failure
      : undefined;
  const recapFailedDismissed =
    !!recapFailed &&
    dismissedRecap === `${dismissalKey}:failed:${recapFailed.through}`;
  const recapReason =
    (recapError ? recapAction?.reason : undefined) ?? recapFailed?.reason;
  // Whether a recap can be made now, for the card's refresh and the header.
  const recapUnavailable =
    !controlled ||
    !csrf ||
    statusStale ||
    serverUnavailable ||
    !!problem ||
    current?.run_active === true ||
    (current?.state !== "idle" && current?.state !== "rejected") ||
    !!recapCurrent?.unavailable;
  const recapUnavailableReason =
    current?.state === "stopped"
      ? txt.resting
      : current?.state !== "idle" && current?.state !== "rejected"
        ? txt.waitTurn
        : undefined;
  // Make a recap now: the card's refresh and the header's button.
  const requestRecapNow =
    controlled && csrf && id
      ? () => {
          if (recapBusy) return;
          const key = recapKey;
          const through = recapCurrent?.latest;
          setRecapAction({
            key,
            pending: true,
            error: false,
            uncertain: false,
            through,
          });
          void requestRecap(id, csrf)
            .then(async () => {
              const result = await readRecap(id);
              if (!alive.current || key !== `${identity}/${id}`) return;
              setRecapView({
                key,
                recap: result.recap,
                latest: result.latest_message,
                latestAt: result.latest_message_at,
                unavailable: false,
              });
              setRecapAction({
                key,
                pending: false,
                error: false,
                uncertain: false,
              });
            })
            .catch(async (failure: unknown) => {
              // A lost POST reply does not mean Pi failed: check its
              // native entry before reporting an unknown result.
              try {
                const result = await readRecap(id);
                if (result.recap?.through === result.latest_message) {
                  if (alive.current && key === `${identity}/${id}`) {
                    setRecapView({
                      key,
                      recap: result.recap,
                      latest: result.latest_message,
                      latestAt: result.latest_message_at,
                      unavailable: false,
                    });
                    setRecapAction({
                      key,
                      pending: false,
                      error: false,
                      uncertain: false,
                    });
                  }
                  return;
                }
              } catch {
                /* Native read may also be unavailable. */
              }
              if (alive.current && key === `${identity}/${id}`)
                setRecapAction({
                  key,
                  pending: false,
                  error: failure instanceof RecapGenerationFailed,
                  uncertain: !(failure instanceof RecapGenerationFailed),
                  through,
                  reason:
                    failure instanceof RecapGenerationFailed
                      ? failure.reason
                      : undefined,
                });
            });
        }
      : undefined;

  const waitingWindow = useNextWaitingWindow(
    id,
    current,
    statusStale,
    archive?.archive === "archived",
  );
  const waitingOutcome = useCallback(
    (event: SendWindowEvent, command?: string, keptMessage?: string) => {
      sendLayoutOutcome(event, command, keptMessage);
      waitingWindow.outcome(event, command);
    },
    [waitingWindow.outcome, sendLayoutOutcome],
  );
  const snapshotCursor = store.readMetadata().snapshotCursor;
  const questionsNow = archive?.open_questions;
  const priorQuestions = useRef<{
    scope: string;
    cursor: string;
    questions: NonNullable<Agent["open_questions"]>;
  }>(undefined);
  const prior = priorQuestions.current;
  // While Pi appends, a snapshot can lack a stable branch scan. Keep the
  // last complete projection (and its cursor), not a newly empty list.
  const readableLiveBranch =
    archive?.archive === "active" &&
    archive.workspace_id === workspace.workspace_id &&
    archive.history === "readable" &&
    (archive.process === "daemon_managed_live" ||
      archive.process === "terminal_observed_live");
  const retainedQuestions =
    questionsNow === undefined &&
    readableLiveBranch &&
    prior?.scope === questionDraftScope &&
    snapshotCursor?.split(":")[1] === prior.cursor.split(":")[1]
      ? prior
      : undefined;
  useLayoutEffect(() => {
    if (questionsNow && snapshotCursor)
      priorQuestions.current = {
        scope: questionDraftScope,
        cursor: snapshotCursor,
        questions: questionsNow,
      };
    else if (!retainedQuestions) priorQuestions.current = undefined;
  }, [questionDraftScope, questionsNow, retainedQuestions, snapshotCursor]);
  const questionSnapshot = retainedQuestions?.cursor ?? snapshotCursor;
  const {
    start,
    submit: submitDirect,
    submitQueue: submitQueueDirect,
    nextMessageCommand,
    clearNativeQueue,
    stopNow,
    stopAttempt,
    clearStopAttempt,
    restoredQueue,
    notices,
    sendUncertain,
  } = useConversationActions({
    firstChoice:
      canChooseFirstModel && !subscriptionLabel ? modelChoice : undefined,
    assignmentRevision,
    workspace,
    id,
    csrf,
    ambiguous,
    busy,
    current,
    entries,
    questionSnapshot,
    draftNow,
    receipt,
    sendObservation,
    problem,
    problemAwaitingRetry,
    serverUnavailable,
    connectionQuiet,
    alive,
    generation,
    submittedKey,
    sendKey,
    uncertainKey,
    answeredKey,
    sentAfterKey,
    resentKey,
    lostSend,
    setBusy,
    setReceipt,
    setSendObservation,
    setConfirmStop,
    changeDraft,
    restoreReturned,
    onQueueRestored: acknowledgeLayoutAction,
    onSent,
    onQueued,
    queued,
    onSendOutcome: waitingOutcome,
    refresh,
    onLogin,
    onSessionCreated,
    navigate,
  });
  const held = useHeldMessages({
    id,
    identity,
    workspaceId: workspace.workspace_id,
    assignmentRevision,
    openingTarget: creating ? creation?.openingTarget : undefined,
    csrf,
    current,
    entries,
    draftNow,
    changeDraft,
    restoreReturned,
    refresh: () => refresh(false, true),
    onLogin,
    onSendOutcome: waitingOutcome,
    alreadyDrafted,
    onOwned: ownAnswerClaimed,
  });
  const handoffText = useText(conversationHandoffText);
  const [startingHandoff, setStartingHandoff] = useState(false);
  useLayoutEffect(() => {
    if (!startingHandoff) return;
    // The start button (or the process confirmation dialog) has now left.
    section.current
      ?.querySelector<HTMLTextAreaElement>('[data-testid="message-input"]')
      ?.focus({ preventScroll: true });
  }, [startingHandoff, section]);
  const heldSendBlocked =
    startingHandoff || held.firstPending || held.uncertain.length > 0;
  const retireRecoveredDraft = (text: string) => {
    if (id) retireFirstMessageDraft(identity, id, text);
  };
  const notDelivered = (current?.undelivered ?? []).filter(
    (m) => !hiddenReturned.has(m.message_id),
  );
  // Text this tab gave back to an untouched field while the outcome was
  // unknown leaves it again: the conversation now shows the message.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new list, not a draft edit, moves the text.
  useEffect(() => {
    for (const m of notDelivered) retractRestored(m.message_id, m.text);
  }, [daemonKey]);
  const [resolving, setResolving] = useState("");
  const settleUndelivered = async (
    m: Undelivered,
    how: "send" | "edit" | "discard",
  ) => {
    if (!id || !csrf || resolving) return;
    setResolving(m.message_id);
    held.setNotice("");
    // The field has the text before the daemon lets go of it: a lost reply
    // must not leave it in neither.
    const before = draftNow();
    const merged = restoreToDraft([m.text], before);
    if (how === "edit") changeDraft(merged);
    const takeOut = () => {
      if (how === "edit" && draftNow() === merged) changeDraft(before);
    };
    try {
      const taken = await resolveUndelivered(
        id,
        m.message_id,
        how === "send" ? "send" : "discard",
        csrf,
      );
      // Another press took it: that one has the text.
      if (!taken) takeOut();
    } catch (error) {
      if (error instanceof NotAdmitted) takeOut();
      if ((error as Error).message === "identity_lost") onLogin();
      else
        held.setNotice(
          error instanceof NotAdmitted && error.code === "capability_off"
            ? refusalReason(error.code, 409, error.rule)
            : txt.undeliveredKept,
        );
    } finally {
      setResolving("");
      void refresh(false, true);
    }
  };
  const submit = async (
    text = draftNow(),
    keepDraft = false,
    commandId?: string,
    replyTo?: ReplyTo,
    onHandoff?: () => void,
    givenReplaces?: string[],
    givenReplacesOnly?: boolean,
  ) => {
    if (heldSendBlocked) return false;
    clearSideAnswer();
    held.setNotice("");
    return prepareReturnedSend(text, keepDraft, (replaces, replacesOnly) =>
      submitDirect(
        text,
        keepDraft,
        commandId,
        replyTo,
        (command) => {
          if (!keepDraft) {
            retireRecoveredDraft(text);
            // An unchanged manual retry keeps its ID, but the send now owns
            // the text again and must be able to restore it if it also fails.
            retractRestored(command, text);
          }
          onHandoff?.();
        },
        givenReplaces ?? replaces,
        givenReplacesOnly ?? replacesOnly,
      ),
    );
  };
  const submitQueue: typeof submitQueueDirect = (
    kind,
    text,
    keepDraft,
    replyTo,
    commandId,
    givenReplaces,
    givenReplacesOnly,
    onHandoff,
    keptMessage,
  ) => {
    if (heldSendBlocked) return Promise.resolve();
    clearSideAnswer();
    held.setNotice("");
    const value = text ?? draftNow();
    const keep = keepDraft ?? false;
    return prepareReturnedSend(value, keep, async (replaces, replacesOnly) => {
      await submitQueueDirect(
        kind,
        value,
        keepDraft,
        replyTo,
        commandId,
        givenReplaces ?? replaces,
        givenReplacesOnly ?? replacesOnly,
        (command) => {
          if (!keep) {
            retireRecoveredDraft(value);
            retractRestored(command, value);
          }
          onHandoff?.(command);
        },
        keptMessage,
      );
      return true;
    }).then(() => undefined);
  };
  const sendHeld: typeof held.submit = (text, ...rest) => {
    if (id && (heldSendBlocked || ambiguous)) return;
    clearSideAnswer();
    // A notice about an earlier send's outcome is over once a new one goes,
    // as a direct send's progress replaces it.
    setReceipt("");
    const keepDraft = rest[1] ?? false;
    void prepareReturnedSend(text, keepDraft, (replaces, replacesOnly) => {
      const det =
        rest[4] === undefined && rest[5] === undefined && !keepDraft
          ? detachReturned(text)
          : undefined;
      held.submit(
        text,
        rest[0],
        rest[1],
        rest[2],
        rest[3],
        rest[4] ?? replaces ?? det?.replaces,
        rest[5] ?? replacesOnly ?? det?.replacesOnly,
        rest[6],
      );
      return true;
    });
  };
  // One warning says that a message's outcome is unknown: this tab's direct
  // send, or messages it sent while the agent was not running. It says the
  // text is in the field only while the field holds it.
  const unknownSend =
    sendUncertain ?? (held.uncertain.length ? ("held" as const) : undefined);
  const unknownInField = useDraftValue(draftSource, (value) =>
    (sendUncertain && sendObservation
      ? [sendObservation.text]
      : held.uncertain
    ).every((text) => value.includes(text.trim())),
  );
  const creationView = useCreation(
    creating ? creation : undefined,
    held.takeBack,
    section,
  );
  // Pi is not running: an eligible send is held by the daemon and starts Pi.
  const notStarted = piNotRunning(current?.state);
  // Habitat's card of a rest, and the wake the person's typing starts.
  const rest = useRest({
    id,
    workspaceId: workspace.workspace_id,
    rest:
      controlled && archive?.archive === "active" && !statusStale
        ? archive.rest
        : undefined,
    spinoffsWorking: archive?.spinoffs_working,
    interruptedTurn: !!archive?.interrupted_turn,
    csrf,
  });
  // Typing wakes a resting Pi whether or not the rest had anything to tell;
  // the card is shown only when it does.
  const resting = rest.resting && !!archive?.rest && !held.waiting.length;
  const restCard =
    resting && archive?.rest && rest.shown ? (
      <RestCard
        stop={archive.rest}
        notice={rest.report?.report}
        unavailable={
          rest.failed ||
          (!!rest.report && rest.report.availability !== "available")
        }
        wake={rest.wake}
        refusal={rest.refusal}
        interruptedTurn={!!archive.interrupted_turn}
      />
    ) : null;
  const bridgeExpected = useBridgeExpected(
    notStarted,
    useProcessView()?.inventory,
  );
  const pendingHeld = held.waiting.filter(
    (message) => !message.presentationOnly,
  );
  const waitingForPi =
    notStarted && pendingHeld.some((w) => w.state === "waiting");
  // Another agent's message waits for the same start; it is not drawn as
  // the person's, but the failure and its retry are theirs to see.
  const heldOthers = current?.held_others?.length ?? 0;
  // A failed start someone then stopped keeps its messages too: without
  // history there is nothing else to show, so the same notice offers the
  // retry (which delivers them) and the take-back.
  const ownerModelFailed =
    current?.state === "start_failed" &&
    current.start_problem === "schedule_owner_model_unavailable";
  const [scheduleRecovery, setScheduleRecovery] = useState<{
    id: string | undefined;
    provider: string;
    model: string;
    thinking?: string;
  }>();
  const recoveryChoice =
    ownerModelFailed && scheduleRecovery?.id === id
      ? scheduleRecovery
      : undefined;
  const startFailed =
    ownerModelFailed ||
    (current?.state === "start_failed" &&
      (held.waiting.some((w) => w.state === "failed") || heldOthers > 0)) ||
    (current?.state === "stopped" &&
      current.native_history === "missing" &&
      (held.waiting.length > 0 || heldOthers > 0));
  const canSend =
    !subscriptionRefusal &&
    controlled &&
    archive?.archive !== "archived" &&
    archive?.archive !== "unknown" &&
    !busy &&
    !held.busy &&
    !heldSendBlocked &&
    !ambiguous &&
    !statusStale &&
    !serverUnavailable &&
    !modelBlocked &&
    current?.auth_error !== "pi_model_unsupported" &&
    !problem &&
    (current.state === "idle" ||
      current.state === "rejected" ||
      current.state === "accepted" ||
      notStarted);
  const sendBlocked =
    (startingHandoff ? handoffText.starting : undefined) ??
    subscriptionRefusal ??
    (archive?.archive === "archived"
      ? txt.archived
      : archive?.archive === "unknown"
        ? txt.archiveUnknown
        : modelBlocked
          ? txt.chooseOtherModel
          : serverUnavailable || (connectionQuiet && statusStale)
            ? txt.serverLost
            : statusStale
              ? txt.statusStale
              : txt.waitIdleUncertain);
  // While the conversation opens, an earlier send or Stop is on its way, or
  // a status is being read again (every turn event starts one), the view
  // cannot act on a message yet; one sent meanwhile is kept (below) and goes
  // when it can. Refusing it instead refused a steer pressed as a turn ended
  // (Jari 31.10.). Any other block, a status read that failed included, is a
  // refusal the composer words: nothing refused is sent later.
  // The person's last command was answered and its outcome is on its way.
  const awaitingOutcome = sendObservation?.state === "pending";
  const sendRefused =
    !!subscriptionRefusal ||
    heldSendBlocked ||
    !!sendUncertain ||
    archive?.archive === "archived" ||
    archive?.archive === "unknown" ||
    (!!ambiguous && !busy && !awaitingOutcome) ||
    statusLost ||
    serverUnavailable ||
    modelBlocked ||
    current?.auth_error === "pi_model_unsupported" ||
    !!problem;
  const sendWhenReady =
    !sendRefused &&
    (!controlled ||
      busy ||
      statusStale ||
      (!!ambiguous && awaitingOutcome) ||
      held.busy ||
      current.state === "pending" ||
      current.state === "accepted" ||
      current.state === "stopping");
  // The first character wakes a resting agent; nothing else does. A
  // character typed before the view knows of a rest (while it opens) wakes
  // the agent once it does.
  const restKnown = controlled && !!archive && !statusStale;
  const typedUnknown = useRef<string | undefined>(undefined);
  const typed = (value: string) => {
    if (startingHandoff || !value.trim()) return;
    if (resting) rest.onTyping();
    else if (!restKnown) typedUnknown.current = id;
  };
  useEffect(() => {
    if (!restKnown || !typedUnknown.current) return;
    if (typedUnknown.current === id && resting) rest.onTyping();
    typedUnknown.current = undefined;
  }, [restKnown, resting, id, rest.onTyping]);
  // *Kerro agentille* sends at once, the way the composer's send button would
  // now: during a turn in the selected working mode, otherwise directly or
  // held until Pi starts. The person's draft stays as it is.
  const tellWorking =
    !notStarted && (current?.run_active ?? current?.state === "accepted");
  const tellBlocked = !canSend
    ? sendBlocked
    : !notStarted && !tellWorking && current?.state === "accepted"
      ? txt.waitIdle
      : undefined;
  const tell = (
    text: string,
    replyTo?: ReplyTo,
    command?: string,
    mode: "steer" | "follow_up" = workingMode,
    replaces?: string[],
    replacesOnly?: boolean,
    onHandoff?: () => void,
  ) => {
    dismissRecap();
    rest.onSend();
    if (notStarted)
      sendHeld(
        text,
        canChooseFirstModel ? modelChoice : undefined,
        true,
        command,
        replyTo,
        replaces,
        replacesOnly,
        onHandoff,
      );
    else if (tellWorking)
      return submitQueue(
        mode,
        text,
        true,
        replyTo,
        command,
        replaces,
        replacesOnly,
        onHandoff,
      );
    else
      return submit(
        text,
        true,
        command,
        replyTo,
        onHandoff,
        replaces,
        replacesOnly,
      );
  };
  const bindOwnAnswer = (command: string, entryKey: string, text: string) =>
    updateQuestionPanel((memory) =>
      withPending(memory, {
        command,
        entryKey,
        draftKey: entryKey,
        text: text.trim(),
        kind: "answer",
      }),
    );
  // An AI provider refusing the person's sign-in (aiSignIn.ts). This
  // conversation is refused when its own newest reply was refused and the
  // host has not since reported the refusal over, or when its provider is
  // refused anywhere. Its failed message waits in the field and goes by
  // itself once the provider takes the person back; so does one sent while
  // refused.
  const aiSignIn = useAISignIn();
  useOpenConversation(id);
  const [, signedInTick] = useState(0);
  const chatProvider = conversationProvider(entries, current?.startup_choice);
  const assignedFailure =
    subscriptionLabel && current?.auth_error ? current.auth_error : undefined;
  const refusedCommand =
    (current?.auth_error === "pi_auth_failed" || assignedFailure) &&
    current?.command_id
      ? `cmd:${current.command_id}`
      : undefined;
  const openingWords = refusedCommand
    ? held.local.find((entry) => entry.command_id === current?.command_id)?.text
    : undefined;
  const ownFailure = useMemo(() => {
    const turn = assignedFailure ? undefined : refusedTurn(entries);
    if (turn)
      return {
        ...turn,
        at: entries.find((e) => e.entry_key === turn.key)?.timestamp,
      };
    // The daemon's own classification, before or without a saved reply.
    if (
      !current ||
      (current.auth_error !== "pi_auth_failed" && !assignedFailure)
    )
      return undefined;
    // A status that still names the command this tab's newer send replaced
    // was read before the host took that send; the send's own message is
    // not the refused one. A refusal of any later command still counts.
    if (
      sendObservation?.supersedes &&
      sendObservation.supersedes === current.command_id &&
      sendObservation.command !== current.command_id &&
      sendObservation.state !== "rejected"
    )
      return undefined;
    const asked =
      sendObservation && sendObservation.command === current.command_id
        ? sendObservation.text
        : (openingWords ??
          entries.findLast((e) => e.kind === "user")?.content.text ??
          "");
    return {
      provider: chatProvider ?? ("openai-codex" as const),
      key: `cmd:${current.command_id ?? ""}`,
      text: asked.trim(),
      at: undefined,
    };
  }, [
    entries,
    current,
    sendObservation,
    chatProvider,
    openingWords,
    assignedFailure,
  ]);
  useEffect(() => {
    if (id && ownFailure && !subscriptionLabel && !subscriptionRefusal)
      failuresSeen.set(id, {
        provider: ownFailure.provider,
        key: ownFailure.key,
      });
  }, [id, ownFailure, subscriptionLabel, subscriptionRefusal]);
  useEffect(() => {
    const heard = () => signedInTick((n) => n + 1);
    signIns.addEventListener("signed-in", heard);
    return () => signIns.removeEventListener("signed-in", heard);
  }, []);
  const capturedAt = recoverySnapshot?.captured_at;
  const ownRefused =
    ownFailure &&
    (subscriptionLabel || !signedInFor.has(`${id}:${ownFailure.key}`)) &&
    // A snapshot taken after the refusal that no longer names the provider:
    // signed in elsewhere, or answered since.
    !(
      !subscriptionLabel &&
      ownFailure.at &&
      capturedAt &&
      Date.parse(capturedAt) > Date.parse(ownFailure.at) &&
      !aiSignIn.refused.includes(ownFailure.provider)
    )
      ? ownFailure.provider
      : undefined;
  const refusedHere =
    subscriptionLabel || subscriptionRefusal
      ? undefined
      : (ownRefused ??
        (chatProvider && aiSignIn.refused.includes(chatProvider)
          ? chatProvider
          : undefined));
  const waiting = useWaiting(identity, id);
  // The refused message comes back into the field once per failed reply.
  const inheritPanel = usePanelInheritance();
  const viewId = useRef(id);
  viewId.current = id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per failed reply.
  useEffect(() => {
    if (!id || !ownRefused || !ownFailure?.text || subscriptionRefusal) return;
    const { key, text, provider } = ownFailure;
    const command = sessionStorage.getItem(sendKey);
    // Native history can be read before the status names the refused
    // command. Link its reply to this tab's send only if the failed text
    // follows the native entry that was last when the send began.
    const arrived =
      !key.startsWith("cmd:") &&
      command &&
      sessionStorage.getItem(submittedKey)?.trim() === text &&
      lostSendArrived(entries, text, sessionStorage.getItem(sentAfterKey));
    const restored = recordRefusalRestoration(
      identity,
      id,
      key,
      arrived ? `cmd:${command}` : refusedCommand,
    );
    // Pi took the old send and refused its sign-in. Its waiting draft, not
    // a pending send record, now owns recovery even in a closed view.
    if (arrived) endUnknown(command);
    if (restored === "seen") return;
    if (restored === "native-confirmed") {
      // The saved failure can identify the provider more precisely than the
      // live status. Update an existing wait, never an edited or cleared field.
      const existing = readWaiting(identity, id);
      if (existing && !existing.from)
        writeWaiting(identity, id, { ...existing, provider, from: key });
      return;
    }
    const field = draftNow();
    const next = field.includes(text) ? field : restoreToDraft([text], field);
    if (next !== field) changeDraft(next);
    // An assigned draft stays for an explicit new press after repair, not
    // a personal sign-in event or an automatic retry.
    if (subscriptionLabel) return;
    // The marker keeps the refused message alone: anything else the field
    // held makes it an edited message, and the line under the field says
    // that all of it goes.
    writeWaiting(identity, id, {
      command: crypto.randomUUID(),
      provider,
      text,
      ...(key.startsWith("cmd:") ? {} : { from: key }),
    });
  }, [
    id,
    identity,
    ownRefused,
    ownFailure?.key,
    ownFailure?.text,
    refusedCommand,
    subscriptionLabel,
    subscriptionRefusal,
  ]);
  // A send while refused waits in the field, as it is.
  const holdForSignIn = (text: string) => {
    if (!id || !refusedHere || !text.trim()) return false;
    if (text !== draftNow()) changeDraft(text);
    writeWaiting(identity, id, {
      command: waiting?.command ?? crypto.randomUUID(),
      provider: refusedHere,
      text,
      ...(waiting?.from ? { from: waiting.from } : {}),
    });
    return true;
  };
  // An emptied field stops the wait. Read the field again in case the
  // restoration effect above just filled it in the same commit.
  useEffect(() => {
    if (id && waiting && !drafting && !draftNow().trim())
      clearWaiting(identity, id);
  }, [id, identity, waiting, drafting, draftNow]);
  // Once the provider takes the person back the waiting message goes, as
  // the field holds it then. The host must have been heard from: a view
  // still opening does not know yet whether the refusal is over.
  const [signedInNotice, setSignedInNotice] = useState<{
    id: string;
    provider: AIProvider;
    went: boolean;
  }>();
  useEffect(() => {
    if (!id) return;
    const went = wentAfterSignIn.get(id);
    if (!went) return;
    wentAfterSignIn.delete(id);
    setSignedInNotice({ id, provider: went, went: true });
  }, [id]);
  const resendNow =
    !subscriptionLabel &&
    !!id &&
    !!waiting &&
    !refusedHere &&
    !!recoverySnapshot &&
    !statusStale &&
    canSend &&
    current?.run_active !== true &&
    (notStarted || current?.state === "idle" || current?.state === "rejected");
  const resendDraft = useDraftValue(draftSource, (text) =>
    resendNow && text.trim() ? text : "",
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a waiting draft becoming sendable (or changing while sendable) retries the send.
  useEffect(() => {
    if (!resendDraft || !id || !waiting) return;
    const text = resendDraft;
    const done = () => {
      clearWaiting(identity, id);
      setSignedInNotice({ id, provider: waiting.provider, went: true });
    };
    void sendCommand(id, waiting, text).then(async (command) => {
      if (viewId.current !== id || draftNow() !== text) return;
      if (notStarted) {
        sendHeld(text, undefined, false, command);
        done();
      } else if (await submit(text, false, command)) done();
    });
  }, [id, resendDraft, waiting?.command]);
  // A lost send proven never to have reached a stopped Pi goes again by
  // itself, once, under its own command ID, held as the composer would send
  // it now: the held message owns it from then on (one bubble, its own
  // receipt), and the direct record ends. The daemon answers an ID it has
  // already taken as that same message, so a duplicated tab cannot double it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: when it becomes possible, as the field holds it then.
  useEffect(() => {
    if (
      subscriptionLabel ||
      !lostSend ||
      !current ||
      !piNotRunning(current.state) ||
      !csrf ||
      serverUnavailable ||
      held.busy ||
      heldSendBlocked ||
      sessionStorage.getItem(sendKey) !== lostSend.command
    )
      return;
    const { command, text, replyTo } = lostSend;
    held.submit(text, undefined, true, command, replyTo);
    if (!readHeld(heldStorage).some((entry) => entry.command_id === command))
      return;
    retractRestored(command, text);
    endUnknown(command);
  }, [
    lostSend,
    current,
    csrf,
    serverUnavailable,
    held.busy,
    heldSendBlocked,
    subscriptionLabel,
  ]);
  const aiNotice =
    subscriptionWithheld ||
    conversationSignIn?.reason === "subscription_experiment_off" ? (
      <WarningBanner subject="workspace-subscription" tone="warning">
        {subscriptionRefusal}
      </WarningBanner>
    ) : !statusStale && subscriptionLabel && ownRefused ? (
      <WarningBanner subject="workspace-subscription" tone="warning">
        {assignedFailure === "subscription_quota_exhausted" ||
        assignedFailure === "subscription_request_failed" ||
        assignedFailure === "pi_model_unsupported" ? (
          workspaceSubscriptionReason(
            assignedFailure === "pi_model_unsupported"
              ? "subscription_request_failed"
              : assignedFailure,
          )
        ) : (
          <Link to={settingsHref("tekoaly")}>
            {workspaceSubscriptionReason("subscription_reconnect_required")}
          </Link>
        )}
      </WarningBanner>
    ) : !statusStale && refusedHere ? (
      <AISignInWarning
        provider={refusedHere}
        onFix={() => aiSignIn.open(refusedHere)}
      />
    ) : signedInNotice?.id === id && signedInNotice ? (
      <AISignedInNotice
        provider={signedInNotice.provider}
        went={signedInNotice.went}
      />
    ) : null;
  // Messages sent before the view could act on them, in order. The text
  // leaves the field as a sent one does and waits as a bubble; each goes
  // the way the send button would send it then, once it can. A view that
  // turns out unable to send gives them back into the field and says why,
  // and so does leaving the conversation before they went.
  // The connection is down by the banner's test: a message written now waits
  // in the outbox. That the stream is down does not prove the host cannot be
  // reached, so the outbox asks it before holding a message back.
  const degraded = connectionQuiet || journalOffline;
  const offline = serverUnavailable || degraded;
  const keptKey = `${identity}:${id ?? ""}`;
  // Stored as they are kept, so a reload or a closed tab loses none of them.
  const keptStorage = id ? `nah:${identity}:kept:${id}` : "";
  type Kept = {
    id: string;
    text: string;
    mode?: "steer" | "follow_up";
    /** The agent message or offer it answers (reply-to-message). */
    replyTo?: ReplyTo;
    /** A question answer only waits for this tab's earlier send, never offline. */
    questionAnswer?: "own" | "choice";
    replaces?: string[];
    replaces_only?: boolean;
  };
  const [kept, setKeptState] = useState<{ key: string; items: Kept[] }>();
  const keptItems = kept?.key === keptKey ? kept.items : [];
  const setKept = (change: (items: Kept[]) => Kept[]) =>
    setKeptState((old) => {
      const items = change(old?.key === keptKey ? old.items : []);
      if (keptStorage)
        if (items.length)
          sessionStorage.setItem(keptStorage, JSON.stringify(items));
        else sessionStorage.removeItem(keptStorage);
      return { key: keptKey, items };
    });
  const keep = (text: string, mode?: "steer" | "follow_up") => {
    if (!text.trim() || heldSendBlocked || sendUncertain) return;
    // A kept message keeps its quote and goes with it (reply-to-message).
    const replyTo = takeReply(text);
    const detached = detachReturned(text);
    setKept((items) => [
      ...items,
      {
        id: crypto.randomUUID(),
        text,
        mode,
        replyTo,
        ...(detached
          ? {
              replaces: detached.replaces,
              replaces_only: detached.replacesOnly,
            }
          : {}),
      },
    ]);
    changeDraft("");
  };
  const keeps = keptItems.length > 0 || (!canSend && sendWhenReady);
  // Into the field as it is now: another restore may have just changed it.
  const restoreKept = (items: Kept[]) => {
    // An own answer already has its safety copy on the question. A preset
    // needs no draft: the restored question offers the same option again.
    const texts = items.filter((k) => !k.questionAnswer).map((k) => k.text);
    updateQuestionPanel((memory) =>
      items.reduce(
        (next, item) =>
          item.questionAnswer ? withoutPending(next, item.id) : next,
        memory,
      ),
    );
    if (texts.length) changeDraft(restoreToDraft(texts, draftNow()));
  };
  const giveBackKept = (reason?: string) => {
    setKept(() => []);
    restoreKept(keptItems);
    if (reason) held.setNotice(txt.keptNotSent(reason));
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the first kept message goes when the view's state allows it.
  useEffect(() => {
    const next = keptItems[0];
    // setKept has already persisted these texts, so they now own the draft.
    if (keptStorage)
      for (const item of keptItems)
        if (!item.questionAnswer) retireRecoveredDraft(item.text);
    if (next && offline && keptItems.some((item) => item.questionAnswer)) {
      restoreKept(keptItems.filter((item) => item.questionAnswer));
      setKept((items) => items.filter((item) => !item.questionAnswer));
      return;
    }
    // Messages kept while the connection was still believed good were
    // written before everything in the outbox: they join it, ahead of it,
    // rather than waiting on a send that cannot go or being given back.
    if (
      next &&
      id &&
      offline &&
      !keptItems.some((k) => attachmentsIn(k.text).length)
    ) {
      const now = Date.now();
      if (
        enqueueFirst(
          identity,
          id,
          keptItems.map((k) => ({
            command_id: crypto.randomUUID(),
            text: k.text,
            ...(k.replyTo ? { reply_to: k.replyTo } : {}),
            ...(k.replaces ? { replaces: k.replaces } : {}),
            ...(k.replaces_only ? { replaces_only: true } : {}),
            created: now,
          })),
        )
      ) {
        setKept(() => []);
        return;
      }
    }
    if (!next || (tellBlocked && sendWhenReady)) return;
    if (tellBlocked)
      return giveBackKept(
        controlled || sendRefused ? tellBlocked : problem || txt.loading,
      );
    setKept((items) => items.slice(1));
    if (next.questionAnswer) {
      const entry = next.replyTo?.entry_key;
      tell(
        next.text,
        next.replyTo,
        next.id,
        next.mode,
        undefined,
        undefined,
        next.questionAnswer === "own" && entry
          ? () => bindOwnAnswer(next.id, entry, next.text)
          : undefined,
      );
    } else if (next.mode && tellWorking)
      void submitQueue(
        next.mode,
        next.text,
        true,
        next.replyTo,
        undefined,
        next.replaces,
        next.replaces_only,
        undefined,
        next.id,
      );
    else
      tell(
        next.text,
        next.replyTo,
        undefined,
        undefined,
        next.replaces,
        next.replaces_only,
      );
  }, [keptItems, tellBlocked, sendWhenReady, offline]);
  // Messages kept by a view that is gone (left, reloaded) were never sent:
  // they come back into the field rather than go later unasked.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per conversation shown.
  useEffect(() => {
    if (!keptStorage) return;
    let left: Kept[] = [];
    try {
      left = JSON.parse(sessionStorage.getItem(keptStorage) ?? "[]");
    } catch {
      /* Unreadable: nothing to give back. */
    }
    sessionStorage.removeItem(keptStorage);
    if (Array.isArray(left) && left.length) restoreKept(left);
  }, [keptStorage]);
  // The outbox: plain messages written while the connection is down, or
  // behind others that still wait, in the order they were written. They are
  // kept on this device and go, one at a time and each under its own command
  // ID, the way the send button would send them once the view can act; from
  // then on the ordinary send path owns the outcome.
  const outbox = useOutbox(identity, id);
  const queueing = !!id && !!csrf && (outbox.length > 0 || offline);
  const outboxLead = useOutboxLead(
    `nah-outbox:${identity}:${id ?? ""}`,
    outbox.length > 0,
  );
  // The composer lets a message through while it is queueing, so the outbox
  // can take it; whatever the outbox cannot keep is refused as before.
  // A failed status read blocks delivery, not putting plain text on this
  // device. An unknown send outcome still blocks the next message, so that
  // its text is not queued again behind it.
  const outcomeUnknown =
    heldSendBlocked ||
    !!sendUncertain ||
    (!!ambiguous && !busy && !awaitingOutcome);
  const outboxAccepts =
    !replyNow?.question &&
    queueing &&
    !outcomeUnknown &&
    archive?.archive !== "archived" &&
    archive?.archive !== "unknown" &&
    !modelBlocked &&
    current?.auth_error !== "pi_model_unsupported";
  /** Puts a message into the outbox. False leaves it where it is (storage
   * refused it, or it carries an attachment, which is not queued). */
  const queueOut = (text: string, replyTo?: ReplyTo) => {
    if (!id || !text.trim() || attachmentsIn(text).length) return false;
    const detached = detachReturned(text);
    if (
      !enqueue(
        identity,
        id,
        text,
        replyTo,
        detached?.replaces,
        detached?.replacesOnly,
      )
    ) {
      restoreDetached(text);
      return false;
    }
    retireRecoveredDraft(text);
    changeDraft("");
    return true;
  };
  /** Takes over a message written while the connection is down (or while
   * others wait): it is in the outbox before anything else happens, and the
   * outbox decides when it goes. False leaves the message to the caller. */
  const viaOutbox = (text: string) =>
    outboxAccepts &&
    !!text.trim() &&
    !attachmentsIn(text).length &&
    queueOut(text, takeReply(text));
  const heldStorage = id
    ? `nah:${identity}:held:${id}`
    : `nah:${identity}:held:`;
  const handedOver = (command: string) =>
    sessionStorage.getItem(sendKey) === command ||
    readHeld(heldStorage).some((l) => l.command_id === command);
  const outboxHead = outbox[0];
  const [probeTick, setProbeTick] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the head goes when the view can act on it; the state it reads is listed.
  useEffect(() => {
    void probeTick;
    if (
      !id ||
      !outboxHead ||
      !outboxLead ||
      serverUnavailable ||
      tellBlocked ||
      keptItems.length ||
      !csrf
    )
      return;
    let live = true;
    let timer: number | undefined;
    void (async () => {
      if (degraded && !(await hostReachable())) {
        if (live)
          timer = window.setTimeout(() => setProbeTick((n) => n + 1), 3000);
        return;
      }
      if (!live) return;
      // Another tab or an earlier run of this effect may have sent it.
      const [first] = readOutbox(identity, id);
      if (first?.command_id !== outboxHead.command_id) return;
      tell(
        first.text,
        first.reply_to,
        first.command_id,
        "follow_up",
        first.replaces,
        first.replaces_only,
      );
      if (handedOver(first.command_id))
        removeFromOutbox(identity, id, first.command_id);
    })();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [
    outboxHead?.command_id,
    outboxLead,
    degraded,
    serverUnavailable,
    tellBlocked,
    keptItems.length,
    csrf,
    current,
    busy,
    held.busy,
    sendObservation,
    probeTick,
  ]);
  // Kerro agentille on an ended worker's row: this conversation started it.
  // A request during a turn waits as a follow-up; a steer would redirect
  // the turn the person started.
  const spinoffs = useContext(SpinoffContext);
  const questionsSlot = useQuestionsSlot();
  const ownAnswersOnTheirWay = new Map(
    questionPanelMemory.pending
      .filter((send) => send.kind === "answer")
      .map((send) => [send.entryKey, send]),
  );
  // The pending record ties the editor's safety copy to the ordinary send.
  // Closing a question doesn't settle that send (another tab may have won).
  const draftsHere = new Map(
    questionPanelMemory.drafts.filter(
      ([key]) => !ownAnswersOnTheirWay.has(key),
    ),
  );
  const draft = (key: string) => draftsHere.get(key) ?? "";
  const selectQuestion = useCallback(
    (next?: string) =>
      updateQuestionPanel((memory) => withSelected(memory, next)),
    [updateQuestionPanel],
  );
  const questionsWereActive = useRef(false);
  useEffect(() => {
    if (questionsSlot?.active) {
      questionsWereActive.current = true;
      return;
    }
    if (!questionsWereActive.current) return;
    questionsWereActive.current = false;
    selectQuestion(undefined);
  }, [questionsSlot?.active, selectQuestion]);
  const selectedQuestion = questionPanelMemory.selected;
  const questionText = useText(openQuestionsText);
  const onHandoffInvalidated = useCallback(
    (recheck: () => void) =>
      onStatusEvent((agentId, kind) => {
        // During a turn, native writes invalidate history repeatedly and
        // cannot expose a new offer. The turn observation reads on settling.
        if (
          !tellWorking &&
          id &&
          agentId === id &&
          kind === "snapshot.invalidated"
        )
          recheck();
      }),
    [id, onStatusEvent, tellWorking],
  );
  const handoff = useConversationHandoff(
    id,
    csrf,
    `${current?.command_id ?? ""}:${current?.state ?? ""}:${current?.run_active ?? ""}`,
    onHandoffInvalidated,
  );
  const predecessor =
    localHandoff &&
    recoverySnapshot?.agents.find(
      (agent) => agent.agent_id === localHandoff.from,
    );
  const ownQuestions = questionsNow ?? retainedQuestions?.questions ?? [];
  // Before the native move, these are still the predecessor's questions.
  // Keep them readable, but don't send against an unconfirmed projection.
  const carriedQuestions =
    localHandoff &&
    handoff.previousState !== "source_kept" &&
    predecessor?.archive !== "archived" &&
    (predecessor || !archive)
      ? ((predecessor ? predecessor.open_questions : localHandoff.questions) ??
        [])
      : [];
  const openQuestions = carriedQuestions.length
    ? [
        ...ownQuestions,
        ...carriedQuestions.filter(
          (q) => !ownQuestions.some((own) => own.entry_key === q.entry_key),
        ),
      ]
    : ownQuestions;
  const workerReadAtMove = useRef<{ data?: Spinoffs }>(undefined);
  const moveSettled = handoff.previousState === "archived";
  if (moveSettled && !workerReadAtMove.current)
    workerReadAtMove.current = { data: spinoffs?.data };
  const carriedRuns =
    handoff.previousState !== "source_kept" &&
    (!moveSettled ||
      spinoffs?.data === workerReadAtMove.current?.data ||
      spinoffs?.data?.availability !== "available")
      ? localHandoff?.workers
      : undefined;
  // While a continuation opens, its source is on the way out. A stale rail
  // row for it should not add and remove a phone header row above the reply.
  const departingSource =
    handoff.previousState === "opening" || handoff.previousState === "archived"
      ? handoff.previous
      : undefined;
  const questionConversations = [
    ...(id ? [id] : []),
    ...(handoff.previous ? [handoff.previous] : []),
    ...handoff.ancestors,
  ];
  // The host's open-question projection already accounts for native history.
  // A transcript reply cannot override it: it may be a clarification or a
  // message Stop gave back. Only typed sends still on their way bridge it.
  const localAnswers = new Map<string, string>();
  const caughtUp: string[] = [];
  for (const [entryKey, fence] of answerFences.current.entries) {
    // Do not reopen from the same projection or one behind the journal
    // that was already known at acceptance. A newer projection decides,
    // including a question reopened by Stop or by taking back a queue item.
    const waiting =
      (!!fence.snapshot && questionSnapshot === fence.snapshot) ||
      isBehindJournal(questionSnapshot, fence.frontier);
    if (waiting) localAnswers.set(entryKey, "");
    else caughtUp.push(entryKey);
  }
  useLayoutEffect(() => {
    for (const key of caughtUp) answerFences.current.entries.delete(key);
  });
  const answerTo = (
    replyTo: ReplyTo | undefined,
    text: string,
    command: string,
  ) => {
    if (replyTo?.clarify || replyTo?.path || !replyTo?.entry_key) return;
    if (daemonCommands.has(command)) return;
    if (
      sendObservation?.command === command &&
      (sendObservation.state === "rejected" ||
        sendObservation.state === "uncertain")
    )
      return;
    localAnswers.set(replyTo.entry_key, text);
  };
  const fromSameRead = (cursor?: string) =>
    cursor !== undefined && cursor === questionSnapshot;
  for (const message of queued) {
    // For worker asks, the live Pi queue is the only pending-answer fact.
    // The feed's delivery grace is not: another tab may have taken it back.
    if (
      message.left === undefined &&
      (!message.accepted ||
        fromSameRead(message.questionSnapshot) ||
        message.replyTo?.entry_key.startsWith("tf_"))
    )
      answerTo(message.replyTo, message.text, message.command);
  }
  for (const message of held.local) {
    if (!message.uncertain && !message.delivered)
      answerTo(message.reply_to, message.text, message.command_id);
  }
  for (const message of keptItems)
    if (message.questionAnswer)
      answerTo(message.replyTo, message.text, message.id);
  if (
    sendObservation?.command &&
    (sendObservation.state === "pending" ||
      (sendObservation.state === "accepted" &&
        fromSameRead(sendObservation.questionSnapshot)))
  )
    answerTo(
      sendObservation.replyTo,
      sendObservation.text,
      sendObservation.command,
    );
  const localAnswerKeys = [...localAnswers.keys()].sort().join("\n");
  useLayoutEffect(() => {
    if (!id) return;
    store.setQuestionAnswers(
      id,
      new Set(localAnswerKeys ? localAnswerKeys.split("\n") : []),
    );
  }, [id, store, localAnswerKeys]);
  useLayoutEffect(
    () => () => {
      if (id) store.setQuestionAnswers(id, new Set());
    },
    [id, store],
  );
  const parkedComposerFocus = useRef<HTMLTextAreaElement>(null);
  const parkedComposer = useRef<HTMLButtonElement>(null);
  const returnToMessage = () => {
    if (selectedQuestion)
      updateQuestionPanel((memory) =>
        withField(memory, selectedQuestion, undefined),
      );
    questionsSlot?.revealConversation();
    requestAnimationFrame(() => {
      const previous = parkedComposerFocus.current;
      if (previous?.isConnected && !previous.closest("[hidden], [inert]"))
        previous.focus({ preventScroll: true });
      else
        section.current
          ?.querySelector<HTMLTextAreaElement>('[data-testid="message-input"]')
          ?.focus({ preventScroll: true });
    });
  };
  const moveQuestionDraft = (key: string) => {
    if (!draft(key)) return;
    // The question may disappear during its settle animation. Transfer the
    // currently owned draft, not the snapshot being drawn for that animation.
    let moved = false;
    updateQuestionPanel((memory) => {
      if (memory.pending.some((send) => send.draftKey === key)) return memory;
      const value = memory.drafts.find(([draftKey]) => draftKey === key)?.[1];
      if (!value) return memory;
      const own = splitAttachments(value);
      const message = splitAttachments(draftNow());
      const attachments = new Map(
        [...message.attachments, ...own.attachments].map((item) => [
          item.url,
          item,
        ]),
      );
      changeDraft(
        joinAttachments(
          [message.text, own.text].filter((text) => text.trim()).join("\n\n"),
          [...attachments.values()],
        ),
      );
      moved = true;
      return withClearedDraft(memory, key);
    });
    if (moved) {
      selectQuestion(undefined);
      returnToMessage();
    }
  };
  const panelQuestions: PanelQuestion[] = [];
  const liveQuestion =
    !statusStale && !connectionQuiet ? current?.pending_question : undefined;
  if (liveQuestion) {
    panelQuestions.push({
      id: `live:${liveQuestion.request_id}`,
      text: liveQuestion.prompt,
      source: "live",
      act: () => {
        questionsSlot?.close();
        requestAnimationFrame(() => {
          const target = section.current?.querySelector<HTMLElement>(
            "[data-live-question-target]",
          );
          target?.scrollIntoView({ block: "nearest" });
          target?.focus({ preventScroll: true });
        });
      },
    });
  }
  const activeQuestionEntries = new Set<string>();
  for (const q of openQuestions) {
    if (ownAnswersOnTheirWay.has(q.entry_key)) continue;
    activeQuestionEntries.add(q.entry_key);
    const ownQuestion = ownQuestions.includes(q);
    const pendingAnswer =
      q.withdrawn !== undefined
        ? undefined
        : (localAnswers.get(q.entry_key) ??
          q.pending_answer ??
          (q.answer_pending ? "" : undefined));
    const questionId = `agent:${q.entry_key}`;
    const draftKey = clarificationDraftKey(q.entry_key);
    const changeDraft = (key: string, text: string) => {
      updateQuestionPanel((memory) =>
        withDraft(memory, key, text, q.entry_key, q.text),
      );
    };
    const pendingClarify = questionPanelMemory.pending.find(
      (send) => send.kind === "clarify" && send.entryKey === q.entry_key,
    );
    const askObserved = !!(
      pendingClarify &&
      pendingClarify.text === draft(pendingClarify.draftKey).trim() &&
      questionPanelMemory.fields[questionId] ===
        (pendingClarify.draftKey === draftKey ? "ask" : "answer") &&
      openQuestions.some(
        (question) =>
          question.entry_key === q.entry_key &&
          question.thread?.some(
            (exchange) => exchange.id === pendingClarify.command,
          ),
      )
    );
    const field = questionPanelMemory.fields[questionId];
    const questionSend =
      sendObservation?.replyTo?.entry_key === q.entry_key
        ? sendObservation
        : undefined;
    const sendUnknown = questionSend?.state === "uncertain" && sendUncertain;
    const refusal =
      questionSend?.state === "rejected" && receipt
        ? receipt
        : held.noticeReplyTo?.entry_key === q.entry_key && draft(q.entry_key)
          ? held.notice
          : undefined;
    const writableQuestion = !!(
      id &&
      csrf &&
      controlled &&
      ownQuestion &&
      !q.withdrawn &&
      !offline &&
      !permission.open &&
      pendingAnswer === undefined &&
      !held.waiting.length &&
      !refusedHere &&
      !outbox.length
    );
    const canRespond = writableQuestion && !tellBlocked && !keeps;
    // A previous send or its status read can still be finishing after Pi
    // has shown the question. Accept the press through the same short wait
    // the composer uses; the daemon still decides whether it can be sent.
    const canKeepAnswer =
      writableQuestion &&
      !sendRefused &&
      current?.state !== "stopping" &&
      (keptItems.length > 0 || (!!tellBlocked && sendWhenReady)) &&
      keptItems.every((item) => item.questionAnswer);
    panelQuestions.push({
      id: questionId,
      text: q.text,
      options: q.options,
      source: "agent",
      linkText: true,
      pendingAnswer,
      page: {
        detailsAvailable: !!(
          q.details ||
          q.effects?.length ||
          q.recommended !== undefined ||
          q.ready?.length ||
          q.offers?.length ||
          q.thread?.length ||
          q.withdrawn
        ),
        details: q.details,
        effects: q.effects,
        recommended: q.recommended,
        ready: q.ready,
        offline,
        readOnly: !ownQuestion,
        draft: draft(q.entry_key),
        sendNotice: sendUnknown ? (
          <WarningBannerView
            data-testid="send-uncertain"
            data-reason={sendUnknown}
            data-state={recheckState}
            tone="neutral"
            title={txt.sendUncertain}
            actions={!connectionQuiet && csrf ? conversationRecheck : undefined}
          >
            {receipt}
          </WarningBannerView>
        ) : refusal ? (
          <p className="ah-question-thread-status" role="status">
            {refusal}
          </p>
        ) : undefined,
        moveDraft: (kind) =>
          moveQuestionDraft(kind === "answer" ? q.entry_key : draftKey),
        changeDraft: (text) => {
          typed(text);
          changeDraft(q.entry_key, text);
        },
        thread: q.thread,
        withdrawn: q.withdrawn,
        recommendationChanged: q.recommendation_changed,
        priorRecommendation: q.prior_recommendation,
        askDraft: draft(draftKey),
        askObserved,
        changeAskDraft: controlled && ownQuestion
          ? (text) => changeDraft(draftKey, text)
          : undefined,
        ask:
          canRespond && !pendingClarify
            ? (text, origin) => {
                const replyTo: ReplyTo = {
                  entry_key: q.entry_key,
                  clarify: true,
                };
                const command = nextMessageCommand(text, replyTo);
                updateQuestionPanel((memory) =>
                  withPending(memory, {
                    command,
                    entryKey: q.entry_key,
                    draftKey: origin === "answer" ? q.entry_key : draftKey,
                    text,
                    kind: "clarify",
                  }),
                );
                tell(text, replyTo, command, "follow_up");
              }
            : undefined,
        offers:
          id &&
          ownQuestion &&
          q.offers?.map((offer) => (
            <QuestionOffer
              key={`${id}:${offer}`}
              id={offer}
              conversation={id}
              conversations={questionConversations}
            />
          )),
        send:
          canRespond || canKeepAnswer
            ? (answer, origin) => {
                const replyTo = { entry_key: q.entry_key };
                const command = nextMessageCommand(answer, replyTo);
                const mode = origin === "own" ? "follow_up" : undefined;
                const bind =
                  origin === "own"
                    ? () => bindOwnAnswer(command, q.entry_key, answer)
                    : undefined;
                if (canKeepAnswer) {
                  setKept((items) => [
                    ...items,
                    {
                      id: command,
                      text: answer,
                      replyTo,
                      mode,
                      questionAnswer: origin === "own" ? "own" : "choice",
                    },
                  ]);
                  bind?.();
                } else
                  tell(
                    answer,
                    replyTo,
                    command,
                    mode,
                    undefined,
                    undefined,
                    bind,
                  );
              }
            : undefined,
        field,
        changeField: (next) =>
          updateQuestionPanel((memory) => withField(memory, questionId, next)),
        scrollTop: questionPanelMemory.scrolls[questionId],
        onScroll: (top) =>
          updateQuestionPanel(
            (memory) => withScroll(memory, questionId, top),
            false,
          ),
      },
      act:
        id &&
        controlled &&
        ownQuestion &&
        !q.withdrawn &&
        !offline &&
        !permission.open &&
        pendingAnswer === undefined
          ? () => {
              setReplyTarget({
                agent: id,
                key: q.entry_key,
                excerpt: q.text,
                question: true,
              });
              questionsSlot?.revealConversation();
              requestAnimationFrame(() => {
                section.current
                  ?.querySelector<HTMLTextAreaElement>(
                    '[data-testid="message-input"]',
                  )
                  ?.focus();
              });
            }
          : undefined,
    });
  }
  const spinoffsData = spinoffs?.data;
  if (spinoffsData && spinoffsData.parent_id === id) {
    for (const run of spinoffsData.runs) {
      const ask = run.open_ask;
      if (!ask) continue;
      const key = taskfleetReplyKey(run.run_id, ask.ask_id);
      const pending = localAnswers.has(key);
      panelQuestions.push({
        id: `worker:${run.run_id}:${ask.ask_id}`,
        text: ask.question,
        options: ask.options,
        source: "worker",
        pendingAnswer: pending ? "" : undefined,
        act:
          id && controlled && !offline && !permission.open && !pending
            ? () => {
                setReplyTarget({
                  agent: id,
                  key,
                  excerpt: ask.question,
                  question: true,
                });
                questionsSlot?.revealConversation();
                requestAnimationFrame(() => {
                  section.current
                    ?.querySelector<HTMLTextAreaElement>(
                      '[data-testid="message-input"]',
                    )
                    ?.focus();
                });
              }
            : undefined,
      });
    }
  }
  const missingQuestions: PanelQuestion[] = [];
  if (archive) {
    const seen = new Set(activeQuestionEntries);
    for (const [key] of draftsHere) {
      const entryKey = entryKeyOfDraftKey(key);
      if (seen.has(entryKey)) continue;
      seen.add(entryKey);
      const text = questionPanelMemory.notes[entryKey];
      if (!text) continue;
      missingQuestions.push({
        id: `agent:${entryKey}`,
        text,
        source: "agent",
        page: {
          unavailable: true,
          moveDraft: (kind) =>
            moveQuestionDraft(
              kind === "answer" ? entryKey : clarificationDraftKey(entryKey),
            ),
          draft: draft(entryKey),
          askDraft: draft(clarificationDraftKey(entryKey)),
          changeDraft: () => {},
        },
      });
    }
  }
  const displayedQuestions = [...panelQuestions, ...missingQuestions];
  const selectedPanelQuestion = panelQuestions.find(
    (q) => q.id === selectedQuestion,
  );
  const selectedPage = selectedPanelQuestion?.page;
  const selectedWithdrawn = selectedPage?.withdrawn !== undefined;
  const writingAnswer = !!(
    questionsSlot?.active &&
    selectedPage?.field &&
    !selectedPage.withdrawn &&
    !selectedPage.readOnly &&
    selectedPanelQuestion?.pendingAnswer === undefined
  );
  // An unrelated draft still needs its page, even if the last open question
  // was just answered. The safety copy of that answer does not.
  const keepQuestionsOpen =
    selectedWithdrawn || [...draftsHere.values()].some((text) => !!text.trim());
  const hasClosedDrafts =
    missingQuestions.length > 0 ||
    panelQuestions.some(
      (q) =>
        q.page?.withdrawn && (q.page.draft.trim() || q.page.askDraft?.trim()),
    );
  const questionHasSendNotice = !!(
    questionsSlot?.active &&
    selectedPage?.sendNotice &&
    sendUncertain
  );
  const openPanelQuestions = panelQuestions.filter(
    (q) => !q.page?.withdrawn && q.pendingAnswer === undefined,
  );
  const questionsSettled =
    !!id && opened && !!archive && !offline && !statusStale;
  const checkedSelectionKey = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (!questionsSettled) return;
    if (checkedSelectionKey.current === questionPanel.key) return;
    checkedSelectionKey.current = questionPanel.key;
    if (!selectedQuestion) return;
    const entryKey = selectedQuestion.startsWith("agent:")
      ? selectedQuestion.slice("agent:".length)
      : undefined;
    const question = entryKey
      ? openQuestions.find((item) => item.entry_key === entryKey)
      : undefined;
    const pendingAnswer =
      question && question.withdrawn === undefined
        ? (question.pending_answer ??
          (question.answer_pending ? "" : undefined))
        : undefined;
    const draftIn = (key: string) =>
      questionPanelMemory.drafts.find(([name]) => name === key)?.[1] ?? "";
    const hasPage =
      !!question &&
      !!(
        question.details ||
        question.effects?.length ||
        question.recommended !== undefined ||
        question.ready?.length ||
        question.offers?.length ||
        question.thread?.length ||
        question.withdrawn ||
        draftIn(question.entry_key) ||
        draftIn(clarificationDraftKey(question.entry_key))
      );
    if (
      !hasPage ||
      question.withdrawn !== undefined ||
      pendingAnswer !== undefined
    )
      selectQuestion(undefined);
  }, [
    questionsSettled,
    questionPanel.key,
    selectedQuestion,
    openQuestions,
    questionPanelMemory,
    selectQuestion,
  ]);
  // Answers sent from a question page this tab left, or clarification replies
  // that arrived while it was away, clear their drafts without clearing any
  // other unsent text.
  useEffect(() => {
    if (!questionPanelMemory.pending.length) return;
    updateQuestionPanel((base) => {
      let memory = base;
      const apply = (next: QuestionPanelMemory) => {
        memory = next;
      };
      const draftOf = (source: QuestionPanelMemory, key: string) =>
        source.drafts.find(([draftKey]) => draftKey === key)?.[1] ?? "";
      for (const pending of base.pending) {
        const observation =
          sendObservation?.command === pending.command
            ? sendObservation
            : undefined;
        if (pending.kind === "clarify") {
          const question = openQuestions.find(
            (item) => item.entry_key === pending.entryKey,
          );
          const observed = question?.thread?.some(
            (exchange) => exchange.id === pending.command,
          );
          if (observed) {
            if (draftOf(memory, pending.draftKey).trim() === pending.text) {
              apply(withClearedDraft(memory, pending.draftKey));
              const questionId = `agent:${pending.entryKey}`;
              const field =
                pending.draftKey === pending.entryKey ? "answer" : "ask";
              if (memory.fields[questionId] === field)
                apply(withField(memory, questionId, undefined));
            }
            apply(withoutPending(memory, pending.command));
          } else if (observation?.state === "rejected") {
            apply(withoutPending(memory, pending.command));
          }
          continue;
        }
        const heldHere = held.local.find(
          (message) => message.command_id === pending.command,
        );
        const acceptedByHost =
          current?.command_id === pending.command &&
          (current.send_receipt || current.ack) === "accepted";
        if (
          observation?.state === "accepted" ||
          acceptedByHost ||
          daemonCommands.has(pending.command) ||
          heldHere?.delivered
        ) {
          noteAnswerClaim(pending.entryKey, pending.command);
          apply(withOwnedQuestionAnswer(memory, pending.command));
          continue;
        }
        if (observation?.state === "rejected") {
          apply(withoutPending(memory, pending.command));
          continue;
        }
        // A send path can decline the handoff or return a held message. Use
        // its command record, not whether the question is open or withdrawn.
        if (
          questionsSettled &&
          !heldHere &&
          !observation &&
          !keptItems.some((item) => item.id === pending.command) &&
          sessionStorage.getItem(sendKey) !== pending.command
        )
          apply(withoutPending(memory, pending.command));
      }
      return memory;
    });
  }, [
    questionPanelMemory.pending,
    sendObservation,
    openQuestions,
    questionsSettled,
    current,
    sendKey,
    daemonCommands,
    held.local,
    keptItems,
    noteAnswerClaim,
    updateQuestionPanel,
  ]);
  const closeQuestions =
    questionsSlot?.active &&
    questionsSettled &&
    !openPanelQuestions.length &&
    !keepQuestionsOpen
      ? questionsSlot.closeEmpty
      : undefined;
  const closedForOwnAnswer = useRef<{
    scope: string;
    entryKey: string;
    selected?: string;
  }>(undefined);
  const lastOwnAnswer = [...ownAnswersOnTheirWay.values()].at(-1);
  useLayoutEffect(() => {
    if (!id || !closeQuestions) return;
    if (lastOwnAnswer) {
      closedForOwnAnswer.current = {
        scope: questionDraftScope,
        entryKey: lastOwnAnswer.entryKey,
        selected: selectedQuestion,
      };
      closeQuestions();
      return;
    }
    closeQuestions();
  }, [id, closeQuestions, selectedQuestion, lastOwnAnswer, questionDraftScope]);
  const questionsOpener = useRef<HTMLButtonElement>(null);
  const reopenQuestions = questionsSlot?.reopen;
  const recoveredOwnAnswer = closedForOwnAnswer.current;
  const recoveredOwnDraft =
    recoveredOwnAnswer && draft(recoveredOwnAnswer.entryKey);
  const stillSendingOwnAnswer =
    recoveredOwnAnswer && ownAnswersOnTheirWay.has(recoveredOwnAnswer.entryKey);
  useLayoutEffect(() => {
    if (!recoveredOwnAnswer) return;
    if (
      recoveredOwnAnswer.scope === questionDraftScope &&
      stillSendingOwnAnswer
    )
      return;
    closedForOwnAnswer.current = undefined;
    if (recoveredOwnAnswer.scope !== questionDraftScope || !recoveredOwnDraft)
      return;
    const opener = questionsOpener.current;
    if (opener && reopenQuestions?.(opener))
      selectQuestion(recoveredOwnAnswer.selected);
  }, [
    recoveredOwnAnswer,
    questionDraftScope,
    stillSendingOwnAnswer,
    recoveredOwnDraft,
    reopenQuestions,
    selectQuestion,
  ]);
  const questionsNotice = questionsSlot && (
    <OpenQuestionsNotice
      questions={panelQuestions}
      pressed={questionsSlot.active}
      onToggle={questionsSlot.toggle}
      openerRef={questionsOpener}
      keepClose={keepQuestionsOpen}
      hasClosedDrafts={hasClosedDrafts}
    />
  );
  // A successor whose stored history does not yet carry its opening shows
  // the opening it was started with: the person reads it at once, in the
  // place it will keep, instead of an empty or loading conversation.
  const openingStored =
    presentTranscript &&
    entries.some((entry) => entry.entry_type === "handoff_opening");
  const handoffPending = !!handoff.opening && !openingStored;
  // Native history can carry the opening before the catalogue has named this
  // conversation. Dropping the prepared prompt must not drop its title too.
  const preparedTitle = useRef<{ id: string; csrf: string; title: string }>(
    undefined,
  );
  if (id && csrf && handoff.opening)
    preparedTitle.current = { id, csrf, title: handoff.opening.title };
  const knownTitle =
    preparedTitle.current?.id === id && preparedTitle.current?.csrf === csrf
      ? preparedTitle.current?.title
      : undefined;
  const namedTitle =
    (archive?.title.source !== "new_conversation" ? title : undefined) ||
    localHandoff?.title ||
    knownTitle;
  const conversationTitle = namedTitle || title || txt.conversation;
  const { openingStored: forgetOpening } = handoff;
  useEffect(() => {
    if (openingStored) forgetOpening();
  }, [openingStored, forgetOpening]);
  // The view that opened with the pending opening reads it from its first
  // line, as at a start page, until the person writes. A later visit follows
  // the conversation's end as usual.
  const openedAtOpening = useRef<string>(undefined);
  if ((localHandoff || handoffPending) && id) openedAtOpening.current = id;
  // Its opening turn began before this view's first snapshot, so the live
  // tail is marked as missed until a later native read joins it. That is the
  // ordinary wait for stored history, not a gap to warn about.
  const handoffQuiet =
    handoffPending ||
    (!!id && openedAtOpening.current === id && !!current?.run_active);
  const handoffIntro =
    !!id &&
    openedAtOpening.current === id &&
    !entries.some((entry) => entry.kind === "user" && !entry.entry_type);
  const assets = useAssetsControl(
    id,
    handoff.ancestors,
    workspace.workspace_id,
  );
  const workerAsk: WorkerAsk = {
    target: "here",
    blocked: tellBlocked,
    phases: requestPhases({
      runs: spinoffs?.data?.runs ?? [],
      entries,
      queued: [
        ...(current?.queue?.steering ?? []),
        ...(current?.queue?.follow_up ?? []),
      ],
      sent: [
        ...held.waiting.map((w) => w.text),
        // A refused send is not on its way; the row waits again.
        ...(sendObservation && sendObservation.state !== "rejected"
          ? [sendObservation.text]
          : []),
      ],
      working: !!tellWorking,
    }),
    send: (runs) => {
      const text = requestText(runs);
      dismissRecap();
      rest.onSend();
      if (notStarted)
        sendHeld(text, canChooseFirstModel ? modelChoice : undefined, true);
      else if (tellWorking) void submitQueue("follow_up", text);
      else void submit(text);
    },
  };
  const turnRunning = current?.run_active ?? current?.state === "accepted";
  // A stop attempt ends with its turn; the next turn starts without one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on turn end or route change.
  useEffect(() => {
    if (!turnRunning) clearStopAttempt();
  }, [turnRunning, id]);
  const stopAttemptHere =
    stopAttempt?.id === current?.agent_id && turnRunning
      ? stopAttempt
      : undefined;
  // Pi may refuse an abort it received; the daemon reports that as the
  // command's acknowledgement.
  const stopPhase =
    stopAttemptHere?.phase === "pending" &&
    current?.command_id === stopAttemptHere.command &&
    current.ack === "rejected"
      ? "rejected"
      : stopAttemptHere?.phase;
  // Queue texts already restored into the field are not shown again from a
  // status read that predates their removal.
  const nativeQueue =
    current?.queue &&
    restoredQueue?.id === current.agent_id &&
    restoredQueue.revision === current.queue.revision
      ? { ...current.queue, steering: [], follow_up: [] }
      : current?.queue;
  const shownQueue = withSentQueue(nativeQueue, queued);
  // A waiting answer names its open question where the snapshot knows it,
  // unless two queued messages share the same text.
  const queueQuestions = new Map<string, string>();
  const repeatedQueueText = new Set<string>();
  for (const q of archive?.open_questions ?? []) {
    const answer = q.pending_answer;
    if (!answer) continue;
    if (queueQuestions.has(answer)) {
      queueQuestions.delete(answer);
      repeatedQueueText.add(answer);
    } else if (!repeatedQueueText.has(answer)) {
      queueQuestions.set(answer, q.text);
    }
  }
  // Only entries still in Pi's queue after native settlement are stranded.
  // The card lists those before this tab's unconfirmed or in-transit texts.
  const stuckSteeringCount =
    !statusStale &&
    current?.turn_settled &&
    current.run_active === false &&
    (current.state === "idle" || current.state === "rejected")
      ? (nativeQueue?.steering.length ?? 0)
      : 0;
  const hasQueuedClarification = !!archive?.open_questions?.some((q) =>
    q.thread?.some((exchange) => exchange.state === "queued"),
  );
  // This intent belongs to the mounted conversation, not to the send outbox.
  // Its IDs fence both the held batch and, if already handed over, its turn.
  // rest: the held part has been dealt with; only the turn is left to stop.
  const deferredStop = useRef<
    | {
        id: string;
        target: HeldStopTarget;
        waitForMessage?: true;
        rest?: { returned: boolean };
      }
    | undefined
  >(undefined);
  const [, resumeStop] = useState(0);
  useEffect(
    () => () => {
      if (!deferredStop.current) return;
      deferredStop.current = undefined;
      onDeferredStopAbandoned?.(identity);
    },
    [identity, onDeferredStopAbandoned],
  );
  const instance = statusInstance(current);
  const canDeferStop = !!(
    id &&
    csrf &&
    instance &&
    !statusLost &&
    !serverUnavailable
  );
  // Preserve a Stop this view already offered until status takes over from
  // the opening bubble. Admission can come back before any status of its
  // turn; a presentation-only bubble restored on a later visit is not a
  // reason to offer Stop, nor is one status has already taken over from.
  const previouslyWaiting = useRef(new Set<string>());
  const handingOver = held.waiting.filter(
    (m) =>
      m.presentationOnly &&
      previouslyWaiting.current.has(m.command_id) &&
      held.local.some(
        (entry) => entry.opening && entry.command_id === m.command_id,
      ) &&
      !current?.turn_settled &&
      (!current ||
        current.state === "starting" ||
        current.state === "pending" ||
        (current.state === "accepted" && !turnRunning) ||
        (current.state === "idle" &&
          current.command_id !== m.command_id &&
          (statusStale || !current.command_id))),
  );
  const awaitingTurn = [...pendingHeld, ...handingOver];
  useEffect(() => {
    previouslyWaiting.current = new Set(awaitingTurn.map((m) => m.command_id));
  });
  const stopWaiting = () => {
    if (deferredStop.current || held.busy) return;
    if (!statusStale) {
      void held.cancel();
      return;
    }
    if (!canDeferStop || !id) return;
    const messages = [...new Set(pendingHeld.map((m) => m.command_id))];
    if (messages.length)
      deferredStop.current = { id, target: { instance, messages } };
  };
  // In the handover window the Stop belongs to a message, not to whichever
  // turn the next status happens to show. The daemon checks the original IDs.
  const pendingStopTarget =
    canDeferStop && id
      ? waitingWindow.directCommand
        ? { instance, messages: [waitingWindow.directCommand] }
        : awaitingTurn.length
          ? { instance, messages: awaitingTurn.map((m) => m.command_id) }
          : undefined
      : undefined;
  const stopPending =
    pendingStopTarget && id
      ? () => {
          if (deferredStop.current) return;
          if (waitingWindow.directCommand) stopNow(pendingStopTarget);
          else {
            deferredStop.current = {
              id,
              target: pendingStopTarget,
              waitForMessage: true,
            };
            resumeStop((n) => n + 1);
          }
        }
      : undefined;
  useEffect(() => {
    const wanted = deferredStop.current;
    if (!wanted) return;
    const notDone = () => {
      deferredStop.current = undefined;
      held.setNotice(textNow(heldMessagesText).stopNotDone, true);
    };
    if (
      wanted.id !== id ||
      !canDeferStop ||
      wanted.target.instance !== instance ||
      !controlled ||
      archive?.archive === "archived"
    ) {
      notDone();
      return;
    }
    if (statusStale || busy || held.busy || current?.state === "pending")
      return;
    const running = current?.run_active ?? current?.state === "accepted";
    // Pi has the message but its run has not been seen to start: that run,
    // or the end of the turn, comes next and decides.
    if (current?.state === "accepted" && !running) return;
    const selected = (m: { command_id: string }) =>
      wanted.target.messages.includes(m.command_id);
    const stillHeld = current?.held?.some(selected);
    // The local bubble can appear before the daemon sees the POST, and the
    // admission reply can arrive before status shows its turn.
    if (wanted.waitForMessage && !stillHeld && awaitingTurn.some(selected))
      return;
    if (wanted.rest) {
      deferredStop.current = undefined;
      if (running) {
        if (!stopAttemptHere) stopNow(wanted.target);
      } else if (!wanted.rest.returned) notDone();
    } else if (
      !hasQueuedClarification &&
      (stillHeld ||
        (current?.state === "starting" && pendingHeld.some(selected)))
    ) {
      deferredStop.current = undefined;
      // Pi can take the messages, or the first of several separate prompts,
      // at any moment before the cancel arrives. Its answer says what came
      // back; the turn fence decides whether the rest is ours to interrupt.
      void held.cancel(wanted.target).then((back) => {
        if (!back || wanted.target.messages.every((m) => back.includes(m)))
          return;
        if (!alive.current) {
          onDeferredStopAbandoned?.(identity);
          return;
        }
        deferredStop.current = {
          ...wanted,
          rest: { returned: back.length > 0 },
        };
        resumeStop((n) => n + 1);
      });
    } else if (running) {
      deferredStop.current = undefined;
      stopNow(wanted.target);
    } else notDone();
  });
  const queueRestoreAvailability =
    !busy &&
    !ambiguous &&
    !statusStale &&
    !serverUnavailable &&
    current?.queue &&
    current.state !== "pending" &&
    current.state !== "uncertain" &&
    current.state !== "stopping"
      ? ({ state: "enabled" } as const)
      : ({ state: "unknown", reason: txt.waitConfirmed } as const);
  const bash = current?.bash ?? undefined;
  const [bashBusy, setBashBusy] = useState(false);
  const runCommand = async (command: string, exclude: boolean) => {
    if (!current || !csrf || bashBusy) return;
    const commandId = crypto.randomUUID();
    setBashBusy(true);
    try {
      await runBash(current.agent_id, command, exclude, commandId, csrf);
      // The field clears after a run, as in Pi's TUI; the command and its
      // output are now Pi's.
      if (alive.current) changeDraft("");
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      else if (alive.current)
        setReceipt(
          error instanceof NotAdmitted ? txt.bashRefused : txt.bashUncertain,
        );
    } finally {
      if (alive.current) {
        setBashBusy(false);
        void refresh();
      }
    }
  };
  const [bashStop, setBashStop] = useState<{
    id: string;
    state: "pending" | "uncertain";
  }>();
  const bashStopState =
    bashStop?.id === bash?.command_id &&
    (bash?.state === "running" || bash?.state === "held")
      ? statusStale || serverUnavailable
        ? "uncertain"
        : bashStop?.state
      : undefined;
  const stopCommand = async () => {
    if (!current || !csrf || bashBusy || bashStopState || !bash) return;
    setBashStop({ id: bash.command_id, state: "pending" });
    setBashBusy(true);
    try {
      await abortBash(current.agent_id, crypto.randomUUID(), csrf);
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      else if (alive.current) {
        setBashStop({ id: bash.command_id, state: "uncertain" });
        setReceipt(txt.bashStopUncertain);
      }
    } finally {
      if (alive.current) {
        setBashBusy(false);
        void refresh();
      }
    }
  };
  // A command whose Pi did not start, or whose outcome is unknown, is said
  // once; it is never run again.
  const toldBash = useRef("");
  useEffect(() => {
    if (!bash || toldBash.current === bash.command_id) return;
    if (bash.state === "not_started" || bash.state === "uncertain") {
      toldBash.current = bash.command_id;
      setReceipt(
        bash.state === "not_started"
          ? txt.bashNotStarted(bash.command)
          : txt.bashUnknown(bash.command),
      );
    }
  }, [bash, setReceipt]);
  const runWorkspace = current?.workspace_id ?? workspace.workspace_id;
  // The start page names the goals whose skill calls the conversation shows
  // as a goal: a chip in the draft, the guide beside a recorded call.
  const pageKey = `${identity}:${current?.agent_id ?? ""}:${runWorkspace}`;
  const [startPage, setStartPage] = useState<{
    key: string;
    page: StartPage | null;
  }>();
  const page = startPage?.key === pageKey ? startPage.page : undefined;
  const draftCallsSkill = useDraftValue(draftSource, (text) =>
    text.startsWith("/skill:"),
  );
  const pageWanted =
    entries.some((entry) => entry.skill) || draftCallsSkill || !!next;
  useEffect(() => {
    const agentId = current?.agent_id;
    if (!agentId || !controlled || !pageWanted || startPage?.key === pageKey)
      return;
    let live = true;
    // The empty view's read is the same cached promise.
    store.startPage(agentId, runWorkspace).then(
      (read) => {
        if (live) setStartPage({ key: pageKey, page: read });
      },
      () => {
        // No goal is shown without the page; nothing else depends on it.
      },
    );
    return () => {
      live = false;
    };
  }, [
    current?.agent_id,
    controlled,
    pageWanted,
    startPage?.key,
    pageKey,
    store,
    runWorkspace,
  ]);
  const goals = subscriptionLabel ? [] : composerGoals(page);
  const preparedPlaceholder =
    startedGoal &&
    !startedGoal.skill &&
    !entries.length &&
    !next &&
    !held.waiting.length
      ? goalRequest(startedGoal).placeholder
      : undefined;
  // What a conversation link left for this new conversation
  // (app/conversationLink.ts). A message held while links were not allowed
  // is released by App once they are and Settings has closed; it then goes
  // into an empty field, or waits in the card beside the person's own text.
  const arrival = useLinkArrival(guide);
  // biome-ignore lint/correctness/useExhaustiveDependencies: draftNow and changeDraft read the field as it is when the message arrives.
  useEffect(() => {
    if (!guide || !arrival) return;
    const link = arrival.link;
    if (link?.state === "released") {
      if (draftNow().trim())
        setLinkArrival(guide, {
          ...arrival,
          link: { state: "card", text: link.text },
        });
      else {
        prepareField(guide, {
          text: link.text,
          start: link.text.length,
          end: link.text.length,
        });
        changeDraft(link.text);
        setLinkArrival(guide, { ...arrival, link: { state: "mark" } });
      }
    } else if (link?.state === "mark" && !draftNow().trim())
      // Sent, or emptied by the person: the text is no longer the link's.
      setLinkArrival(guide, { ...arrival, link: undefined });
    else if (
      entries.length &&
      (link?.state === "dropped" || (!link && arrival.hidden))
    )
      setLinkArrival(guide, {
        link: link?.state === "dropped" ? undefined : link,
      });
  }, [guide, arrival, drafting, entries.length]);
  const linkNotices = arrival ? (
    <>
      {arrival.link?.state === "held" ? (
        <LinkHeldNotice
          workspace={workspace.display_name ?? workspace.name}
          onOpenSetting={() => onOpenLinkSetting?.()}
        />
      ) : null}
      {arrival.hidden && workspace.visibility === "hidden" ? (
        <LinkHiddenNotice
          workspace={workspace.display_name ?? workspace.name}
          onRestore={onRestoreWorkspace}
        />
      ) : null}
      {arrival.link?.state === "dropped" ? (
        <LinkDroppedNotice
          reason={arrival.link.reason}
          length={arrival.link.length}
          limit={linkMessageLimit}
        />
      ) : null}
      {arrival.link?.state === "card" && guide ? (
        <LinkCard
          text={arrival.link.text}
          onAppend={() => {
            if (arrival.link?.state !== "card") return;
            changeDraft(appendLinkMessage(draftNow(), arrival.link.text));
            setLinkArrival(guide, { ...arrival, link: undefined });
          }}
          onReplace={() => {
            if (arrival.link?.state !== "card") return;
            changeDraft(arrival.link.text);
            setLinkArrival(guide, { ...arrival, link: { state: "mark" } });
          }}
          onDismiss={() =>
            setLinkArrival(guide, { ...arrival, link: undefined })
          }
        />
      ) : null}
    </>
  ) : null;
  const linkMark =
    arrival?.link?.state === "mark" && guide ? (
      <LinkMark
        onRemove={() => {
          changeDraft("");
          setLinkArrival(guide, { ...arrival, link: undefined });
        }}
      />
    ) : undefined;
  const savedGoal = useMemo(
    () => conversationGoal(page, startedGoal, entries, ""),
    [page, startedGoal, entries],
  );
  const loadedGoal = useDraftValue(
    draftSource,
    (value) =>
      savedGoal ??
      (page && value.startsWith("/skill:")
        ? conversationGoal(page, undefined, [], value)
        : undefined),
  );
  // Older history holds the first message: read just its start, once.
  const [first, setFirst] = useState<{ key: string; skill?: string }>();
  const firstWanted =
    !!next && !loadedGoal && authoredGoals(page).some((g) => g.skill);
  useEffect(() => {
    const agentId = current?.agent_id;
    if (!agentId || !firstWanted || first?.key === pageKey) return;
    const controller = new AbortController();
    readFirstSkill(agentId, controller.signal).then(
      (skill) => setFirst({ key: pageKey, skill }),
      () => {
        // Without it the guide waits until older history is loaded.
      },
    );
    return () => controller.abort();
  }, [current?.agent_id, firstWanted, first?.key, pageKey]);
  const goal =
    loadedGoal ??
    conversationGoal(
      page,
      undefined,
      [],
      "",
      first?.key === pageKey ? first.skill : undefined,
    );
  const workspacePath = workspace.place
    ? undefined
    : workspace.path?.match(/\/src\/.+$/)?.[0];
  const composerShell =
    controlled && csrf
      ? {
          workspaceLabel: workspacePath
            ? `~${workspacePath}`
            : (workspace.display_name ?? workspace.name),
          running:
            bash && (bash.state === "held" || bash.state === "running")
              ? {
                  command: bash.command,
                  excludeFromContext: bash.exclude_from_context,
                  state: bash.state,
                  startedAt: bash.started_at
                    ? Date.parse(bash.started_at)
                    : undefined,
                }
              : undefined,
          onRun: (command: string, exclude: boolean) =>
            void runCommand(command, exclude),
          onStop: () => void stopCommand(),
          stopState: bashStopState,
          runAvailability:
            canSend && !bashBusy
              ? ({ state: "enabled" } as const)
              : ({
                  state: "unknown",
                  reason: txt.waitConfirmed,
                } as const),
        }
      : undefined;
  const commandAgent = current?.agent_id ?? id;
  const commandScope = `${identity}|${commandAgent ?? ""}|${runWorkspace}`;
  const [reloaded, setReloaded] = useState<{ scope: string; epoch: number }>();
  const reload = useReload({
    scope: commandScope,
    id,
    csrf,
    busy: controlled && turnUnderway(current?.state, current?.run_active),
    stopped: notStarted || !controlled,
    onLogin,
    onReload: () =>
      setReloaded((last) => ({
        scope: commandScope,
        epoch: (last?.epoch ?? 0) + 1,
      })),
  });
  const reloadEpoch = reloaded?.scope === commandScope ? reloaded.epoch : 0;
  const sourcesKey = `${commandScope}|${reloadEpoch}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: sourcesKey captures the identity, conversation and workspace.
  const composerReads = useMemo(
    () => ({
      commands: (signal: AbortSignal) =>
        readCommands(
          commandAgent
            ? { agentId: commandAgent }
            : { workspaceId: runWorkspace },
          signal,
        ),
      retainedCommands: commandAgent
        ? {
            load: () =>
              reloadEpoch
                ? undefined
                : store.retainedCommands(commandAgent, runWorkspace),
            save: (
              list: Awaited<ReturnType<typeof readCommands>>,
              freshUntil: number,
            ) =>
              store.retainCommands(
                commandAgent,
                runWorkspace,
                list,
                freshUntil,
              ),
          }
        : undefined,
      files: (query: string, signal: AbortSignal, rank?: "name") =>
        readFiles(runWorkspace, query, signal, rank),
      preview: (path: string, signal: AbortSignal) =>
        readPreview(runWorkspace, path, signal),
      tree: (folder: string | null, signal: AbortSignal) =>
        readFileTree(runWorkspace, folder, signal),
      workspaceName: workspace.display_name ?? workspace.name,
    }),
    [sourcesKey, store],
  );
  // A restored question can park the conversation field after the initial
  // focus has landed there. Keep that focus on the way back to the message,
  // not in the question editor, unless the person already moved elsewhere.
  useLayoutEffect(() => {
    if (!writingAnswer) return;
    const previous = parkedComposerFocus.current;
    const active = document.activeElement;
    if (
      previous?.isConnected &&
      (active === previous || active === document.body)
    )
      parkedComposer.current?.focus({ preventScroll: true });
  }, [writingAnswer]);
  // Focus the new draft in the same commit that removes the old field.
  // Waiting for a passive effect or frame loses the keys typed straight after
  // + or Alt+N. Existing conversations respect another control's focus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refs are only used for the first opening focus.
  useLayoutEffect(() => {
    const immediate = !id && focusNewDraft;
    if ((!id && !immediate) || (opened && !controlled) || focusedOnOpen.current)
      return;
    // The heading the app focuses on navigation is where the route lands,
    // not a target the person chose.
    const active = document.activeElement;
    const free =
      !active ||
      active === document.body ||
      (active.tagName === "H1" && !!section.current?.contains(active));
    if (controlled || free || immediate) focusedOnOpen.current = true;
    if (!free && !immediate) return;
    const parked = parkedComposer.current;
    if (parked) {
      parked.focus({ preventScroll: true });
      return;
    }
    const field = section.current?.querySelector<HTMLTextAreaElement>(
      ".ah-composer textarea",
    );
    if (!field) return;
    // A draft kept from an earlier visit goes on from its end instead of
    // having the next words land in front of it.
    field.focus({ preventScroll: true });
    const selection = localHandoff?.selection;
    if (selection?.text === field.value)
      field.setSelectionRange(selection.start, selection.end);
    else field.setSelectionRange(field.value.length, field.value.length);
  }, [id, opened && !controlled, controlled, focusNewDraft, localHandoff]);
  // The prepared placeholder wins over the ordinary draft's end-of-text caret.
  usePreparedField(guide, section);
  const presentation = agentPresentation({
    process: statusStale ? "stale" : "daemon_managed_live",
    command: current && !statusStale ? current.state : undefined,
    runActive: statusStale ? undefined : current?.run_active,
    waitingOn: archive?.waiting_on,
    pendingQuestion: !statusStale && !!current?.pending_question,
  });
  // Pending is a command acknowledgement, not a change in agent activity.
  // In particular a wake is still scheduled while the send is admitted.
  const headerPresentation = agentPresentation({
    process: headerStatusUnknown ? "stale" : "daemon_managed_live",
    command: headerStatusUnknown
      ? undefined
      : current?.state === "pending"
        ? "idle"
        : current?.state,
    runActive: headerStatusUnknown ? undefined : current?.run_active,
    waitingOn: archive?.waiting_on,
    pendingQuestion: !headerStatusUnknown && !!current?.pending_question,
  });
  // The header's mark: a stop in progress, then the live turn's phase where
  // it is known, then a failure the rail would show too, then the activity.
  // As railNow: a failed turn, a crash, or a turn cut off (a daemon restart,
  // say) that nobody has continued; a stop the person asked for is not one.
  const snapshotRest = archive?.rest;
  const failedTurn =
    headerPresentation.activity !== "working" &&
    !headerStatusUnknown &&
    (archive?.failure !== undefined ||
      (!!snapshotRest &&
        !snapshotRest.awake &&
        (snapshotRest.cause === "crash" ||
          (snapshotRest.cause !== "person" && !!archive?.interrupted_turn))));
  const nextWake = archive?.wakes?.find(
    (wake) => Date.parse(wake.at) > recapNow,
  );
  const headerWaitTarget = headerStatusUnknown
    ? undefined
    : waitTargetOf({
        waitingOn: archive?.waiting_on,
        spinoffWorking: archive?.spinoffs_working,
        wakeAt: nextWake ? Date.parse(nextWake.at) : undefined,
        now: recapNow,
      });
  const headerWake =
    nextWake &&
    !headerStatusUnknown &&
    !failedTurn &&
    !current?.pending_question &&
    !headerPresentation.operationLabel &&
    headerPresentation.activity !== "working" &&
    !headerPresentation.backgroundWait
      ? nextWake
      : undefined;
  const headerMark: MarkState =
    current?.state === "stopping"
      ? "stopping"
      : failedTurn
        ? "error"
        : !headerStatusUnknown && current?.pending_question
          ? "waiting"
          : headerPresentation.activity === "working"
            ? "working"
            : headerWaitTarget
              ? "background"
              : activityMark(headerPresentation.activity);
  useEditorActivity(
    presentation.activity === "working",
    presentation.activityShortLabel,
  );
  const language = useLanguage();
  // biome-ignore lint/correctness/useExhaustiveDependencies: provisionalItems reads live catalog labels.
  const liveItems = useMemo(
    () => (live ? provisionalItems(live) : []),
    [live, language],
  );
  const replaceNotes = useReplaceNotes(workspace.workspace_id, id);
  // The note's buttons go with it; focus moves on to the field, not the page.
  const closeReplaceNote = (noteId: number) => {
    replaceNotes.dismiss(noteId);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLTextAreaElement>(
          ".ah-conversation-frame .ah-composer textarea",
        )
        ?.focus(),
    );
  };
  // A tool already joined into native history still owns live activity until
  // its result arrives. Parallel calls are ordered by actual start, not by
  // where their argument blocks appeared in the assistant message.
  const activeTool = liveItems.reduce<(typeof liveItems)[number] | undefined>(
    (latest, item) =>
      item.kind === "tool" &&
      item.state === "running" &&
      (!latest ||
        (item.startedSequence ?? -1) >= (latest.startedSequence ?? -1))
        ? item
        : latest,
    undefined,
  );
  useOwnMachineHosts(
    liveItems.flatMap((item) =>
      item.kind === "tool" && item.name === "bash"
        ? [
            {
              command: bashCommand(item.arguments ?? ""),
              done: item.state === "succeeded" || item.state === "failed",
            },
          ]
        : [],
    ),
  );
  // The person's `!` command streams into its own block, not Pi's turn, until
  // Pi's history entry for it arrives (and retires its streamed output).
  const bashOutput = liveItems
    .filter((item) => item.kind === "bash")
    .map((item) => item.text)
    .join("");
  const showRun =
    !!bash &&
    (bash.state === "held" ||
      bash.state === "running" ||
      (bashOutput !== "" &&
        (bash.state === "finished" || bash.state === "cancelled")));
  // A message whose tool call was saved was saved whole. Don't show its
  // streamed text and reasoning again while the native turn is still live.
  const provisional = useMemo(() => {
    if (!liveItems.length) return liveItems;
    const savedCalls = new Set<string>();
    const savedWarnings = new Set<string>();
    for (const entry of entries) {
      if (entry.provider_limit?.warning) savedWarnings.add(entry.entry_key);
      for (const block of entry.blocks ?? [])
        if (block.type === "toolCall" && block.tool_call_id)
          savedCalls.add(block.tool_call_id);
    }
    const lastSaved = liveItems.findLastIndex(
      (item) =>
        item.kind === "tool" && !!item.callId && savedCalls.has(item.callId),
    );
    return liveItems.filter(
      (item, index) =>
        !(item.kind === "model-retry" && (!liveWorking || statusStale)) &&
        !(item.entryKey && savedWarnings.has(item.entryKey)) &&
        !(showRun && item.kind === "bash") &&
        !(item.kind === "tool" && item.callId && savedCalls.has(item.callId)) &&
        !(
          index < lastSaved &&
          (item.kind === "assistant" || item.kind === "thinking")
        ),
    );
  }, [entries, liveItems, showRun, liveWorking, statusStale]);
  const [clockNow, setClockNow] = useState(() => Date.now());
  useEffect(() => {
    if (
      !(
        current?.run_active ??
        (current?.state === "accepted" || current?.state === "working")
      )
    )
      return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [current?.state, current?.run_active]);
  const started = live?.fragments.find(
    (event) =>
      event.kind === "pi.lifecycle" && event.payload.signal === "turn_start",
  );
  const fallbackClock = useRef({ key: "", at: Date.now() });
  const turnClockKey = `${id ?? ""}:${current?.command_id || started?.event_id || liveItems[0]?.id || ""}`;
  if (fallbackClock.current.key !== turnClockKey)
    fallbackClock.current = { key: turnClockKey, at: Date.now() };
  const nativeStart = started ? Date.parse(started.emitted_at) : NaN;
  const elapsed =
    provisional.length || liveWorking
      ? Math.max(
          0,
          Math.floor(
            (clockNow -
              (Number.isFinite(nativeStart)
                ? nativeStart
                : fallbackClock.current.at)) /
              1000,
          ),
        )
      : undefined;
  const duration =
    elapsed !== undefined && Number.isFinite(elapsed)
      ? `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`
      : undefined;
  const lastWork = liveItems.findLast(
    (item) =>
      item.kind === "thinking" ||
      item.kind === "assistant" ||
      item.kind === "tool",
  );
  const toolName = activeTool?.name ?? txt.tool;
  const outputLine = activeTool?.output && latestOutput(activeTool.output);
  const silenceSince =
    activeTool?.lastOutputAt ?? activeTool?.timing?.startedAt;
  // biome-ignore lint/correctness/useExhaustiveDependencies: language invalidates the live catalog labels.
  const phase = useMemo<Parameters<typeof useLiveWork>[1]>(
    () =>
      activeTool
        ? {
            key: `tool:${activeTool.callId ?? activeTool.id}`,
            activity: txt.runs(toolName),
            preview: outputLine
              ? { kind: "output", line: outputLine, silenceSince }
              : {
                  kind: "command",
                  name: toolName,
                  command:
                    toolName === "bash" && activeTool.arguments
                      ? bashCommand(activeTool.arguments)
                          .split(/\r?\n/, 1)[0]
                          .trim()
                      : undefined,
                  silenceSince,
                },
          }
        : lastWork?.kind === "thinking"
          ? {
              key: lastWork.id,
              activity: txt.thinking,
              preview: {
                kind: "thinking",
                sentence: latestThought(lastWork.text),
              },
            }
          : lastWork?.kind === "assistant"
            ? {
                key: lastWork.id,
                activity: txt.replying,
                replying: true,
              }
            : lastWork?.kind === "tool" &&
                (!lastWork.state || lastWork.state === "called")
              ? { key: lastWork.id, activity: txt.thinking }
              : {
                  key: "waiting-for-model",
                  activity: txt.thinking,
                  preview: { kind: "thinking" },
                },
    [activeTool, toolName, outputLine, silenceSince, lastWork, language],
  );
  // A steering command can change command_id without ending the active run.
  const work = useLiveWork(liveWorking ? (id ?? "") : undefined, phase);
  // biome-ignore lint/correctness/useExhaustiveDependencies: language invalidates the live catalog labels.
  const liveNode = useCallback(
    (item: (typeof provisional)[number]) => (
      <div key={item.id} className="ah-live-work">
        {item.kind === "thinking" ? (
          <ThinkingRow text={item.text} live />
        ) : item.kind === "tool" ? (
          <ProcessAwareToolUse
            argumentsText={item.arguments}
            result={item.output}
            failureCause={item.failureCause}
            serviceOutcomes={item.serviceOutcomes}
            timing={item.timing}
            name={item.name ?? txt.tool}
            stat={fileStat(
              item.name ?? "",
              item.arguments ?? "",
              item.output,
              item.state === "failed",
            )}
            expansion={
              id && item.callId
                ? store.toolExpansion(id, item.callId)
                : undefined
            }
            targetText={
              item.name === "bash"
                ? bashCommand(item.arguments ?? "").split("\n")[0]
                : undefined
            }
            remoteHost={
              item.name === "bash"
                ? sshTarget(bashCommand(item.arguments ?? ""))
                : undefined
            }
            state={
              item.state === "failed" && toolStopped(item.failureCause)
                ? "cancelled"
                : ((item.state as
                    | "running"
                    | "succeeded"
                    | "failed"
                    | "cancelled") ?? "forming")
            }
          >
            {item.name === "process" ? (
              <ProcessStartCard
                argumentsText={item.arguments ?? ""}
                result={item.output}
              />
            ) : item.name === "bash" ? (
              <BashToolCard
                command={bashCommand(item.arguments ?? "")}
                output={item.output}
                failureCause={item.failureCause}
                running={item.state === "running"}
              />
            ) : ["read", "write", "edit"].includes(item.name ?? "") ? (
              <FileToolCard
                name={item.name ?? ""}
                argumentsText={item.arguments ?? ""}
                output={item.output}
                failed={item.state === "failed"}
              />
            ) : item.arguments ? (
              <pre>{item.arguments}</pre>
            ) : null}
            {!["bash", "process", "read", "write", "edit"].includes(
              item.name ?? "",
            ) && item.output ? (
              <pre>{item.output}</pre>
            ) : null}
          </ProcessAwareToolUse>
        ) : item.kind === "bash" ? (
          <details>
            <summary>{txt.bashRunning}</summary>
            <pre>{item.text}</pre>
          </details>
        ) : item.kind === "model-retry" ? (
          <ServiceFailureRow
            status="handling"
            message={txt.modelRetry}
            announce="status"
          />
        ) : item.kind === "provider-limit" ? (
          item.providerLimit ? (
            <ProviderLimitNotice limit={item.providerLimit} />
          ) : (
            <InlineNotice title={item.text} tone="warning" />
          )
        ) : storagePressure.full ? null : (
          <InlineNotice
            title={
              item.kind === "bash"
                ? txt.bashOutput
                : item.kind === "extension"
                  ? txt.extensionNotice
                  : txt.agentStatus
            }
            description={item.text}
          />
        )}
      </div>
    ),
    [id, store, language, storagePressure.full],
  );
  const liveTurn = useMemo<LiveTurnInput | undefined>(
    () =>
      liveWorking || provisional.length
        ? {
            // Pi's first events can arrive before the send's response reports
            // the run. This view's own send keeps its turn working meanwhile,
            // rather than drawing it finished between the reserved slot and
            // the run (a row of another height, under the sent message).
            working: liveWorking || waitingWindow.direct,
            activity: work.activity,
            workPreview: work.preview,
            duration,
            steps: provisional.map(
              (item): TurnStep =>
                item.kind === "assistant"
                  ? {
                      kind: "text",
                      key: item.id,
                      text: item.text,
                      node: (
                        <TurnText
                          block={{ type: "text", text: item.text }}
                          index={0}
                          entryKey={item.id}
                        />
                      ),
                    }
                  : item.kind === "thinking"
                    ? { kind: "thinking", key: item.id, node: liveNode(item) }
                    : item.kind === "tool"
                      ? {
                          kind: "tool",
                          key: item.id,
                          failed:
                            item.state === "failed" &&
                            !toolStopped(item.failureCause),
                          node: liveNode(item),
                        }
                      : {
                          kind:
                            item.kind === "provider-limit" ||
                            item.kind === "model-retry"
                              ? "notice"
                              : "other",
                          key: item.id,
                          node: liveNode(item),
                        },
            ),
          }
        : undefined,
    [
      liveWorking,
      provisional,
      waitingWindow.direct,
      work.activity,
      work.preview,
      duration,
      liveNode,
    ],
  );
  // Palaa tähän (experimental): the own messages' menu, the sheet above the
  // composer and the rows a return leaves.
  const compaction = useCompaction({
    id,
    csrf,
    enabled: controlled,
    busy: controlled && turnUnderway(current?.state, current?.run_active),
    stopped: notStarted,
    workspaceId: runWorkspace,
    onLogin,
    onSettled: () => setContextRead((n) => n + 1),
  });
  const sideCommandAction = {
    name: sideTxt.command,
    aliases: [sideTxt.commandAlt],
    description: sideTxt.commandDescription,
    acceptsArguments: true,
    availability: !sideAskAvailable
      ? {
          state: "disabled" as const,
          reason:
            sideDraftBlocked ??
            (sideTurnRunning ? txt.waitIdleUncertain : sideTxt.unavailable),
        }
      : side?.status === "waiting"
        ? { state: "disabled" as const, reason: sideTxt.busy }
        : undefined,
    run: (args: string) => {
      const question = args.trim();
      if (question) {
        if (side?.status !== "waiting") askSideQuestion(question);
      } else startSideAsking();
    },
  };
  const composerSources = {
    ...composerReads,
    browserActions:
      id && (!opened || controlled)
        ? [
            ...conversationBuiltins(compaction, () =>
              navigate(`/workspaces/${workspace.workspace_id}`),
            ),
            reload.action,
            ...(sideAnswerOn ? [sideCommandAction] : []),
          ]
        : [],
  };
  // The conversation says when the agent compacts and why it did not.
  const compactionState = compactionNotice(compaction, live?.fragments);
  const replyControls = useMemo<ReplyControl>(
    () => ({
      active: replyNow?.offer ? undefined : replyNow?.key,
      onReply: controlled
        ? (key) => {
            const entry = entries.find((e) => e.entry_key === key);
            const excerpt = entry && replyExcerpt(replyText(entry));
            if (!id || !entry || !excerpt) return;
            const at = entry.timestamp ? Date.parse(entry.timestamp) : NaN;
            setReplyTarget({
              agent: id,
              key,
              excerpt,
              time: Number.isNaN(at)
                ? undefined
                : formatDate(new Date(at), {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
            });
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLTextAreaElement>(
                  '[data-testid="message-input"]',
                )
                ?.focus(),
            );
          }
        : undefined,
      onJump: (key) => {
        if (id) jumpToReply(id, key);
      },
    }),
    [replyNow?.key, replyNow?.offer, controlled, entries, id],
  );
  // Offer cards and the panel's file rows (reply-view-file): an offer is
  // answered through its notice's native entry on the loaded branch, the
  // newest one if it was offered again.
  const offerReplyControl = useMemo<OfferReplyControl | undefined>(() => {
    if (!controlled || !id) return undefined;
    const noticeOf = (offerId: string) =>
      entries.findLast(
        (e) =>
          e.notice?.view?.view_id === offerId ||
          e.notice?.file_offer?.offer_id === offerId,
      );
    return {
      agent: id,
      can: (offerId) => !!noticeOf(offerId),
      active: replyNow?.offer
        ? { offerId: replyNow.offer.id, path: replyNow.offer.path }
        : undefined,
      reply: ({ offerId, path }) => {
        const entry = noticeOf(offerId);
        const notice = entry?.notice;
        if (!entry || !notice) return;
        const single = notice.file_offer?.files === 1;
        const offer: ReplyOffer & { id: string } = notice.view
          ? { id: offerId, kind: "view", title: notice.view.title }
          : {
              id: offerId,
              kind: single ? "file" : "files",
              title: notice.file_offer?.title ?? "",
              ...(path && !single ? { path } : {}),
            };
        const at = entry.timestamp ? Date.parse(entry.timestamp) : NaN;
        setReplyTarget({
          agent: id,
          key: entry.entry_key,
          excerpt: "",
          offer,
          time: Number.isNaN(at)
            ? undefined
            : formatDate(new Date(at), { hour: "2-digit", minute: "2-digit" }),
        });
        // After a phone's panel has closed and handed focus back.
        window.setTimeout(
          () =>
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLTextAreaElement>(
                  '[data-testid="message-input"]',
                )
                ?.focus(),
            ),
          0,
        );
      },
    };
  }, [controlled, id, entries, replyNow?.offer]);
  useProvideOfferReply(offerReplyControl);
  const agentMessageControls = useAgentMessageControls(store, id);
  // Other people in this conversation (ADR 0038): the owner's record and
  // the daemon's facts, read again whenever history moves.
  const sharedOwner = useSharedOwner(
    id,
    csrf,
    !!id,
    `${entries.at(-1)?.entry_key ?? ""}:${current?.run_active ?? ""}:${current?.pending_question?.request_id ?? ""}`,
    current?.run_active,
  );
  const refreshSharedOwner = sharedOwner.refresh;
  useEffect(() => {
    if (!id) return;
    return onStatusEvent((agentId, kind) => {
      if (agentId === id && kind === "snapshot.invalidated")
        void refreshSharedOwner();
    });
  }, [id, onStatusEvent, refreshSharedOwner]);
  const sharedHeld = sharedOwner.facts?.held?.filter(
    (h) =>
      !entries.some((e) => e.participant_message?.message_id === h.message_id),
  );
  const takeBackOffers = useTakeBackOffers(sharedOwner, id, entries);
  const refreshRewind = useCallback(() => {
    if (id) void store.reconnect(id);
  }, [id, store]);
  const [openScheduleNote, setOpenScheduleNote] = useState<string>();
  const setScheduleNoteOpen = useCallback(
    (open: boolean) => {
      setOpenScheduleNote(open ? id : undefined);
    },
    [id],
  );
  const scheduleNoteOpen = !!id && openScheduleNote === id;
  const sharedBySnapshot = !!archive?.people?.some(
    (person) => person.state === "joined",
  );
  const renderReplaced = useCallback(
    (entries: HistoryEntry[]) =>
      renderReplacedBranch(entries, sharedBySnapshot, workspace.workspace_id),
    [sharedBySnapshot, workspace.workspace_id],
  );
  const rewind = useRewind({
    id,
    csrf,
    enabled: opened && controlled && !!csrf,
    busy: controlled && turnUnderway(current?.state, current?.run_active),
    stopped: notStarted,
    workspaceId: runWorkspace,
    onLogin,
    onDraft: (text) =>
      mergeReturnedDraft(draftSource.key, (value) =>
        restoreToDraft([text], value),
      ),
    onChanged: refreshRewind,
    renderEntries: renderReplaced,
  });
  // A history window that can be compared with: a new conversation's, or
  // the latest page of one read without error.
  const historyReadable =
    !id || (opened && !historyError && (entries.length > 0 || !next));
  // A conversation created in this view has no earlier turn, so before its
  // first read any turn it has not shown is this one too.
  const turnsKnown =
    historyReadable || (createdInView.current && !opened && !historyError);
  // The running turn as the last commit drew it: a turn of saved history
  // carrying the live tail, or a live row beside a readable history window,
  // when any turn that window did not show is this one. (Before the first
  // read, an unseen turn may be an earlier one, as under a native wake.)
  const runningTurn = useRef<
    { id?: string; liveRow: boolean; known: Set<string> } | undefined
  >(undefined);
  const restartCut =
    archive?.rest?.cause === "restart" && !!archive.interrupted_turn;
  const liveTools = useHistoryLiveTools(
    entries,
    live?.finishedTools,
    liveItems,
  );
  const showId = presentTranscript && opened ? id : undefined;
  const guideWords = useText(agentShowText);
  const guideScope =
    showId && csrf
      ? JSON.stringify([identity, showId, location.key])
      : undefined;
  const shareGuide = useShareGuide(guideScope, controlled);
  const attachmentGuide = useAttachmentGuide(
    guideScope,
    !controlled
      ? guideWords.attachUnavailable
      : !canSend && !sendWhenReady
        ? sendBlocked
        : undefined,
    sendObservation,
    receipt,
    entries,
  );
  const guideActions = useRef({ shareGuide, attachmentGuide });
  useLayoutEffect(() => {
    guideActions.current = { shareGuide, attachmentGuide };
  });
  const startGuide = useCallback((offer: ShowOffer, automatic: boolean) => {
    const { shareGuide, attachmentGuide } = guideActions.current;
    if (offer.target === "share-output") {
      if (automatic && attachmentGuide.guide) return false;
      if (!shareGuide.start(offer, automatic)) return false;
      attachmentGuide.stop();
      return true;
    }
    if (automatic && shareGuide.offer) return false;
    if (!attachmentGuide.start(offer, automatic)) return false;
    shareGuide.stop();
    return true;
  }, []);
  const guideSend = useRef<{ offer: string; command?: string } | undefined>(
    undefined,
  );
  const shareOffer = shareGuide.offer;
  const stopSharingGuide = shareGuide.stop;
  useLayoutEffect(() => {
    if (!shareOffer) {
      guideSend.current = undefined;
      return;
    }
    const before = guideSend.current;
    if (before?.offer !== shareOffer.id) {
      guideSend.current = {
        offer: shareOffer.id,
        command: sendObservation?.command,
      };
      return;
    }
    if (!sendObservation || before.command === sendObservation.command) return;
    const reply = sendObservation.replyTo;
    if (
      !reply?.clarify &&
      !(reply && repliesToGuide(entries, shareOffer.prompt, reply.entry_key))
    )
      stopSharingGuide();
  }, [shareOffer, sendObservation, entries, stopSharingGuide]);
  const showOffers = useShowOffers(
    showId,
    identity,
    csrf,
    entries.flatMap((entry) =>
      entry.kind === "user" &&
      !entry.entry_type &&
      /^[A-Za-z0-9_-]{1,128}$/.test(entry.entry_key)
        ? [entry.entry_key]
        : [],
    ),
    historyRevision ?? newestKey,
    startGuide,
    attachmentGuide.task,
    location.key,
    shareGuide.task,
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: prepareSavedTimeline uses live catalog labels directly.
  const saved = useMemo(
    () =>
      prepareSavedTimeline(
        presentTranscript ? entries : [],
        onLogin,
        id,
        historyRevision,
        liveTools,
        id ? (callId) => store.toolExpansion(id, callId) : undefined,
        rewind.target,
        restartCut,
        handoff.previous
          ? { workspace: workspace.workspace_id, previous: handoff.previous }
          : undefined,
        sharedBySnapshot,
        workspace.workspace_id,
        showOffers,
        {
          open: scheduleNoteOpen,
          setOpen: setScheduleNoteOpen,
          control:
            controlled && csrf && !sharedOwner.members?.members.length
              ? {
                  csrf,
                  workspace: runWorkspace,
                  stopped: notStarted,
                  busy: turnUnderway(current?.state, current?.run_active),
                  refresh: refreshRewind,
                }
              : undefined,
        },
      ),
    [
      entries,
      showOffers,
      controlled,
      csrf,
      current?.state,
      current?.run_active,
      sharedOwner.members?.members.length,
      runWorkspace,
      notStarted,
      refreshRewind,
      scheduleNoteOpen,
      setScheduleNoteOpen,
      handoff.previous,
      workspace.workspace_id,
      historyRevision,
      id,
      language,
      liveTools,
      onLogin,
      presentTranscript,
      restartCut,
      rewind.target,
      sharedBySnapshot,
      store,
    ],
  );
  const { items: savedTimeline, lastDay } = useMemo(
    () =>
      saved.withLiveTail(
        liveTurn,
        liveWorking
          ? (turn) => {
              const drawn = runningTurn.current;
              return (
                !!drawn &&
                (drawn.id === turn || (drawn.liveRow && !drawn.known.has(turn)))
              );
            }
          : undefined,
      ),
    [saved, liveTurn, liveWorking],
  );
  const liveMerged = savedTimeline.some((item) => item.live);
  const liveRow =
    presentTranscript &&
    !!liveTurn &&
    !liveMerged &&
    (provisional.length > 0 || waitingWindow.direct);
  // Committed, not written during a speculative render.
  useLayoutEffect(() => {
    runningTurn.current =
      presentTranscript && liveWorking
        ? {
            id: savedTimeline.find((item) => item.live)?.id,
            liveRow: liveRow && turnsKnown,
            known: new Set(savedTimeline.map((item) => item.id)),
          }
        : undefined;
  }, [liveRow, liveWorking, presentTranscript, savedTimeline, turnsKnown]);
  // The first provisional block may be retired when native history catches
  // up; it is not the identity of the turn.
  const settled = useTurnIdentity(
    `${identity}:${id ?? ""}`,
    savedTimeline,
    liveRow
      ? `live-turn-${current?.command_id || started?.event_id || provisional[0]?.id || "starting"}`
      : undefined,
  );
  const messageAliases = useMessageIdentity(
    viewKey ?? `${identity}:${id ?? ""}`,
    entries,
    [
      ...held.waiting.map((w) => ({
        key: `held:${w.command_id}`,
        text: w.text,
        before: held.local.find((l) => l.command_id === w.command_id)
          ?.preexisting,
      })),
      ...(ownMessage
        ? [
            {
              key: `sent:${ownMessage.command}`,
              text: ownMessage.text,
              direct: true,
            },
          ]
        : []),
    ],
    historyReadable,
  );
  const matchedMessages = new Set(messageAliases.values());
  const waitingReplaced = (commandId: string) => {
    if (matchedMessages.has(`held:${commandId}`)) return true;
    const nativeKey = held.joinedInHistory.get(commandId);
    const alias =
      nativeKey === undefined ? undefined : messageAliases.get(nativeKey);
    // Exact joined text is not enough on its own: a loaded older page can
    // contain the same words. The native row must already have taken over
    // the presentation identity of a message in that same group.
    return (
      !!alias?.startsWith("held:") &&
      held.joinedInHistory.get(alias.slice(5)) === nativeKey
    );
  };
  // conversation-times: the person's unsaved messages stand under today's
  // separator from the start when the saved history does not end today, so
  // a message does not move down when its saved time arrives. An opening
  // message already knows it has no earlier day, even before the first read.
  const openingMessage =
    creating || held.firstPending || held.local.some((entry) => entry.opening);
  const unsavedDay =
    openingMessage || (presentTranscript && turnsKnown)
      ? unsavedDayItem(lastDay)
      : undefined;
  const withUnsavedDay = <T extends { id: string; kind: string }>(
    tail: T[],
  ) => {
    const first = tail.findIndex(
      (item) => item.kind === "user" && /^(sent|held|kept):/.test(item.id),
    );
    return first < 0 || !unsavedDay
      ? tail
      : [...tail.slice(0, first), unsavedDay, ...tail.slice(first)];
  };
  const timeline = [
    ...(handoffPending && handoff.opening
      ? [
          // The saved opening is drawn under today's separator; reserve it.
          {
            ...(unsavedDayItem(undefined) as {
              id: string;
              kind: string;
              content: ReactNode;
            }),
            awayEntry: undefined as string | undefined,
          },
          {
            id: "handoff-opening-pending",
            kind: "user",
            awayEntry: undefined as string | undefined,
            content: (
              <HandoffOpening
                text={handoff.opening.prompt}
                from={
                  handoff.previous
                    ? {
                        workspace: workspace.workspace_id,
                        previous: handoff.previous,
                      }
                    : undefined
                }
              />
            ),
          },
        ]
      : []),
    ...settled.timeline.map((item) => ({
      ...item,
      id: messageAliases.get(item.id) ?? item.id,
    })),
  ];
  const recapCard =
    opened &&
    (recapFailed
      ? !recapFailedDismissed
      : !recapDismissed &&
        (shownRecap ||
          outdatedRequest ||
          recapBusy ||
          recapError ||
          recapUncertain))
      ? {
          // A live reply may not yet have a native message key; don't
          // put an outdated request or failure between it and its prompt.
          after: recapRunning
            ? undefined
            : (shownRecap?.through ?? recapCurrent?.latest),
          content: (
            <RecapCard
              recap={shownRecap}
              latestAt={recapCurrent?.latestAt}
              now={recapNow}
              pending={!!recapBusy}
              onDismiss={
                recapFailed
                  ? () =>
                      setDismissedRecap(
                        `${dismissalKey}:failed:${recapFailed.through}`,
                      )
                  : recapFingerprint
                    ? dismissRecap
                    : undefined
              }
              error={!!recapError || (!recapBusy && !!recapFailed)}
              failure={recapBusy ? undefined : recapReason}
              uncertain={!!recapUncertain}
              unverifiable={!!recapCurrent?.unavailable}
              unavailable={recapUnavailable}
              unavailableReason={recapUnavailableReason}
              onRequest={requestRecapNow}
              settingsHref={settingsHref("tilannekatsaus")}
              onOpenSettings={() => navigate(settingsHref("tilannekatsaus"))}
            />
          ),
        }
      : undefined;
  const sinceAway = useNewSinceAway({
    scope:
      presentTranscript && id && opened && !historyError
        ? JSON.stringify([identity, id])
        : undefined,
    id: presentTranscript && id && opened && !historyError ? id : undefined,
    store,
    entries,
    timeline,
    feed,
    following: wasAtBottom,
    skip: !!searchJump,
    fromCreation: createdInView.current,
    hold: () => {
      wasAtBottom.current = false;
      captureAnchor();
      setAwayFromLatest(true);
    },
  });
  const readMetadata = useConversationMetadata(store);
  const sharedRead = id ? readMetadata.readPositions.get(id) : undefined;
  const successor = handoff.successor
    ? {
        href: `/workspaces/${workspace.workspace_id}?conversation=${handoff.successor.agent_id}`,
        title: handoff.successor.title,
      }
    : undefined;
  const readCorner = useMemo(() => {
    if (!sharedRead || !id) return;
    const read = readRowMatcher(entries, sharedRead);
    return {
      isRead: (entryKey: string) => read({ key: entryKey, through: entryKey }),
      putBack: (entryKey: string) => store.putBackRead(id, entries, entryKey),
    };
  }, [sharedRead, entries, store, id]);
  const returning = useReturnToPlace({
    id,
    store,
    entries,
    next,
    feed,
    skip: !!searchJump,
    ready:
      presentTranscript &&
      opened &&
      (!historyError || entries.length > 0) &&
      sinceAway.ready,
    adopt: adoptPlace,
    onCancel: (viewport) => {
      giveOpeningToReader(viewport, positioningHistory, wasAtBottom);
      captureAnchor();
    },
  });
  useEffect(() => {
    if (id && coldHistory.current && positioningHistory.current)
      preloadMarkdown();
  }, [id, positioningHistory]);
  useOpeningPosition({
    feed,
    opening: positioningHistory,
    following: wasAtBottom,
    historyReady: presentTranscript && (opened || !!historyError),
    settleTail:
      coldHistory.current &&
      !liveWorking &&
      !openingMessage &&
      !handoffPending &&
      !searchJump,
    returning,
    findingHit:
      !!searchJump &&
      !!(entries.length || next) &&
      jumpState !== "shown" &&
      jumpState !== "missing",
    sinceAway,
  });
  const followEnd = (viewport: HTMLElement, animate: boolean) => {
    clearLayoutSpace();
    wasAtBottom.current = true;
    readingAnchor.current = undefined;
    if (id) store.savePosition(id);
    setAwayFromLatest(false);
    setUnseen(0);
    moveConversation(
      viewport,
      viewport.scrollHeight - viewport.clientHeight,
      animate,
    );
  };
  const ends = useConversationEnds({
    scope: id,
    feed,
    enabled: presentTranscript && opened && !!id,
    before: next,
    cut: historyCut,
    loadOlder: (before) =>
      id ? pageTowardBeginning(store, id, before) : Promise.resolve(undefined),
    atBeginning: (viewport) => {
      clearLayoutSpace();
      wasAtBottom.current = false;
      moveConversation(viewport, 0, false);
      captureAnchor();
      setAwayFromLatest(viewport.scrollHeight > viewport.clientHeight + 1);
    },
    atEnd: followEnd,
    markRead: sinceAway.markRead,
    restorePlace: (viewport) => {
      const wasFollowing = wasAtBottom.current;
      const place = readingPlaceAt(viewport, entries);
      const top = viewport.scrollTop;
      return () => {
        if (wasFollowing) followEnd(viewport, false);
        else if (!place || !adoptPlace(place)) {
          wasAtBottom.current = false;
          moveConversation(viewport, top, false);
          captureAnchor();
          setAwayFromLatest(true);
        } else if (id) store.savePosition(id, place);
      };
    },
  });
  const pendingEntry = (
    key: string,
    text: string,
    pending: ComponentProps<typeof Entry>["pending"],
  ) => (
    <Entry
      entry={{
        entry_key: key,
        kind: "user",
        content: { media_type: "text/plain", text, complete: true },
      }}
      pending={pending}
    />
  );
  const editDraft = (value: string) => {
    draftSource.edit(value);
    if (!id && guide && startedGoal && !draftKeepsGoal(startedGoal, value))
      setGuide(guide, undefined);
  };
  const modelPicker = (
    <QuickModelPicker
      key={modelDraft}
      quick={quick}
      value={quickValue}
      onPick={(choice) =>
        setModelChoice({
          provider: choice.provider,
          model: choice.model,
          thinking: choice.thinking,
        })
      }
      onEdit={() => navigate(`${settingsHref("tekoaly")}?from=view#models`)}
      testId="composer-model-picker"
    />
  );
  const creationBlocked = subscriptionWithheld
    ? subscriptionRefusal
    : workspaceSignIn?.choice === "choose"
      ? workspaceSubscriptionReason("subscription_choice_required")
      : creation &&
        (creationBlock(creation) ||
          (modelBlocked && !subscriptionLabel
            ? txt.chooseOtherModel
            : undefined));
  const workerWorkspaceModel =
    preferences.workspaceModels[workspace.workspace_id];
  const workerRefusalRows = useWorkerRefusalRows(id, entries, {
    before: next,
    pending: [
      ...(current?.queue?.follow_up ?? []),
      ...(sendObservation?.state === "accepted" ? [sendObservation.text] : []),
    ],
    reply:
      csrf &&
      opened &&
      !historyError &&
      !notStarted &&
      !offline &&
      !keeps &&
      !outbox.length &&
      !tellBlocked &&
      !replyNow?.question
        ? (text) => tell(text, undefined, undefined, "follow_up")
        : undefined,
    workspaceModel:
      workerWorkspaceModel &&
      `${workerWorkspaceModel.provider}/${workerWorkspaceModel.model}`,
  });
  const sendOpening = (text: string) => {
    if (!text.trim() || creationBlocked || !creation) return;
    if (creation.firstMessage) {
      if (firstBusy.current) return;
      firstBusy.current = true;
      const failed = creation.firstMessage.failed;
      void creation.firstMessage
        .onSend(text, modelChoice, draftSource.returned())
        .then((ok) => {
          firstBusy.current = false;
          if (!ok) creationView.setNotice(failed);
        })
        .catch(() => {
          firstBusy.current = false;
          creationView.setNotice(failed);
        });
      return;
    }
    const first = !held.waiting.length;
    const openingChoice = subscriptionLabel ? undefined : modelChoice;
    const source = draftSource.returned();
    sendHeld(text, openingChoice);
    creationView.setNotice("");
    if (first)
      (creation.onFirstMessage ?? creation.worktree?.onFirstMessage)?.(
        text,
        openingChoice,
        source,
      );
  };
  const composer: Omit<ComponentProps<typeof Composer>, "value"> = creating &&
  creation
    ? {
        csrf,
        speech,
        onDictating: creation.onDictating,
        modelPicker:
          subscriptionChip ??
          ((creation.onFirstMessage ||
            creation.firstMessage ||
            creation.worktree?.onFirstMessage) &&
          csrf ? (
            modelPicker
          ) : (
            <span
              className={`md-pill ${controlClassName({ size: "inline", presentation: "pill" })}`}
              aria-disabled="true"
            >
              {displayModel}
              {factSeparator()}
              {selectedThinking ?? txt.agent}
            </span>
          )),
        goals,
        preparedPlaceholder,
        idlePlaceholder: newShellPlaceShown
          ? newShellText.writeTo(workspace.display_name ?? workspace.name)
          : undefined,
        sources: composerSources,
        onChange: editDraft,
        activity: "idle",
        selectedWorkingMode: "follow_up",
        editorAvailability: { state: "enabled" },
        availability: creationBlocked
          ? { state: "disabled", reason: creationBlocked }
          : { state: "enabled" },
        onSendNow: (text = draftNow()) => {
          const editing = draftSource.finishEdit();
          if (!editing) return sendOpening(text);
          const before = draftNow();
          void editing.then(() => {
            if (alive.current && draftNow() === before) sendOpening(text);
          });
        },
        onSteer: () => {},
        onFollowUp: () => {},
        onModeChange: () => {},
        onStopWaiting:
          held.waiting.length && !creation.problem
            ? creationView.giveBack
            : undefined,
      }
    : {
        csrf,
        speech,
        modelPicker:
          subscriptionChip ??
          (ownerModelFailed && controlled ? (
            <QuickModelPicker
              quick={quick}
              value={
                recoveryChoice ??
                (current?.startup_choice
                  ? {
                      ...current.startup_choice,
                      provider:
                        current.startup_choice.provider ?? "openai-codex",
                    }
                  : undefined)
              }
              onPick={(choice) =>
                setScheduleRecovery({
                  id,
                  provider: choice.provider,
                  model: choice.model,
                  thinking:
                    choice.thinking ??
                    current?.startup_choice?.thinking ??
                    "off",
                })
              }
              onEdit={() =>
                navigate(`${settingsHref("tekoaly")}?from=view#models`)
              }
              testId="composer-model-picker"
            />
          ) : canChooseFirstModel && controlled ? (
            modelPicker
          ) : !controlled ? (
            <span
              className={`md-pill ${controlClassName({ size: "inline", presentation: "pill" })}`}
              aria-disabled="true"
            >
              {txt.agent}
            </span>
          ) : undefined),
        goals,
        preparedPlaceholder,
        onChange: (value) => {
          editDraft(value);
          typed(value);
        },
        idlePlaceholder:
          restCard && rest.wake !== "awake"
            ? archive?.rest &&
              automaticWakeExpected(archive.rest, rest.report?.report)
              ? txt.wakeWaitPlaceholder
              : txt.wakePlaceholder
            : undefined,
        onActivity: recapHold.note,
        activity:
          (!notStarted && liveWorking) ||
          // Direct-send events can draw the running turn before its status
          // reply. Show the working composer in that same frame; writes
          // still use the status-based guards below.
          (waitingWindow.direct && provisional.length > 0)
            ? "working"
            : "idle",
        selectedWorkingMode: workingMode,
        queue: shownQueue
          ? {
              steering: shownQueue.steering,
              followUp: shownQueue.follow_up,
            }
          : undefined,
        queueQuestions,
        queueKnown: !!current?.queue,
        stuckSteeringCount,
        onRestoreQueue: hasQueuedClarification
          ? undefined
          : () => clearNativeQueue(),
        restoreAvailability: queueRestoreAvailability,
        shell: composerShell,
        stopState:
          current?.state === "stopping"
            ? "pending"
            : current?.state === "uncertain"
              ? "uncertain"
              : stopPhase,
        sources: composerSources,
        sendState: unknownSend
          ? "uncertain"
          : busy || held.firstPending
            ? "pending"
            : ambiguous && !notStarted
              ? "uncertain"
              : "idle",
        // The outage/status notice already explains the block and its remedy.
        // Keep the control's reason accessible, but do not show a second warning.
        refusalSubject: unknownSend ? "send" : undefined,
        suppressAvailabilityReason:
          startingHandoff ||
          (archive?.archive !== "archived" &&
            archive?.archive !== "unknown" &&
            (serverUnavailable ||
              statusStale ||
              journalOffline ||
              missedEvents ||
              Boolean(ambiguous && sendObservation?.state === "uncertain"))),
        // Status refreshes (including turn completion) guard host writes,
        // not the local draft. Disabling the textarea here drops focus
        // and the caret even if the next status read succeeds.
        editorAvailability: { state: "enabled" },
        availability: canSend
          ? { state: "enabled" }
          : {
              state: "unknown",
              reason:
                controlled || sendRefused
                  ? sendBlocked
                  : problem || txt.loading,
            },
        onSendNow: (text = draftNow()) => {
          if (routeSideDraft(text)) return;
          if (replyNow?.question && (!canSend || keeps || offline)) return;
          if (holdForSignIn(text)) return;
          setSignedInNotice(undefined);
          const direct = () => {
            if (keeps) return keep(text);
            if (text !== draftNow()) changeDraft(text);
            if (text.trim() && canSend) {
              dismissRecap();
              rest.onSend();
            }
            if (notStarted) {
              if (canSend)
                sendHeld(
                  text,
                  canChooseFirstModel ? modelChoice : undefined,
                  false,
                  undefined,
                  takeReply(text),
                );
            } else void submit(text, false, undefined, takeReply(text));
          };
          if (!viaOutbox(text)) {
            // Nothing goes past the messages that wait, in order.
            if (outbox.length) return held.setNotice(txt.outboxFirst);
            direct();
          }
        },
        onSteer: (text = draftNow()) => {
          if (routeSideDraft(text)) return;
          if (replyNow?.question && (!canSend || keeps || offline)) return;
          const direct = () => {
            if (keeps) return keep(text, "steer");
            if (text !== draftNow()) changeDraft(text);
            if (text.trim()) dismissRecap();
            void submitQueue("steer", text, false, takeReply(text));
          };
          if (!viaOutbox(text)) {
            // Nothing goes past the messages that wait, in order.
            if (outbox.length) return held.setNotice(txt.outboxFirst);
            direct();
          }
        },
        onFollowUp: (text = draftNow()) => {
          if (routeSideDraft(text)) return;
          if (replyNow?.question && (!canSend || keeps || offline)) return;
          const direct = () => {
            if (keeps) return keep(text, "follow_up");
            if (text !== draftNow()) changeDraft(text);
            if (text.trim()) dismissRecap();
            void submitQueue("follow_up", text, false, takeReply(text));
          };
          if (!viaOutbox(text)) {
            // Nothing goes past the messages that wait, in order.
            if (outbox.length) return held.setNotice(txt.outboxFirst);
            direct();
          }
        },
        onModeChange: setWorkingMode,
        onInterrupt:
          (current?.run_active ?? current?.state === "accepted") && !statusStale
            ? () => {
                if (deferredStop.current) return;
                // The run can become visible before its first POST replies.
                // When that is the turn on screen, keep the same fence as an
                // early press in the send window.
                const direct = waitingWindow.directCommand;
                stopNow(
                  instance && direct === current?.command_id && direct
                    ? { instance, messages: [direct] }
                    : undefined,
                );
              }
            : undefined,
        onStopWaiting: keptItems.length
          ? () => giveBackKept()
          : waitingForPi &&
              current?.state === "starting" &&
              (!statusStale || (canDeferStop && !heldOthers)) &&
              !hasQueuedClarification
            ? stopWaiting
            : undefined,
        // A first send can be on its way, or its turn visible from live
        // events, before status names either state. Keep Stop in place
        // through that handover and stop the turn once when pressed.
        turnPending: !!(
          waitingWindow.reserved ||
          awaitingTurn.length ||
          keptItems.length
        ),
        onStopPending: stopPending,
        // Refreshing status suspends host actions, not the controls' place
        // in the composer. Pending sends can invalidate status in bursts.
        recheckingStop: statusStale
          ? (current?.run_active ?? current?.state === "accepted")
            ? "agent"
            : waitingForPi && current?.state === "starting"
              ? "unsent"
              : undefined
          : undefined,
      };
  // A live turn ends the start page even before its native history is read.
  const hasTimeline = !!(
    handoffPending ||
    entries.length ||
    held.waiting.length ||
    keptItems.length ||
    outbox.length ||
    notDelivered.length ||
    liveRow ||
    ownMessage
  );
  const timelineState =
    handoffPending && !visibleHistoryError
      ? "ready"
      : !presentTranscript
        ? "loading"
        : visibleHistoryError
          ? entries.length
            ? "stale"
            : "error"
          : hasTimeline
            ? "ready"
            : "empty";
  // Creation, loading and the opened conversation are one view: the frame,
  // the top bar and the composer stay the same elements through them, so
  // what the person is typing, its focus and caret, an open list or a
  // dictation carry on while the conversation becomes ready.
  const view = id ? (opened ? "opened" : "loading") : creating && "creation";
  // A conversation whose Pi is not running and that holds a message (the
  // person's or another agent's) would lose it on closing: the close says
  // so instead of offering a refusal, until the message is delivered by a
  // retried start or taken back (the daemon refuses it the same way).
  const notRunningNow =
    current?.state === "stopped" || current?.state === "start_failed";
  const undelivered =
    notDelivered.length > 0 ||
    (notRunningNow && (held.waiting.length > 0 || heldOthers > 0));
  const headerArchive: ArchiveControlsProps = {
    state: archive?.archive ?? "unknown",
    empty:
      entries.length === 0 &&
      !historyError &&
      !next &&
      !!current &&
      current.native_history !== "unavailable",
    blockedReason: !archive
      ? txt.loadingArchive
      : archive.archive === "archived"
        ? restoreBlockedReason
        : undelivered && current?.native_history === "missing"
          ? refusalReason("undelivered_messages")
          : undefined,
    // Restoring only changes the archive mark. A late Pi status cannot
    // disallow it; the host still checks the native history and observation.
    eligible:
      archive?.archive === "archived" ||
      (!busy &&
        !statusStale &&
        !serverUnavailable &&
        (current?.state === "idle" ||
          (notRunningNow && !undelivered) ||
          current?.continuation === "eligible")),
    busy: !!archiveBusy || !!closeBusy,
    onArchive: () => {
      if (archive) void onArchive?.(archive, true);
    },
    onClose:
      archive &&
      controlled &&
      csrf &&
      !serverUnavailable &&
      !statusStale &&
      // A Pi stopped for idleness before the first message, or one that
      // never started, leaves nothing to archive; the daemon closes that
      // one too.
      (current?.state === "idle" || (notRunningNow && !undelivered)) &&
      !busy
        ? () => {
            // Close removes this view immediately. Fence in-flight
            // status reads before they can turn its expected 404
            // into a late navigation back to deleted history.
            alive.current = false;
            ++generation.current;
            void onClose?.(archive);
          }
        : undefined,
    onRestore: () => {
      if (archive) void onArchive?.(archive, false);
    },
  };

  const [reviewTurn, setReviewTurn] = useState<{
    agent: string;
    turn: ReviewTurn;
  }>();
  const reviewOpener = useRef<HTMLButtonElement>(null);
  const activeReview =
    reviewTurn?.agent === id && view === "opened"
      ? reviewTurn?.turn
      : undefined;
  useLayoutEffect(() => {
    if (!activeReview && reviewOpener.current) {
      reviewOpener.current.focus({ preventScroll: true });
      reviewOpener.current = null;
    }
  }, [activeReview]);
  const openReview = useCallback(
    (turn: ReviewTurn, opener: HTMLButtonElement) => {
      if (!id) return;
      reviewOpener.current = opener;
      setReviewTurn({ agent: id, turn });
    },
    [id],
  );
  const turnChangesScope = useMemo(
    () => ({
      path: workspace.path,
      review: id ? openReview : undefined,
    }),
    [workspace.path, id, openReview],
  );
  const reviewSendBlocked =
    !canSend ||
    !csrf ||
    offline ||
    keeps ||
    !!outbox.length ||
    (current?.state !== "idle" && current?.state !== "rejected") ||
    !!(
      current.run_active ||
      current.held?.length ||
      current.held_others?.length ||
      current.queue?.steering.length ||
      current.queue?.follow_up.length ||
      permission.open
    );
  const sideNode =
    sideAnswerOn && controlled ? (
      side ? (
        <SideAnswerCard
          state={side}
          onClose={closeSideAnswer}
          onRetry={() => askSideQuestion(side.question)}
          onToDraft={toSideDraft}
        />
      ) : sideClosed ? (
        <SideAnswerClosed
          onReopen={() => {
            setSide(sideClosed);
            setSideClosed(undefined);
          }}
        />
      ) : null
    ) : null;
  const sideAsk =
    sideAnswerOn && controlled && sideAskAvailable && !side && !sideAsking ? (
      <SideAnswerAsk onAsk={startSideAsking} label={sideTxt.ask} />
    ) : null;
  const sideBefore =
    sideAnswerOn && controlled ? (
      <>
        {sideNode}
        {sideAsk}
      </>
    ) : null;

  const firstSendLayout = !!viewKey || startedEmpty.current;
  return (
    <section
      ref={section}
      className="ah-reading-view"
      // Compaction belongs to the transcript: keep it and the preceding
      // message next to the composer even when it happens on the first turn.
      data-grow-down={(firstSendLayout && !compactionState) || undefined}
      data-reserve-title={firstSendLayout || handoffIntro || undefined}
    >
      {showId && (
        <span
          className="ah-visually-hidden"
          role="status"
          data-testid="agent-guide-result"
        >
          {attachmentGuide.announcement &&
            guideWords[attachmentGuide.announcement]}
        </span>
      )}
      {!view ? (
        <>
          <h2>{txt.conversations}</h2>
          <NoticeStack />
          <div className="md-new" data-testid="new-conversation-model">
            <QuickModelPicker
              quick={quick}
              value={quickValue}
              onPick={(choice) =>
                setModelChoice({
                  provider: choice.provider,
                  model: choice.model,
                  thinking: choice.thinking,
                })
              }
              onEdit={() =>
                navigate(`${settingsHref("tekoaly")}?from=view#models`)
              }
              testId="new-conversation-model-picker"
            />
          </div>
          <fieldset className="ah-actions ah-conversation-actions">
            <legend className="ah-visually-hidden">{txt.actions}</legend>
            <Button
              data-testid="new-conversation"
              size="page"
              label={txt.startNew}
              availability={
                modelBlocked
                  ? {
                      state: "disabled",
                      reason: txt.chooseModelFirst,
                    }
                  : !csrf
                    ? {
                        state: "unknown",
                        reason: problem
                          ? txt.sessionUnconfirmed
                          : txt.sessionLoading,
                      }
                    : ambiguous
                      ? {
                          state: "unknown",
                          reason: txt.createUncertain,
                        }
                      : busy
                        ? { state: "unknown", reason: txt.creating }
                        : serverUnavailable
                          ? {
                              state: "unknown",
                              reason: txt.serverLostShort,
                            }
                          : { state: "enabled" }
              }
              onPress={() => void start(modelChoice)}
            />
          </fieldset>
        </>
      ) : (
        <ConversationFrame
          view={view}
          terminalDock={view === "opened" ? shell.dock : undefined}
          className={
            view === "opened" && contextOpen ? "ah-frame-context" : undefined
          }
        >
          {view !== "opened" ? (
            <AgentHeader
              terminal={shell.toggle}
              editorControl={<EditorHeaderControls />}
              browserWait={<ServerBrowserWaitHeader csrf={csrf} />}
              archive={
                creation?.refused && creation.onClose
                  ? {
                      state: "active",
                      empty: true,
                      eligible: true,
                      busy: false,
                      onClose: creation.onClose,
                      onArchive: () => {},
                      onRestore: () => {},
                    }
                  : undefined
              }
              {...(view === "loading" || !creation
                ? loadingHeader(
                    workspace,
                    namedTitle || txt.conversation,
                    problem,
                    details,
                    () => setDetails(!details),
                  )
                : creationHeader(
                    workspace,
                    creation,
                    held.waiting.length,
                    details,
                    () => setDetails(!details),
                    <GuideHeaderControl
                      owner={guide}
                      goal={goal}
                      page={page && !("state" in page) ? page.title : undefined}
                    />,
                  ))}
            />
          ) : (
            <AgentHeader
              openMachines={openMachines}
              data-model={selectedModel}
              data-thinking={activeScheduleModel?.thinking ?? selectedThinking}
              editorControl={<EditorHeaderControls />}
              browserWait={<ServerBrowserWaitHeader csrf={csrf} />}
              guideControl={
                <GuideHeaderControl
                  owner={guide}
                  goal={goal}
                  page={page && !("state" in page) ? page.title : undefined}
                />
              }
              archive={headerArchive}
              title={conversationTitle}
              rename={
                id && csrf
                  ? {
                      keepVisible: controlled && statusStale,
                      availability:
                        !controlled || statusStale || serverUnavailable
                          ? {
                              state: "disabled",
                              reason: txt.noControl,
                            }
                          : { state: "enabled" },
                      state: onRename?.state?.(id, workspace.workspace_id),
                      focusComposer: () => {
                        const field =
                          section.current?.querySelector<HTMLTextAreaElement>(
                            '[data-testid="message-input"]',
                          );
                        field?.focus({ preventScroll: true });
                        return document.activeElement === field;
                      },
                      onSave: async (name) => {
                        if (onRename)
                          await onRename.save(id, name, workspace.workspace_id);
                        else
                          await renameConversation(
                            id,
                            workspace.workspace_id,
                            name,
                            csrf,
                          ).catch((error: unknown) => {
                            throw nameRefused(error);
                          });
                      },
                    }
                  : undefined
              }
              activityLabel={
                // No top-bar state while messages wait for Pi: the dashed
                // bubble says it (Jari 16.10.2026).
                notStarted && held.waiting.length
                  ? ""
                  : permission.headerOpen
                    ? permissionTxt.headerWaiting
                    : headerWake
                      ? textNow(scheduledWakeText).waitsWake(
                          wakeFull(Date.parse(headerWake.at), recapNow),
                        )
                      : restCard && rest.wake !== "awake"
                        ? txt.rests
                        : (headerPresentation.operationLabel ??
                          headerPresentation.activityLabel)
              }
              activityControl={
                headerPresentation.backgroundWait && !permission.headerOpen ? (
                  <ProcessWaitingChip
                    wait={headerPresentation.backgroundWait}
                    now={recapNow}
                    rechecking={statusStale}
                  />
                ) : undefined
              }
              activityDetail={
                permission.headerOpen
                  ? permission.headerOpen.action
                  : headerWake
                    ? waitSinceCaption(Date.parse(headerWake.set_at), recapNow)
                    : headerPresentation.activity === "working" &&
                        liveTurn?.working
                      ? [
                          liveTurn.activity,
                          elapsed === undefined ? "" : elapsedLabel(elapsed),
                        ]
                          .filter(Boolean)
                          .join(factSeparator())
                      : undefined
              }
              activityKind={
                headerPresentation.activity === "working"
                  ? "working"
                  : headerPresentation.activity === "unknown"
                    ? "unknown"
                    : "neutral"
              }
              activityMark={
                // The resident breathes while Pi thinks (live turn activity).
                headerMark === "working" &&
                liveWorking &&
                !activeTool &&
                lastWork?.kind === "thinking"
                  ? "thinking"
                  : headerMark
              }
              settings={nativeSettings}
              emptyConversation={emptyConversation}
              contextIndicator={
                contextState ? (
                  <ContextRing
                    usage={contextState}
                    open={contextOpen}
                    onToggle={toggleContext}
                  />
                ) : undefined
              }
              terminal={shell.toggle}
              gitStatus={
                <ConversationGitStatus
                  workspace={workspace}
                  csrf={csrf}
                  working={presentation.activity === "working"}
                />
              }
              modelPicker={
                emptyConversation ? (
                  <ModelChip
                    compact
                    model={headerModel}
                    thinking={activeScheduleModel?.thinking ?? selectedThinking}
                    models={models?.models}
                    chatOnly={chatOnly}
                  />
                ) : (
                  <ConversationModelChip
                    key={`${workspace.workspace_id}/${id ?? ""}`}
                    model={headerModel}
                    thinking={activeScheduleModel?.thinking ?? selectedThinking}
                    models={models?.models}
                    chatOnly={chatOnly}
                  />
                )
              }
              detailsExtra={
                <div className="ah-details-actions">
                  {!connectionQuiet &&
                  !storagePressure.full &&
                  !statusStale &&
                  !(historyCard && historyCut) ? (
                    <Button
                      data-testid="details-recheck"
                      label={
                        recheckState === "running"
                          ? txt.rechecking
                          : txt.recheck
                      }
                      variant="quiet"
                      size="row"
                      pending={recheckState === "running"}
                      onPress={runRecheck}
                    />
                  ) : null}
                  <Button
                    label={txt.modelSettings}
                    variant="quiet"
                    size="row"
                    onPress={() => navigate("/settings")}
                  />
                </div>
              }
              detailsFacts={[
                ...(workspace.place
                  ? [
                      {
                        label: txt.workspace,
                        value: workspace.place.parent.path ?? txt.unknown,
                        copy: !!workspace.place.parent.path,
                      },
                      {
                        label: txt.worktree,
                        value: workspace.path || txt.unknown,
                        copy: !!workspace.path,
                      },
                      {
                        label: txt.branch,
                        value: workspace.place.worktree.branch ?? txt.unknown,
                      },
                    ]
                  : [
                      {
                        label: txt.workspace,
                        value: workspace.path ?? txt.unknown,
                        copy: !!workspace.path,
                      },
                    ]),
                {
                  label: txt.model,
                  value: nativeSettings.model ?? txt.agentDefault,
                  copy: !!nativeSettings.model,
                },
                {
                  label: txt.thinkingLevel,
                  value: nativeSettings.thinking ?? txt.agentDefault,
                },
                {
                  label: txt.control,
                  value: controlled ? txt.browserControl : txt.notAvailable,
                },
                {
                  label: txt.started,
                  value: archive?.started_at
                    ? formatDate(new Date(archive.started_at), {
                        dateStyle: "short",
                        timeStyle: "medium",
                      })
                    : txt.unknown,
                },
                { label: txt.nativeId, value: id ?? "", copy: true },
              ]}
              controlKind={controlled ? "neutral" : "read-only"}
              controlLabel={
                controlled ? txt.browserControl : txt.controlUnavailable
              }
              workspaceLabel={workspace.display_name ?? workspace.name}
              workspaceHref={`/workspaces/${(workspace.place?.parent ?? workspace).workspace_id}`}
              detailsExpanded={details}
              onToggleDetails={() => {
                setDetails(!details);
                setModelExpanded(false);
              }}
            />
          )}
          {view === "opened" && id ? (
            <OwnerPeopleBand
              owner={sharedOwner}
              agentId={id}
              offers={takeBackOffers}
            />
          ) : null}
          {view === "opened" && contextOpen ? (
            <ContextPage
              detail={contextDetail}
              usage={contextState}
              title={conversationTitle}
              onClose={toggleContext}
              view={(detail) => (
                <ContextView
                  detail={detail}
                  usage={contextState}
                  compaction={compaction}
                />
              )}
            />
          ) : null}
          {view !== "opened" ||
          (controlled &&
            archive?.archive !== "archived" &&
            !permission.open) ? (
            <PhoneWaitingRow
              waiting={(nextWaiting?.yours ?? []).filter(
                (row) =>
                  row.agentId !== id &&
                  row.agentId !== departingSource &&
                  row.agentId.startsWith("pi:"),
              )}
            />
          ) : null}
          <ConversationStream
            streamRef={feed}
            endKeys={presentTranscript && opened && !!id}
            onPointerDown={(event) => {
              const stream = event.currentTarget;
              const field = section.current?.querySelector<HTMLTextAreaElement>(
                '[data-testid="message-input"]',
              );
              if (
                event.pointerType !== "mouse" ||
                event.button !== 0 ||
                !field ||
                document.activeElement !== field ||
                field.readOnly ||
                window.getSelection()?.isCollapsed === false
              )
                return;
              // Leave the native scrollbar and text/control gestures alone.
              const rect = stream.getBoundingClientRect();
              if (
                event.clientX >=
                  rect.left + stream.clientLeft + stream.clientWidth ||
                event.clientX < rect.left + stream.clientLeft
              )
                return;
              const target = event.target;
              if (target === stream) {
                // Suppress the browser's focus transfer, not any key or scroll.
                event.preventDefault();
                return;
              }
              if (
                !(target instanceof Node) ||
                !stream.contains(target) ||
                !transcriptPointIsEmpty(stream, event.clientX, event.clientY)
              )
                return;
              // Let a drag that starts here select text; a press that selects
              // nothing returns to the editor once the pointer is released.
              emptyPressCleanup.current = keepEditorAfterEmptyPress(
                field,
                event.pointerId,
              );
            }}
            onScroll={() => {
              const el = feed.current;
              if (!el || positioningHistory.current || isReadingIntro(el))
                return;
              const move = scrolled(el);
              if (move === "layout-end") return;
              if (move === "end") {
                wasAtBottom.current = true;
                setAwayFromLatest(false);
                readingAnchor.current = undefined;
                if (id) store.savePosition(id);
                setUnseen(0);
              } else {
                if (move === "left") {
                  wasAtBottom.current = false;
                  setAwayFromLatest(
                    el.scrollHeight - el.scrollTop - el.clientHeight > 120,
                  );
                }
                // A layout repair moves scrollTop to keep the chosen row; its
                // scroll event must not pick a different row that happened to
                // show while the repair and the next card crossed paths.
                const anchor = readingAnchor.current;
                if (
                  !anchor ||
                  anchor.scrollTop === undefined ||
                  Math.abs(el.scrollTop - anchor.scrollTop) >= 1
                )
                  captureAnchor();
              }
            }}
          >
            {creating && !id && newShellBack ? (
              <section
                className="ncp-here"
                data-testid="new-shell-back"
                data-full={newShellPlaceShown || undefined}
              >
                <button
                  type="button"
                  className="ncp-back"
                  onClick={() => navigate(newShellBack.href)}
                >
                  <Icon name="back" />
                  <span>{newShellText.back(newShellBack.name)}</span>
                </button>
              </section>
            ) : null}
            {handoffIntro &&
            !ownMessage &&
            !outbox.length &&
            !held.waiting.length ? (
              <span data-reading-intro hidden />
            ) : null}
            {view === "opened" || handoffPending ? (
              <HandoffLinks
                handoff={handoff}
                workspace={workspace.workspace_id}
                openingShown={openingStored || handoffPending}
              />
            ) : null}
            {presentTranscript && next ? (
              <div className="ah-history-pager">
                <Button
                  data-testid="older-history"
                  size="row"
                  label={txt.loadOlder}
                  onPress={() => {
                    captureAnchor();
                    if (id) void store.readOlder(id);
                  }}
                />
              </div>
            ) : null}
            {current?.goal_model_unavailable ? (
              <p
                className="ah-history-pager"
                data-testid="goal-model-unavailable"
                role="status"
              >
                {modelText.goalUnavailable}
              </p>
            ) : null}
            {transientNotices.map((notice) => (
              <NoticeEntry key={notice.notice_id} notice={notice} />
            ))}
            {storagePressure.full ? null : (
              <UnpresentedEvents events={events} liveEvents={live?.fragments} />
            )}
            {cutOff && (
              <WarningBanner
                data-testid="history-cut-off"
                tone="neutral"
                title={txt.cutOff}
                actions={
                  <Button
                    size="row"
                    variant="secondary"
                    label={txt.newConversation}
                    onPress={() =>
                      navigate(`/workspaces/${workspace.workspace_id}`)
                    }
                  />
                }
              >
                {txt.cutOffDetail}
              </WarningBanner>
            )}
            <TurnChangesRoot.Provider value={turnChangesScope}>
              <RewindProvider choose={rewind.choose} controls={rewind.controls}>
                <ReplyContext.Provider value={replyControls}>
                  <AgentMessageContext.Provider value={agentMessageControls}>
                    <ConversationTimeline
                      quietOpening={retainedOnMount}
                      recap={presentTranscript ? recapCard : undefined}
                      suppressProblem
                      problem={{
                        title: txt.historyUnavailable,
                        description: txt.historyUnavailableDetail,
                      }}
                      emptyLabel={
                        creating && creation ? (
                          <DraftValue source={draftSource}>
                            {(draft) =>
                              newShellPlace ? (
                                <NewConversationStartPage
                                  workspaceId={workspace.workspace_id}
                                  identity={identity}
                                  draft={draft}
                                  onChange={changeDraft}
                                  onPage={(read) =>
                                    setStartPage({ key: pageKey, page: read })
                                  }
                                />
                              ) : (
                                <CreationEmpty
                                  workspace={workspace}
                                  creation={creation}
                                  waiting={held.waiting}
                                  draft={draft}
                                  guide={guide ?? ""}
                                  snapshot={recoverySnapshot}
                                  csrf={csrf}
                                  onChange={changeDraft}
                                  onPage={(read) =>
                                    setStartPage({ key: pageKey, page: read })
                                  }
                                  onGiveBack={creationView.giveBack}
                                  onSend={(text) => {
                                    if (creationBlocked) return false;
                                    composer.onSendNow?.(text);
                                    return true;
                                  }}
                                />
                              )
                            }
                          </DraftValue>
                        ) : view === "loading" ? (
                          problem ? null : (
                            <LoadingNotice />
                          )
                        ) : controlled ? (
                          <DraftValue source={draftSource}>
                            {(draft) => (
                              <StartPageRead
                                key={`${identity}:${runWorkspace}:${current?.agent_id ?? ""}`}
                                workspaceId={runWorkspace}
                                agentId={current?.agent_id}
                                store={store}
                                draft={draft}
                                onChange={changeDraft}
                                onPage={(read) =>
                                  setStartPage({ key: pageKey, page: read })
                                }
                                onStarted={(
                                  started,
                                  title,
                                  prepared,
                                  immediate,
                                ) => {
                                  // A goal names the conversation it starts, until the
                                  // person renames it.
                                  const name = goalConversationName(started);
                                  if (current?.agent_id && csrf && name)
                                    void renameConversation(
                                      current.agent_id,
                                      workspace.workspace_id,
                                      name,
                                      csrf,
                                    ).catch(() => {
                                      /* The automatic title then stands. */
                                    });
                                  const sending =
                                    immediate && (canSend || sendWhenReady);
                                  if (sending)
                                    composer.onSendNow?.(prepared.text);
                                  if (!guide) return sending;
                                  prepareField(guide, {
                                    text: prepared.text,
                                    start: prepared.selectionStart,
                                    end: prepared.selectionEnd,
                                  });
                                  setGuide(guide, {
                                    goal: started,
                                    page: title,
                                    open: guideOpensItself(),
                                  });
                                  return sending;
                                }}
                              />
                            )}
                          </DraftValue>
                        ) : undefined
                      }
                      state={timelineState}
                      items={[
                        ...(sharedOwner.facts && id
                          ? withWaitingCards(
                              timeline,
                              settledWaiting(
                                sharedOwner.facts,
                                current,
                                sharedOwner.factsDuringRun,
                              ),
                              (request) => (
                                <WaitingCard
                                  key={request.request}
                                  agentId={id}
                                  csrf={csrf}
                                  request={request}
                                  onDone={() => void sharedOwner.refresh()}
                                />
                              ),
                            )
                          : timeline),
                        ...workerRefusalRows,
                        ...takeBackOffers.offers.map((offer) => ({
                          id: `take-back:${offer.take.subject}`,
                          kind: "question" as const,
                          content: (
                            <TakeBackCard
                              offer={offer}
                              known={takeBackOffers.known}
                              left={takeBackOffers.isLeft(offer)}
                              onLeave={() =>
                                takeBackOffers.setLeft(offer.take.subject, true)
                              }
                              onReopen={() =>
                                takeBackOffers.setLeft(
                                  offer.take.subject,
                                  false,
                                )
                              }
                              running={!!current?.run_active}
                              turn={sharedOwner.facts?.turn}
                              onStopRun={composer.onInterrupt}
                              onClose={() =>
                                sharedOwner.dismissTakeBack(offer.take.subject)
                              }
                            />
                          ),
                        })),
                        ...(restCard
                          ? [
                              {
                                id: "rest-card",
                                kind: "receipt",
                                content: restCard,
                              },
                            ]
                          : []),
                        ...withUnsavedDay([
                          ...(ownMessage &&
                          !matchedMessages.has(`sent:${ownMessage.command}`)
                            ? [
                                {
                                  id: `sent:${ownMessage.command}`,
                                  kind: "user",
                                  content: pendingEntry(
                                    `sent:${ownMessage.command}`,
                                    ownMessage.text,
                                    {
                                      delivery: ownMessage.pending
                                        ? "pending"
                                        : "accepted",
                                      label: ownMessage.pending
                                        ? txt.sending
                                        : undefined,
                                    },
                                  ),
                                },
                              ]
                            : sendObservation &&
                                // The bubble or the queue card shows a message on its
                                // way; a reload knows only that one is. An unknown
                                // outcome is the one warning above the composer, and
                                // its text is back in the field.
                                sendObservation.state !== "uncertain" &&
                                !(
                                  sendObservation.kind &&
                                  sendObservation.state === "pending"
                                )
                              ? [
                                  {
                                    id: "send-observation",
                                    kind: "receipt",
                                    content: (
                                      <SendObservation
                                        text={sendObservation.text}
                                        state={sendObservation.state}
                                        showText
                                        onCopy={() =>
                                          void navigator.clipboard?.writeText(
                                            sendObservation.text,
                                          )
                                        }
                                      />
                                    ),
                                  },
                                ]
                              : []),
                          ...held.waiting
                            .filter((w) => !waitingReplaced(w.command_id))
                            .map((w) => ({
                              id: `held:${w.command_id}`,
                              kind: "user",
                              content: pendingEntry(
                                `held:${w.command_id}`,
                                w.text,
                                {
                                  waiting: creation?.problem
                                    ? "failed"
                                    : w.state,
                                },
                              ),
                            })),
                          ...notDelivered.map((m) => ({
                            id: `undelivered:${m.message_id}`,
                            kind: "user",
                            content: (
                              <UndeliveredMessage
                                text={m.text}
                                kind={m.kind}
                                source={m.source}
                                question={m.question}
                                certain={m.certain}
                                busy={resolving === m.message_id}
                                onSend={
                                  m.kind === "command"
                                    ? undefined
                                    : () => void settleUndelivered(m, "send")
                                }
                                onEdit={
                                  m.source === "person"
                                    ? () => void settleUndelivered(m, "edit")
                                    : undefined
                                }
                                onRemove={() =>
                                  void settleUndelivered(m, "discard")
                                }
                              />
                            ),
                          })),
                          ...outbox.map((o) => ({
                            id: `outbox:${o.command_id}`,
                            kind: "user",
                            content: (
                              <OutboxMessage
                                text={o.text}
                                onEdit={() => {
                                  if (!id) return;
                                  const gone = removeFromOutbox(
                                    identity,
                                    id,
                                    o.command_id,
                                  );
                                  if (gone)
                                    changeDraft(
                                      restoreToDraft([gone.text], draftNow()),
                                    );
                                }}
                                onCancel={() => {
                                  if (!id) return;
                                  const gone = removeFromOutbox(
                                    identity,
                                    id,
                                    o.command_id,
                                  );
                                  if (gone?.replaces?.length)
                                    discardDetached(gone.replaces);
                                }}
                              />
                            ),
                          })),
                          ...keptItems.map((k) => ({
                            id: `kept:${k.id}`,
                            kind: "user",
                            keptMessage: k.mode ? k.id : undefined,
                            content: (
                              <WaitingMessage
                                text={k.text}
                                state="waiting"
                                onCopy={() =>
                                  void navigator.clipboard?.writeText(k.text)
                                }
                              />
                            ),
                          })),
                        ]),
                        ...(startFailed
                          ? [
                              {
                                id: "held-start-failure",
                                kind: "receipt",
                                content: (
                                  <HeldStartFailure
                                    count={held.waiting.length + heldOthers}
                                    reason={
                                      current?.start_problem ===
                                        "schedule_owner_model_unavailable" &&
                                      current.startup_choice
                                        ? scheduleMemory.ownerModelUnavailable(
                                            `${current.startup_choice.provider ?? "openai-codex"}/${current.startup_choice.model}`,
                                          )
                                        : startProblemReason(
                                            current?.start_problem,
                                          )
                                    }
                                    onRetry={() => {
                                      const choice = recoveryChoice && {
                                        provider: recoveryChoice.provider,
                                        model: recoveryChoice.model,
                                        thinking: recoveryChoice.thinking,
                                      };
                                      setScheduleRecovery(undefined);
                                      void held.retry(choice);
                                    }}
                                    onEdit={
                                      hasQueuedClarification
                                        ? undefined
                                        : () => void held.cancel()
                                    }
                                  />
                                ),
                              },
                            ]
                          : []),
                        ...permission.lines.map((line) => ({
                          id: `permission:${line.requestId}`,
                          kind: "question",
                          content: (
                            <PermissionLine
                              action={line.action}
                              decision={line.decision}
                            />
                          ),
                        })),
                        ...(!statusStale &&
                        current?.pending_question &&
                        current.pending_question.question_kind !== "permission"
                          ? [
                              {
                                id: `question:${current.pending_question.request_id}`,
                                kind: "question",
                                content: (
                                  <div data-live-question-target tabIndex={-1}>
                                    {current.pending_question.question_kind ===
                                    "approval" ? (
                                      <ApprovalCard
                                        question={current.pending_question}
                                        facts={sharedOwner.facts}
                                        agentId={current.agent_id}
                                        identity={identity}
                                        csrf={csrf}
                                        refresh={refresh}
                                        onLogin={onLogin}
                                      />
                                    ) : (
                                      <PiQuestion
                                        question={current.pending_question}
                                        agentId={current.agent_id}
                                        identity={identity}
                                        csrf={csrf}
                                        refresh={refresh}
                                        onLogin={onLogin}
                                        onOutcome={setQuestionOutcome}
                                      />
                                    )}
                                  </div>
                                ),
                              },
                            ]
                          : []),
                        ...(showRun && bash
                          ? [
                              {
                                id: `bash:${bash.command_id}`,
                                kind: "bash",
                                content: (
                                  <CommandRun
                                    command={bash.command}
                                    excludeFromContext={
                                      bash.exclude_from_context
                                    }
                                    state={
                                      bashStopState === "uncertain"
                                        ? "uncertain"
                                        : bash.state
                                    }
                                    exitCode={bash.exit_code}
                                    startedAt={
                                      bash.started_at
                                        ? Date.parse(bash.started_at)
                                        : undefined
                                    }
                                    output={bashOutput}
                                    stopping={bashStopState === "pending"}
                                  />
                                ),
                              },
                            ]
                          : []),
                        ...(liveTurn && settled.liveKey
                          ? [
                              {
                                id: settled.liveKey,
                                kind: "assistant",
                                content: (
                                  <AgentTurn
                                    steps={liveTurn.steps}
                                    working={liveTurn.working}
                                    activity={liveTurn.activity}
                                    workPreview={liveTurn.workPreview}
                                    duration={liveTurn.duration}
                                  />
                                ),
                              },
                            ]
                          : waitingWindow.direct && !liveMerged
                            ? [
                                {
                                  id: "send-work-slot",
                                  kind: "assistant",
                                  content: (
                                    <AgentTurn
                                      steps={[]}
                                      working
                                      activity={txt.replying}
                                      duration="0:00"
                                      reserved
                                    />
                                  ),
                                },
                              ]
                            : []),
                      ]}
                      sinceAway={sinceAway}
                      readCorner={readCorner}
                      newContentCount={unseen}
                      latestWorking={
                        current?.run_active ??
                        (current?.state === "working" ||
                          current?.state === "accepted")
                      }
                      latestDuration={duration}
                      showJumpToLatest={awayFromLatest}
                      ends={ends}
                      onJumpToLatest={ends.end}
                    />
                  </AgentMessageContext.Provider>
                </ReplyContext.Provider>
              </RewindProvider>
            </TurnChangesRoot.Provider>
            {reload.notice}
            {compactionState ? (
              <CompactionNotice notice={compactionState} />
            ) : null}
            {connectionQuiet ? null : (!current?.pending_question ||
                statusStale) &&
              questionOutcome ? (
              <WarningBanner subject="question" tone="neutral">
                {questionOutcome === "stale"
                  ? txt.questionStale
                  : txt.questionUncertain}
              </WarningBanner>
            ) : permission.notice ? (
              // An answered permission question has no card of its own to
              // say its answer's delivery is in doubt; the banner says it.
              <WarningBanner subject="question" tone="neutral">
                {permission.notice === "stale"
                  ? txt.questionStale
                  : txt.questionUncertain}
              </WarningBanner>
            ) : null}
            {/* Normal progress belongs to the turn header, not a second row
                that mounts/unmounts beneath streaming content. */}
            {current?.state === "stopping" || current?.state === "uncertain" ? (
              <WorkingProgress state={current.state} events={events} />
            ) : current?.state === "stopped" &&
              current.interrupted &&
              !held.waiting.length ? (
              <WorkingProgress state="uncertain" events={events} />
            ) : null}
            {(visibleStatusStale || (statusStale && !!unknownSend)) &&
            !serverUnavailable &&
            !connectionQuiet ? (
              <WarningBanner
                data-testid="conversation-stale"
                title={txt.stale}
                tone="neutral"
                actions={
                  <Button
                    size="row"
                    variant="secondary"
                    label={txt.check}
                    onPress={() => {
                      if (
                        continuation &&
                        continuation !== "uncertain" &&
                        continuation !== "pending"
                      )
                        setContinuation(undefined);
                      void refresh(true, true);
                    }}
                  />
                }
              >
                {txt.staleDetail}
              </WarningBanner>
            ) : null}
            {!statusStale &&
            !serverUnavailable &&
            !handoffQuiet &&
            visibleMissedEvents ? (
              <WarningBanner
                data-testid="event-gap"
                title={txt.missed}
                tone="neutral"
              >
                {txt.missedDetail}
              </WarningBanner>
            ) : null}
            {events.length &&
            !handoffQuiet &&
            current?.native_history !== "present" ? (
              <p role="status">{txt.eventsBeforeHistory}</p>
            ) : null}
            {replaceNotes.notes.map((note) => (
              <EditorReplaceNote
                key={note.id}
                path={note.path}
                at={note.at}
                changes={note.changes}
                tellBlocked={tellBlocked}
                onTell={() => {
                  tell(messageFor(note));
                  closeReplaceNote(note.id);
                }}
                onDismiss={() => closeReplaceNote(note.id)}
              />
            ))}
            {id ? <HelperRestoreNote agent={id} /> : null}
            {creating && creation ? (
              <CreationNotices
                workspace={workspace}
                creation={creation}
                waiting={held.waiting}
                snapshot={recoverySnapshot}
                csrf={csrf}
                onGiveBack={creationView.giveBack}
              />
            ) : view === "loading" && problem ? (
              <LoadingNotice
                problem={problem}
                onRetry={() => setOpenAttempt((n) => n + 1)}
              />
            ) : null}
          </ConversationStream>
          {newShellPlace ? (
            <div className="ncp-draft-tools">{newShellPlace(draftSource)}</div>
          ) : null}
          <div className="ah-composer-stack">
            {creating && subscriptionWithheld ? aiNotice : null}
            {creating &&
              workspaceSignIn?.choice === "choose" &&
              subscriptionState &&
              csrf &&
              onWorkspaceSignInChanged && (
                <WorkspaceSignInPrompt
                  choice={workspaceSignIn}
                  subscriptions={subscriptionState.subscriptions}
                  csrf={csrf}
                  refresh={onWorkspaceSignInChanged}
                />
              )}
            <NoticeStack />
            {showClaudeRenewal && <ClaudeRenewedNotice inline />}
            {storagePressure.full ? (
              <WarningBanner
                data-testid="storage-full-notice"
                tone="danger"
                title={txt.storageFull}
                actions={
                  // The agent cannot clean up at a full quota; this is
                  // where the person frees space themselves.
                  <ControlButton
                    data-testid="storage-full-open"
                    size="row"
                    variant="primary"
                    onPress={() => navigate(settingsHref("tila"))}
                  >
                    {txt.storageOpen}
                  </ControlButton>
                }
              >
                {txt.storageFullDetail}
              </WarningBanner>
            ) : null}
            {view === "opened" ? (
              <>
                <div className="ah-actionable-notices">
                  {github}
                  {aiNotice}
                  {id && archive?.archive !== "archived" ? (
                    <ConversationWeight
                      agentId={id}
                      bytes={archive?.native_bytes}
                      onNewConversation={() =>
                        navigate(`/workspaces/${workspace.workspace_id}`)
                      }
                    />
                  ) : null}
                  {!statusStale &&
                  current?.auth_error === "pi_model_unsupported" ? (
                    <WarningBanner
                      data-testid="model-unavailable"
                      tone="danger"
                      title={txt.modelUnsupported}
                      actions={
                        <ControlButton
                          data-testid="notice-action"
                          size="row"
                          onPress={() => {
                            setModelExpanded(!modelExpanded);
                          }}
                        >
                          {txt.chooseModel}
                        </ControlButton>
                      }
                    >
                      {txt.modelUnsupportedDetail}
                    </WarningBanner>
                  ) : null}
                  {!statusStale &&
                  current?.auth_error === "pi_model_unsupported" &&
                  modelExpanded ? (
                    <PiModelSelector
                      csrf={csrf}
                      scope="recovery"
                      onChoice={(choice) =>
                        void start(
                          choice,
                          !entries.some((e) => e.kind === "user"),
                        )
                      }
                    />
                  ) : null}
                </div>
                {held.uncertainOpening ? (
                  <div className="ah-status-check">
                    <WarningBanner
                      data-testid="send-uncertain"
                      data-reason="held"
                      data-state={recheckState}
                      subject="send"
                      tone="neutral"
                      title={txt.sendUncertain}
                      actions={
                        <>
                          {!connectionQuiet && csrf && (
                            <Button
                              data-testid={
                                held.uncertainOpening.receiptMissing
                                  ? "opening-resend"
                                  : "conversation-recheck"
                              }
                              size="row"
                              variant="secondary"
                              label={
                                held.uncertainOpening.receiptMissing
                                  ? txt.openingResend
                                  : txt.recheck
                              }
                              pending={
                                held.openingResolution === "resend" ||
                                recheckState === "running"
                              }
                              availability={
                                held.openingResolution === "remove"
                                  ? {
                                      state: "disabled",
                                      reason: txt.openingRemove,
                                    }
                                  : undefined
                              }
                              onPress={
                                held.uncertainOpening.receiptMissing
                                  ? () => void held.resolveOpening("resend")
                                  : runRecheck
                              }
                            />
                          )}
                          <Button
                            data-testid="opening-remove"
                            size="row"
                            variant="quiet"
                            label={txt.openingRemove}
                            pending={held.openingResolution === "remove"}
                            availability={
                              !csrf || held.openingResolution === "resend"
                                ? { state: "disabled", reason: txt.rechecking }
                                : undefined
                            }
                            onPress={() => void held.resolveOpening("remove")}
                          />
                        </>
                      }
                    >
                      {sentences(
                        txt.openingMayHaveArrived,
                        held.openingBusyElsewhere && txt.openingOtherTab,
                      )}
                    </WarningBanner>
                  </div>
                ) : connectionQuiet ? null : !statusStale &&
                  historyCard &&
                  historyCut ? (
                  <div className="ah-status-check">
                    <WarningBanner
                      data-testid="history-unavailable"
                      data-reason="storage_cut"
                      subject="send"
                      tone="neutral"
                      title={txt.historyCut}
                      actions={
                        <Button
                          size="row"
                          variant="secondary"
                          label={txt.newConversation}
                          onPress={() =>
                            navigate(`/workspaces/${workspace.workspace_id}`)
                          }
                        />
                      }
                    >
                      {sentences(
                        txt.historyCutDetail,
                        unknownSend &&
                          txt.historyUnavailableSend(unknownInField),
                      )}
                    </WarningBanner>
                  </div>
                ) : !statusStale && historyCard ? (
                  <div className="ah-status-check">
                    <WarningBanner
                      data-testid="history-unavailable"
                      subject="send"
                      data-state={recheckState}
                      tone="neutral"
                      title={txt.historyUnavailable}
                      actions={
                        <Button
                          data-testid="conversation-recheck"
                          size="row"
                          variant="secondary"
                          label={
                            recheckState === "running"
                              ? txt.rechecking
                              : txt.recheck
                          }
                          pending={recheckState === "running"}
                          onPress={runRecheck}
                        />
                      }
                    >
                      {/* The one warning also says what the person's own
                        message is waiting for. */}
                      {sentences(
                        recheckState === "done"
                          ? txt.historyStillUnavailable(checkedAt)
                          : txt.historyUnavailableDetail,
                        unknownSend &&
                          txt.historyUnavailableSend(unknownInField),
                      )}
                    </WarningBanner>
                  </div>
                ) : !statusStale && unknownSend && !questionHasSendNotice ? (
                  <div className="ah-status-check">
                    <WarningBanner
                      data-testid="send-uncertain"
                      subject="send"
                      data-reason={unknownSend}
                      data-state={recheckState}
                      tone="neutral"
                      title={txt.sendUncertain}
                      actions={conversationRecheck}
                    >
                      {recheckState === "done"
                        ? txt.sendStillUnknown(checkedAt, unknownInField)
                        : unknownSend === "failed"
                          ? txt.sendUncertainFailed
                          : unknownSend === "held"
                            ? txt.sendUncertainHeld(unknownInField)
                            : txt.sendUncertainDetail(unknownInField)}
                    </WarningBanner>
                  </div>
                ) : !storagePressure.full &&
                  !statusStale &&
                  visibleRecovery &&
                  !questionHasSendNotice ? (
                  <div className="ah-status-check">
                    <Button
                      data-testid="conversation-recheck"
                      size="row"
                      label={
                        recheckState === "running"
                          ? txt.rechecking
                          : txt.recheck
                      }
                      variant="quiet"
                      pending={recheckState === "running"}
                      onPress={runRecheck}
                    />
                  </div>
                ) : null}
                <div className="ah-conversation-notices">
                  {statusStale || connectionQuiet ? null : notices}
                  {held.notice ? (
                    <WarningBanner
                      data-testid="held-message-notice"
                      tone={held.noticeLasts ? "danger" : "neutral"}
                      lifetime="event"
                      actions={
                        <ControlButton
                          data-testid="notice-close"
                          size="inline"
                          variant="quiet"
                          presentation="icon"
                          aria-label={txt.dismissNotice}
                          onPress={() => {
                            section.current
                              ?.querySelector<HTMLTextAreaElement>(
                                '[data-testid="message-input"]',
                              )
                              ?.focus();
                            held.setNotice("");
                          }}
                        >
                          <Icon name="cross" />
                        </ControlButton>
                      }
                    >
                      {held.notice}
                    </WarningBanner>
                  ) : null}
                </div>
              </>
            ) : (
              <CreationNotice notice={creationView.notice} />
            )}
            {view === "opened" ? rewind.sheet : null}
            {view === "opened" ? reload.dialog : null}
            {view === "opened" ? (
              <SearchJumpBand jump={searchJump} state={jumpState} />
            ) : null}
            {view === "opened" &&
            archive?.archive === "active" &&
            archive.archive_after_turn_problem ? (
              <WarningBanner tone="warning" title={txt.archiveAfterTurnFailed}>
                {txt.archiveAfterTurnReason(archive.archive_after_turn_problem)}
              </WarningBanner>
            ) : null}
            {view === "opened" && archive?.archive === "archived" ? (
              // Archived: read-only, and the composer's place says so.
              <ArchivedFoot
                archivedAt={archive.archived_at}
                restoreReason={archiveAction(headerArchive).reason || undefined}
                onRestore={() => void onArchive?.(archive, false, "foot")}
                notice={archiveNotice}
                successor={successor}
              >
                {id && !archiving ? <ArchivedHelpers agent={id} /> : null}
              </ArchivedFoot>
            ) : view !== "opened" || controlled ? (
              <>
                {view === "opened" && permission.open ? (
                  <>
                    {questionsNotice}
                    <div data-live-question-target tabIndex={-1}>
                      <PermissionQuestion
                        requestId={permission.requestId ?? ""}
                        permission={permission.open}
                        available={!!csrf}
                        onAnswer={(decision) =>
                          void permission.answer(decision)
                        }
                        onStop={composer.onInterrupt}
                        stopDisabled={
                          composer.stopState === "pending" ||
                          composer.stopState === "uncertain"
                        }
                      />
                    </div>
                    {sideNode}
                  </>
                ) : null}
                <ServerResourcesAdvice
                  state={serverResources.state}
                  onOpen={() => openServerPlace("/server")}
                />
                {/* Kept mounted under the question, so a draft or an upload
                    under way carries on once it is answered. */}
                <div
                  className="ah-composer-hold"
                  hidden={
                    view === "opened" && (!!permission.open || writingAnswer)
                  }
                  onFocusCapture={(event) => {
                    if (
                      event.target instanceof HTMLTextAreaElement &&
                      event.target.dataset.testid === "message-input"
                    )
                      parkedComposerFocus.current = event.target;
                  }}
                >
                  <DraftComposer
                    readPrompt={loadedPrompts(entries)}
                    {...composer}
                    parked={writingAnswer}
                    attachmentGuide={attachmentGuide.guide}
                    attachmentGuideEnabled={!!showId}
                    attachmentGuideHidden={!!permission.open}
                    sideAsking={sideAsking}
                    availability={
                      sideAsking
                        ? sideDraftBlocked
                          ? { state: "disabled", reason: sideDraftBlocked }
                          : { state: "enabled" }
                        : composer.availability
                    }
                    source={draftSource}
                    sendWhenReady={
                      !sideAsking &&
                      !creating &&
                      !replyNow?.question &&
                      sendWhenReady
                    }
                    outboxAccepts={!sideAsking && !creating && outboxAccepts}
                    getWaiting={
                      !creating && waiting && refusedHere
                        ? (draft) =>
                            waitingLine(
                              waiting.provider,
                              draft !== waiting.text,
                            )
                        : undefined
                    }
                    fieldQuote={
                      sideAsking ? (
                        <SideAnswerHint
                          blockedReason={sideDraftBlocked}
                          onCancel={() => setSideAsking(false)}
                        />
                      ) : (
                        (linkMark ??
                        (view === "opened" && controlled && replyNow ? (
                          <ComposerQuote
                            excerpt={replyNow.excerpt}
                            offer={replyNow.offer}
                            time={replyNow.time}
                            heading={
                              replyNow.question
                                ? questionText.replying
                                : undefined
                            }
                            onJump={() =>
                              jumpToReply(replyNow.agent, replyNow.key)
                            }
                            onRemove={() => setReplyTarget(undefined)}
                          />
                        ) : undefined))
                      )
                    }
                    beforeField={
                      (view === "opened" && controlled) ||
                      (view === "loading" && localHandoff) ? (
                        <>
                          {linkNotices}
                          {sharedHeld?.length ? (
                            <div className="ah-mp-queue">
                              {sharedHeld.map((message) => (
                                <QueuedParticipantMessage
                                  key={message.message_id}
                                  message={message}
                                />
                              ))}
                            </div>
                          ) : null}
                          {id && csrf && controlled ? (
                            <HandoffCard
                              key={id}
                              id={id}
                              csrf={csrf}
                              offer={handoff.offer}
                              workerAttention={
                                !busy && !statusStale && !serverUnavailable
                                  ? recoverySnapshot?.agents.find(
                                      (agent) => agent.agent_id === id,
                                    )?.worker_attention
                                  : undefined
                              }
                              recheck={handoff.recheck}
                              disabled={
                                !!busy || statusStale || serverUnavailable
                              }
                              onStarting={setStartingHandoff}
                              onStarted={(successor, successorTitle) => {
                                if (viewId.current !== id) return;
                                const { text } = splitAttachments(draftNow());
                                const field = parkedComposerFocus.current;
                                const key = `nah:${identity}:draft:${successor}`;
                                // Leave the original draft and uploads in place.
                                // Copy only text, and never send it in the opening.
                                try {
                                  if (
                                    text &&
                                    !attachmentsIn(text).length &&
                                    !sessionStorage.getItem(key)
                                  ) {
                                    sessionStorage.setItem(key, text);
                                  }
                                } catch {
                                  // A storage error does not undo a successful start.
                                }
                                rememberHandoff({
                                  from: id,
                                  to: successor,
                                  title: successorTitle,
                                  identity,
                                  csrf,
                                  questions: archive?.open_questions,
                                  workers: spinoffs?.data?.runs,
                                  selection:
                                    field === document.activeElement &&
                                    field?.value === text
                                      ? {
                                          text,
                                          start: field.selectionStart,
                                          end: field.selectionEnd,
                                        }
                                      : undefined,
                                });
                                inheritPanel?.(successor);
                                onHandoffStarted?.();
                                navigate(
                                  `/workspaces/${workspace.workspace_id}?conversation=${successor}`,
                                );
                              }}
                            />
                          ) : null}
                          <BackgroundStrip
                            // Keep the cold-open reservation but don't shrink
                            // a retained chat just because a worker read starts.
                            reserveWorkerRow={
                              hasKnownWorkers(archive) ||
                              (!retainedOnMount &&
                                !createdInView.current &&
                                !startedEmpty.current)
                            }
                            agentIdle={
                              presentation.activity === "waiting_background" ||
                              presentation.activity === "waiting"
                            }
                            piNotRunning={bridgeExpected}
                            predecessorRuns={carriedRuns}
                            ask={workerAsk}
                            assets={
                              archive?.wakes?.length ? (
                                <>
                                  {assets}
                                  <WakeDock
                                    key={id}
                                    agent={archive}
                                    csrf={csrf}
                                  />
                                </>
                              ) : (
                                assets
                              )
                            }
                          />
                          {id ? (
                            <DraftWaitingDock
                              source={draftSource}
                              next={nextWaiting}
                              agentId={id}
                              open={waitingWindow.open}
                              reserve={waitingWindow.reserved}
                            />
                          ) : null}
                          {permission.open || writingAnswer
                            ? null
                            : questionsNotice}
                          {permission.open ? null : sideBefore}
                        </>
                      ) : (
                        linkNotices
                      )
                    }
                  />
                </div>
                {writingAnswer && !permission.open && (
                  <div className="ah-question-parked">
                    {questionsNotice}
                    <ControlButton
                      variant="quiet"
                      size="row"
                      data-testid="open-question-return-to-message"
                      ref={parkedComposer}
                      onPress={returnToMessage}
                    >
                      <Icon name="message" /> {questionText.writeMessage}
                    </ControlButton>
                  </div>
                )}
              </>
            ) : null}
          </div>
          {view === "opened" ? shell.panel : null}
          {(view === "opened" || (view === "loading" && localHandoff)) &&
          questionsSlot?.host
            ? createPortal(
                <OpenQuestionsList
                  key={questionDraftScope}
                  questions={displayedQuestions}
                  selected={selectedQuestion}
                  onSelect={selectQuestion}
                  writing={{
                    // Writing uses the account's tools. A conversation status
                    // read gates sending, not recording or attaching a draft.
                    csrf: !offline && !permission.open ? csrf : undefined,
                    speech,
                    sources: !offline ? composerSources : undefined,
                  }}
                  hasDraftFor={(pageId) => {
                    const entryKey = pageId.slice("agent:".length);
                    return !!(
                      draftsHere.get(entryKey)?.trim() ||
                      draftsHere.get(clarificationDraftKey(entryKey))?.trim()
                    );
                  }}
                />,
                questionsSlot.host,
              )
            : null}
        </ConversationFrame>
      )}
      {activeReview && id ? (
        <LineReview
          key={draftSource.key}
          turn={activeReview}
          container={section}
          draftKey={`${draftSource.key}:line-review`}
          workspace={workspace.workspace_id}
          revision={historyRevision}
          blocked={reviewSendBlocked}
          onClose={() => setReviewTurn(undefined)}
          onSend={(text, handoff) => {
            if (reviewSendBlocked) return;
            void submit(text, true, undefined, undefined, () => {
              dismissRecap();
              rest.onSend();
              handoff();
            });
          }}
        />
      ) : null}
      {!id ? notices : null}
    </section>
  );
}
