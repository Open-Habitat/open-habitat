# app/App.tsx

Generated from web/src/app/App.tsx; do not edit.

```tsx
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  type Location,
  Navigate,
  type NavigateProps,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router";
import {
  AccountLogoutDialog,
  AccountSettings,
  AppShell,
  ConnectionBanner,
} from "../components";
import { accountLabel } from "../components/Account";
import { ArchiveNotice } from "../components/ArchiveNotice";
import { ArchiveProcessDialog } from "../components/ArchiveProcessDialog";
import { altKey } from "../components/altKey";
import { LinkRow } from "../components/ControlElements";
import {
  LinkMissingWorkspace,
  LinkSignInNotice,
} from "../components/ConversationLink";
import { ExplainMode } from "../components/ExplainMode";
import type { HomeConversation } from "../components/HomeWorkspaces";
import { Landing } from "../components/Landing";
import { LoginErrorNotice } from "../components/LoginCard";
import { refused } from "../components/ModelPicker";
import { OnboardingRoute, signInStep } from "../components/OnboardingFrame";
import { OrdinaryExplanations } from "../components/OrdinaryExplanations";
import { PageNotice } from "../components/PageNotice";
import type { ReturnConversation } from "../components/ReturnView";
import type { SectionChoice } from "../components/SectionFilter";
import { StreamAnnouncer, ToastRegion } from "../components/Status";
import { StatusBell } from "../components/StatusBell";
import {
  UpgradeBanner,
  type UpgradeSchedule,
} from "../components/UpgradeNotice";
import { workspaceSubscriptionReason } from "../components/WorkspaceSubscriptions";
import { setPersonalLanguage, textNow, useLanguage, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { agentNoteText } from "../text/agentNote";
import { agentResourcesText } from "../text/agentResources";
import { appText } from "../text/app";
import { archiveNoticeText } from "../text/archiveNotice";
import { askAdminText } from "../text/askAdmin";
import { conversationLinkText } from "../text/conversationLink";
import { heldMessagesText } from "../text/heldMessages";
import { multiplayerText } from "../text/multiplayer";
import { namingText } from "../text/naming";
import { navigationText } from "../text/navigation";
import { newConversationText } from "../text/newConversation";
import { newShellText } from "../text/newShell";
import { schedulesText } from "../text/schedules";
import { serverResourcesText } from "../text/serverResources";
import { sharesText } from "../text/shares";
import { signInText } from "../text/signIn";
import { statusText } from "../text/status";
import { AccountProfileOnboarding } from "./AccountProfileOnboarding";
import { AdaptiveRailPlaces } from "./AdaptiveRailPlaces";
import { AdminConfirmation } from "./AdminConfirmation";
import { AgentResourcesPage } from "./AgentResourcesPage";
import { AISignInProvider, ClaudeRenewedNotice } from "./AISignIn";
import { AntigravityConversation } from "./AntigravityConversation";
import {
  adoptLanguage,
  chooseQuietSort,
  chooseQuietWorkspace,
  chooseSectionWorkspace,
  currentSoundPreferences,
  moveWorkspaceSound,
  type QuietSort,
  type RailSection,
  useConfirmedPreferences,
} from "./accountPreferences";
import { useActiveDeviceReports } from "./activeDevice";
import { agentTitle } from "./agentTitle";
import { acpFeature, acpHref, acpRoute } from "./antigravity";
import {
  type ArchiveParticipantInstance,
  type ArchiveProcessInstance,
  type ArchiveProcessStop,
  type ArchiveWorkerInstance,
  type ArchiveWorkerStop,
  archiveProcessRefusal,
  archiveStoppedNotice,
  readArchiveRefusalDetails,
  workersSkippedNotice,
} from "./archiveProcesses";
import {
  arrivalFor,
  conversationAt,
  markArrivalOpened,
  nextWaitingAfterArchive,
  rememberConversation,
} from "./arrival";
import { useAttentionSound } from "./attentionSound";
import { BrowserConversation } from "./BrowserConversation";
import type { LeaveSave } from "./BrowserDocument";
import {
  bundleDiagnostic,
  checkBundle,
  reloadForNewBundle,
  watchBundle,
} from "./bundleRelease";
import { CloneJobs } from "./cloneJobs";
import type { StartGoal } from "./composerReads";
import { useConnectionNotice } from "./connectionNotice";
import { ConversationJournal } from "./conversationJournal";
import {
  conversationLinkAt,
  findLinkWorkspace,
  forgetConversationLink,
  isLinkRoute,
  keepConversationLinkForSignIn,
  type LinkArrival,
  type LinkMessage,
  linkWorkspaceName,
  releaseHeldLinks,
  setLinkArrival,
} from "./conversationLink";
import { conversationName } from "./conversationName";
import { ConversationStore } from "./conversationStore";
import {
  canRecheckCreation,
  createTracked,
  list as listConversations,
  readArchiveResult,
  readCloseResult,
  readConversationName,
  readTurnMarkResult,
  renameConversation,
  type Session,
  sendArchive,
  sendCloseEmpty,
  sendConversationName,
  sendTurnMark,
  worktreeNameFrom,
} from "./conversations";
import { useCreationDiagnostic } from "./creationDiagnostic";
import { DefaultModelUpdateBanner } from "./DefaultModelUpdateBanner";
import { EditorSaveNotice } from "./EditorSaveNotice";
import { conversationLocation } from "./editorRoute";
import { FallbackAccount } from "./FallbackAccount";
import {
  adoptCreation,
  clearPendingCreations,
  creationKeys,
  discardRefusedCreation,
  FirstMessageStorageError,
  flushFirstMessages,
  needsCreationRecovery,
  type ReturnedDraft,
  recoveredCreationDraft,
  recoverPendingCreations,
  releasePendingCreation,
  rememberPendingCreation,
  returnPendingCreation,
  settleCreationCheck,
} from "./firstMessages";
import { pendingFirstRoute } from "./firstRoute";
import { GitHubConnectionNotice } from "./GitHubConnectionNotice";
import { GitHubOnboarding } from "./GitHubOnboarding";
import { GitHubRenewal } from "./GitHubRenewal";
import { GuestArrival } from "./GuestArrival";
import {
  concerns,
  githubFault,
  githubOrgFault,
  githubProgress,
  markReconnect,
  takeReturnRoute,
  useGitHubRecovery,
} from "./githubConnection";
import {
  adoptGuide,
  creationGuideOwner,
  goalConversationName,
  guideOwner,
  prepareField,
  readGuide,
  setGuide,
} from "./goalGuide";
import {
  HelperRestoreContext,
  useArchiveHelperRead,
} from "./HelperArchiveFlow";
import { HistoryView } from "./HistoryView";
import { helpersArchiveDetail } from "./helpersArchive";
import {
  archiveKey,
  closeKey,
  conversationNameKey,
  overlaid,
  parseKey,
  renameKey,
  turnMarkKey,
  visibilityKey,
} from "./hostOverlay";
import type { ApprovalHandoverResult, Level } from "./integrations";
import { AccountWithSharingProvider } from "./internalShares";
import { SiteLoginCard } from "./LocalSignIn";
import { useLanding } from "./landing";
import { type LandingFailure, useLandingRetry } from "./landingRetry";
import { forgetIdentity, lastSeenIdentity, rememberIdentity } from "./lastSeen";
import {
  LoadDiagnostic,
  type LoadRead,
  LoadReadError,
  observeLoadRead,
} from "./loadDiagnostic";
import { useLocalGitHubObservation } from "./localGitHubObservation";
import { ModelListSaveBanner } from "./ModelListSaveBanner";
import {
  MutationLayer,
  mutationFetch,
  refusalReason,
  useMutationLayer,
  WriteRefused,
} from "./mutations";
import { NewConversationModelDialog } from "./NewConversationModelDialog";
import { NewConversationTools } from "./NewConversationTools";
import { NewWorkspacePage } from "./NewWorkspacePage";
import { nameRefusal } from "./namingRefusal";
import { useNewShellNoticeItems } from "./newShellNotices";
import { useNewWorkspaceIds } from "./newWorkspaceMarks";
import { OfflineWork } from "./OfflineWork";
import { readSiteOnboarding } from "./onboardingConfig";
import { clearOutboxes } from "./outbox";
import type { Creation } from "./PendingConversation";
import { type Choice, loadPiModels, PiModelSelector } from "./PiModelSelector";
import { PiModelsProvider } from "./PiModels";
import type { PiOnboardingSignIn } from "./PiOnboarding";
import {
  type AccountProfile,
  accountSession,
  piStatus,
  sessionCSRF,
} from "./pi";
import {
  isPlace,
  placeBackground,
  usePlaceEscape,
  usePlaceNavigation,
} from "./placeNavigation";
import { OnboardingOffer, SharedBeforeOnboarding } from "./ReadingWithoutAI";
import { opensWithoutAI } from "./readingRoute";
import { readUntilAnswered } from "./readRetry";
import { reconnectDiagnostic, reconnectFetch } from "./reconnectDiagnostic";
import { WorkspaceNames } from "./ScheduleLines";
import { SchedulesPage } from "./SchedulesPage";
import {
  observeBrowserTool,
  ServerBrowserKeeper,
  ServerBrowserRowMarks,
} from "./ServerBrowser";
import {
  ServerResourcesPage,
  ServerResourcesProvider,
} from "./ServerResources";
import { SharedPage, SharedWithYouRail } from "./SharedConversation";
import { SharesPage } from "./SharesPage";
import { SiteAPICapNotice } from "./SiteAPIOwnUse";
import { SiteTextOnboarding } from "./SiteText";
import { SwitcherHost } from "./SwitcherHost";
import { resetSchedules } from "./schedules";
import { openWaitingBrowser } from "./serverBrowser";
import { clearReleaseQuiet } from "./serverRelease";
import {
  isSettingsRoute,
  settingsHref,
  settingsSection,
} from "./settingsRoute";
import { safeRoute, sharedRoute, signInReturn } from "./signInReturn";
import type { SiteTextView } from "./siteText";
import {
  browserOwned,
  isListedWorkspace,
  placeWorkspace,
  readSnapshot,
  sourceState,
  type Workspace,
  worktreeMerged,
} from "./snapshot";
import { NoteStartError, noteStarter } from "./startNoteConversation";
import { StatusSource } from "./statusItems";
import {
  authenticated,
  authenticationRequired,
  clearIdentity,
  hostChanged,
  loading,
  piRequired,
  type RootState,
  stale,
  streamOpen,
  unavailable,
} from "./store";
import { TrashNotice } from "./TrashNotice";
import { onTransportFailure } from "./transportFailure";
import { draftModelKey, writeDraftModelChoice } from "./useDraftModelChoice";
import { useWorkspaceQuickChoices } from "./useWorkspaceQuickChoices";
import { ViewHost } from "./ViewHost";
import { resetViewLinks } from "./viewLinks";
import type { DeletionOutcome } from "./WorkspaceDeletion";
import { WorkspaceEditor } from "./WorkspaceEditor";
import { WorkspacePage } from "./WorkspacePage";
import { useRailNow, useServer, WorkspaceRailView } from "./WorkspaceRailView";
import { WorkspaceArchiveLink, WorkspacesPage } from "./WorkspacesPage";
import { pendingWakeModels, wakesArchiveDetail } from "./wakesArchive";
import { markArrivalOpen } from "./windowUse";
import { WorkerAttentionNotice } from "./workerAttention";
import { workspaceIcons } from "./workspaceIcons";
import {
  allPlaceWorkspaces,
  guessQuickChoices,
  type PlaceWhy,
  quickIds,
  resolvePlace,
} from "./workspaceQuickChoicesState";
import { choiceForWorkspace } from "./workspaceSubscriptions";
import {
  readWorkspaceResult,
  sendWorkspace,
  workspaceChange,
} from "./workspaceWrites";

const CatalogPreview =
  import.meta.env.VITE_ENABLE_TEST_FIXTURES === "true"
    ? lazy(() => import("../test/CatalogPreview"))
    : null;

/** A redirect of the view under Settings waits until Settings closes, so
 * work that finishes meanwhile does not take the person out of Settings. */
function Redirect({ held, ...props }: NavigateProps & { held: boolean }) {
  return held ? null : <Navigate {...props} />;
}
/** Destination workspaces' earlier unfinished drafts, kept aside when the
 * text carried from another workspace takes their place. */
const keptDraftKey = (identity: string, workspaceId: string) =>
  `nah:${identity}:draft:new:${workspaceId}:kept`;
const readKeptDrafts = (identity: string, workspaceId: string): string[] => {
  const raw = sessionStorage.getItem(keptDraftKey(identity, workspaceId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed))
      return parsed.filter(
        (value): value is string => typeof value === "string" && !!value.trim(),
      );
  } catch {
    /* The earlier single-draft format was plain text. */
  }
  return raw.trim() ? [raw] : [];
};
const writeKeptDrafts = (
  identity: string,
  workspaceId: string,
  drafts: string[],
) => {
  const key = keptDraftKey(identity, workspaceId);
  if (drafts.length) sessionStorage.setItem(key, JSON.stringify(drafts));
  else sessionStorage.removeItem(key);
};
/** The path of the view the person is in; Settings lies over a view. */
const viewUnderSettings = (
  route: Pick<Location, "pathname">,
  outside: Location | undefined,
) =>
  isSettingsRoute(route.pathname)
    ? (outside?.pathname ?? route.pathname)
    : route.pathname;
// Two reads that run side by side. A 401 from either wins over the other's
// failure; otherwise either failure fails both.
type SnapshotFailure =
  | "network"
  | "status"
  | "invalid"
  | "session"
  | "timeout"
  | "other";
// A snapshot read that has not finished by then is on a dead connection;
// with one read at a time it would hold back every later one. The first load
// also waits for Pi's status, so it gets the gateway's own finite ceiling.
const snapshotReadTimeout = 20000;
const firstLoadTimeout = 60000;
/** A closed class for the diagnostic; the error text itself is never logged. */
function snapshotFailure(error: unknown): SnapshotFailure {
  if (error instanceof LoadReadError && error.cause !== undefined)
    return snapshotFailure(error.cause);
  if (!(error instanceof Error)) return "other";
  if (error.message === "invalid session") return "session";
  if (
    error instanceof SyntaxError ||
    /^(invalid|oversize|missing) snapshot/.test(error.message)
  )
    return "invalid";
  // fetch rejects with a TypeError when the request never got a response;
  // a TypeError from our own code is not a network failure.
  if (
    error instanceof TypeError &&
    /fetch|load failed|network/i.test(error.message)
  )
    return "network";
  return "other";
}
async function bothReads<A, B>(
  a: Promise<A>,
  b: Promise<B>,
  aLogin: (value: A) => boolean,
  bLogin: (value: B) => boolean,
): Promise<[A, B] | "login"> {
  const [x, y] = await Promise.allSettled([a, b]);
  if (
    (x.status === "fulfilled" && aLogin(x.value)) ||
    (y.status === "fulfilled" && bLogin(y.value))
  )
    return "login";
  if (x.status === "rejected") throw x.reason;
  if (y.status === "rejected") throw y.reason;
  return [x.value, y.value];
}
// The placeholder place for the new shell's first message when no workspace
// exists yet: the conversation is real only once muistiinpanot is created.
const firstWorkspace = {
  workspace_id: "muistiinpanot",
  name: "muistiinpanot",
  display_name: "muistiinpanot",
  path: "",
  kind: "directory",
  visibility: "visible",
  mutation_state: "allowed",
  presence: "present",
  facts: [],
} as Workspace;

export function App() {
  const dispatch = useDispatch();
  useEffect(watchBundle, []);
  const navigate = useNavigate();
  const syntheticDemo = import.meta.env.VITE_SYNTHETIC_DEMO === "true";
  // The router's location. Settings opened from inside the app lies over the
  // view it was opened from, which stays mounted under it at its own location
  // (`location` below), so closing Settings brings that view back as it was:
  // its conversation, editor and panels, without a remount.
  const route = useLocation();
  const traversingHistory = useNavigationType() === "POP";
  const outside = useRef<Location | undefined>(undefined);
  if (!isSettingsRoute(route.pathname) && route.pathname !== "/administration")
    outside.current = route;
  // A write can finish before React has rendered the new address. Scope the
  // reply to the address bar, not to the render that started the write.
  // Settings lies over the view without changing it, so a pending archive
  // result still belongs to the view under it.
  const currentView = () => {
    const visible = outside.current;
    const under = isSettingsRoute(window.location.pathname)
      ? ((visible && placeBackground(visible)) ?? visible)
      : isPlace(window.location.pathname)
        ? ((visible && placeBackground(visible)) ?? visible)
        : undefined;
    return under
      ? `${under.pathname}${under.search}`
      : `${window.location.pathname}${window.location.search}`;
  };
  const defaultSettingsOpen = isSettingsRoute(route.pathname);
  const piSignInOpen = new URLSearchParams(route.search).has("pi_sign_in");
  const {
    phase: hostPhase,
    snapshot: hostSnapshot,
    changes: hostChanges,
  } = useSelector((s: RootState) => s.connection);
  // A person without a usable AI account of their own still opens what
  // others shared with them. The snapshot then stands behind those views,
  // and every other view is onboarding, there and back without a new load.
  const [aiGap, setAiGap] = useState<"missing" | "unconfirmed">();
  const [siteTextFirst, setSiteTextFirst] = useState<SiteTextView>();
  const reading = opensWithoutAI(viewUnderSettings(route, outside.current));
  const phase =
    aiGap &&
    !reading &&
    (hostPhase === "authenticated" || hostPhase === "stale")
      ? "pi_required"
      : hostPhase;
  // Every text below follows the language; reading it here rerenders the
  // frame when it changes.
  const language = useLanguage();
  const t = {
    app: appText[language],
    signIn: signInText[language],
    newShellFirst: newShellText[language].first,
  };
  const resourcesTitle = agentResourcesText[language];
  const serverResourcesTitle = serverResourcesText[language];
  // Signed out, the language is the server default's and the browser's;
  // signed in, AccountPreferencesProvider names the person's.
  useEffect(() => {
    if (phase === "authentication_required") setPersonalLanguage(undefined);
  }, [phase]);
  const landing = useLanding(
    phase === "loading"
      ? "loading"
      : phase === "daemon_unavailable"
        ? "failed"
        : "off",
  );
  // A Pi sign-in started from Settings takes the page itself, as it does
  // elsewhere; a deep link has no view under it and closes to the home view.
  const settingsBackdrop = (target: Location) =>
    isSettingsRoute(target.pathname) &&
    settingsSection(target.pathname) !== undefined &&
    !new URLSearchParams(target.search).has("pi_sign_in") &&
    (phase === "authenticated" || phase === "stale") &&
    !landing.show
      ? outside.current
      : undefined;
  const settingsOver = settingsBackdrop(route);
  const visibleRoute = settingsOver ?? route;
  const placeOver =
    (phase === "authenticated" || phase === "stale") &&
    !landing.show &&
    !piSignInOpen
      ? placeBackground(visibleRoute)
      : undefined;
  const location = placeOver ?? visibleRoute;
  const [refreshKey, setRefreshKey] = useState(0);
  const [snapshotObservation, setSnapshotObservation] = useState<{
    id?: string;
    startedAt: number;
  }>();
  const [piCheckFailed, setPiCheckFailed] = useState(false);
  const [landingFailure, setLandingFailure] =
    useState<LandingFailure>("network");
  const [landingAttempting, setLandingAttempting] = useState(false);
  // Daemon catalog distinguishes browser-started Pi sessions from read-only
  // terminal history; it is not a cookie-scoped conversation lease.
  const [daemonSessions, setDaemonSessions] = useState<Session[]>([]);
  const currentSessions = useRef(daemonSessions);
  currentSessions.current = daemonSessions;
  const [csrf, setCSRF] = useState<string>();
  // The session names the person even when the snapshot cannot be read yet
  // (no AI account), so their confirmed preferences still decide the shell.
  const [sessionIdentity, setSessionIdentity] = useState<string>();
  // First load only. A successful onboarding attempt has already checked Pi.
  const piChecked = useRef(false);
  // The site's text was read and has nothing for this person to acknowledge.
  const siteTextClear = useRef(false);
  // The cookie is HttpOnly. Its session-bound CSRF is the browser's observable
  // fence across a logout/login in another tab, including while Pi is missing.
  const sessionBinding = useRef<string | undefined>(undefined);
  // The person's language, asked for once per session beside the first
  // reads. The first account data waits for it, but not for long: a slow
  // answer changes the language when it comes, as any later change does.
  const personLanguage = useRef<
    { csrf: string; adopted: Promise<unknown> } | undefined
  >(undefined);
  const identityMismatches = useRef(0);
  // Set when the pending-creation recovery navigates; arrival on / must not override it.
  const recoveredArrival = useRef(false);
  const loadDiagnostic = useRef(new LoadDiagnostic());
  // Consecutive snapshot refreshes that failed while the event stream stayed
  // open, and the timer of the next quiet retry.
  const quietRetry = useRef<{ timer?: number; failures: number }>({
    failures: 0,
  });
  const [collapsed, setCollapsed] = useState(false);
  // Beside an open editor the rail is compact unless the person widens it for
  // this editor session; the account menu stays in the rail either way.
  const [editorShown, setEditorShown] = useState(false);
  const [railBesideEditor, setRailBesideEditor] = useState(false);
  const showEditor = useCallback((shown: boolean) => {
    setEditorShown(shown);
    if (!shown) setRailBesideEditor(false);
  }, []);
  const [mobileLayout, setMobileLayout] = useState(
    () => window.matchMedia?.("(max-width: 800px)").matches ?? false,
  );
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 800px)");
    if (!query) return;
    const change = () => setMobileLayout(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  // Palvelin gives the machine page the room at <=1100 px, as the chosen
  // prototype does; the rail toggle still lets the person widen it back.
  const [narrowServer, setNarrowServer] = useState(
    () => window.matchMedia?.("(max-width: 1100px)").matches ?? false,
  );
  const [serverRailWidened, setServerRailWidened] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 1100px)");
    if (!query) return;
    const change = () => setNarrowServer(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  const serverRailNarrow =
    visibleRoute.pathname === "/server" && narrowServer && !mobileLayout;
  const railCompact =
    (editorShown ? !railBesideEditor : collapsed) ||
    (serverRailNarrow && !serverRailWidened);
  const [logoutError, setLogoutError] = useState(false);
  const archiveFocusPending = useRef<string | undefined>(undefined);
  // Leaving the editor saved its text: the notice offers Kumoa to the person
  // and session that saved it, and to no one after them.
  const [editorSave, setEditorSave] = useState<
    LeaveSave & { id: number; identity?: string; csrf?: string }
  >();
  const editorSaveId = useRef(0);
  const [archiveNotice, setArchiveNotice] = useState<{
    id: string;
    /** Which archive this notice is for: a conversation archived again has
     * a newer one, and an undo of the older must leave it alone. */
    seq: number;
    title: string;
    route: string;
    scopeRoute: string;
    placement?: "foot";
    problem?: string;
    /** The problem already says the outcome in its own words. */
    problemOnly?: boolean;
    /** What the refused change asked for: once the host shows it (a handoff
     * archived the source after all), the problem is no longer true. */
    wanted?: "archived" | "active";
    /** What went with it: its scheduled wakes and named helpers. */
    detail?: string;
    /** The background processes this archive stopped, and whose Restore
     * does not start them again. */
    stoppedProcesses?: ArchiveProcessInstance[];
    /** The Taskfleet workers this archive stopped, by title. */
    stoppedWorkers?: ArchiveWorkerInstance[];
    /** The people whose access or pending invitation this archive ended. */
    sharingEnded?: ArchiveParticipantInstance[];
    /** The archive was told to stop no worker because their state was unread. */
    workersSkipped?: boolean;
    /** The scheduled-wake part of detail, kept when worker facts replace it. */
    wakeDetail?: string;
    /** The helper read behind the archive has not answered yet. */
    reading?: boolean;
    /** Palauta was pressed and the host has not yet said it is done. */
    restoring?: boolean;
    /** Palauta was pressed at least once. */
    undone?: boolean;
  }>();
  const noticeSeq = useRef(0);
  const [archiveQuestion, setArchiveQuestion] = useState<{
    agent: Agent;
    origin: "conversation" | "home" | "rail" | "foot";
    processes: ArchiveProcessInstance[];
    workers: ArchiveWorkerInstance[];
    participants: ArchiveParticipantInstance[];
    unreadableWorkers?: boolean;
    skipWorkers?: boolean;
    fromRoute: string;
    onLeave?: () => void;
  }>();
  // The route a confirmed restore is taking the person back to. A newer
  // archive cancels that return even while the router is still rendering it.
  const restoreReturn = useRef<{ from: string; route: string } | undefined>(
    undefined,
  );
  const archiveText = useText(archiveNoticeText);
  useLayoutEffect(() => {
    const pending = restoreReturn.current;
    if (!pending) return;
    if (`${location.pathname}${location.search}` !== pending.from)
      restoreReturn.current = undefined;
  }, [location.pathname, location.search]);
  // An undo offer travels with the person into the next view's top bar until
  // it expires; a refusal belongs to the view it was raised in, and leaving
  // that view clears it.
  useEffect(() => {
    const route = `${location.pathname}${location.search}`;
    setArchiveNotice((notice) =>
      !notice?.problem || notice.scopeRoute === route ? notice : undefined,
    );
  }, [location.pathname, location.search]);
  const [trashOutcome, setTrashOutcome] = useState<DeletionOutcome>();
  const [railStartError, setRailStartError] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteProblem, setNoteProblem] = useState("");
  const [noteRequest, setNoteRequest] = useState<{
    instruction: string;
    identity?: string;
    /** A session change drops this even before the first snapshot names anyone. */
    generation: number;
    until: number;
  }>();
  const [creationViews, setCreationViews] = useState<
    Record<
      string,
      {
        problem?: string;
        refused?: boolean;
        refusedAttempt?: string;
        route?: "new" | "new-worktree";
        /** The new shell's empty field: nothing is created until the first message. */
        deferred?: boolean;
        session?: Session;
        rechecked?: boolean;
        retryBinding?: boolean;
        openingTarget?: Creation["openingTarget"];
        /** Refused at the limit on conversations working at once, and how
         * many times the person has tried again since. */
        capacity?: boolean;
        tries?: number;
      }
    >
  >({});
  // The workspace whose new-conversation view is dictating. The created
  // conversation waits until the dictation ends, as a swap would end it
  // and lose what was being said.
  const [creationDictating, setCreationDictating] = useState<string>();
  // The view each workspace's new conversation is shown in, and the view a
  // conversation created there keeps (BrowserConversation's viewKey).
  const creationViewKeys = useRef<Record<string, string>>({});
  const createdViews = useRef(new Map<string, string>());
  // Where the person actually is: work that finishes later must not pull
  // them out of Settings.
  const currentRoute = useRef(route);
  currentRoute.current = route;
  const [newChoiceWorkspace, setNewChoiceWorkspace] = useState<string>();
  const [newPlaceFrom, setNewPlaceFrom] = useState<{
    to: string;
    from: string;
  }>();
  const [newPlaceBack, setNewPlaceBack] = useState<{
    href: string;
    name: string;
  }>();
  const [newPlaceWhy, setNewPlaceWhy] = useState<PlaceWhy | undefined>("usual");
  const [resumedWs, setResumedWs] = useState<string>();
  const [keptDrafts, setKeptDrafts] = useState<Record<string, string[]>>({});
  const [defaultRefresh, setDefaultRefresh] = useState(0);
  const [createPending, setCreatePending] = useState<Set<string>>(new Set());
  const [defaultStart, setDefaultStart] = useState<{
    identity: string;
    blocked: boolean;
    unavailable: boolean;
  }>();
  const [defaultReadFailed, setDefaultReadFailed] = useState(false);
  const railStarting = useRef(new Set<string>());
  const [logoutPrompt, setLogoutPrompt] = useState(false);
  const [settingsFromMenu, setSettingsFromMenu] = useState(false);
  const returningFromSettings = useRef(false);
  useEffect(() => {
    if (visibleRoute.pathname !== "/server") setServerRailWidened(false);
  }, [visibleRoute.pathname]);
  useEffect(() => {
    if (!isSettingsRoute(route.pathname) && returningFromSettings.current) {
      // Closing a deep-linked Settings page returns through arrival. Wait for
      // its destination so the route's own entry focus cannot steal this one.
      if (
        route.pathname === "/" &&
        !aiGap &&
        (phase === "authenticated" || phase === "stale")
      )
        return;
      returningFromSettings.current = false;
      // Onboarding focuses its newly mounted heading in an effect; return focus afterwards.
      requestAnimationFrame(() => {
        (window.matchMedia("(max-width: 800px)").matches
          ? (document.querySelector<HTMLElement>(
              `[aria-label='${textNow(navigationText).openNavigation}']`,
            ) ??
            document.querySelector<HTMLElement>(
              "[data-account-controls] button",
            ))
          : document.querySelector<HTMLElement>(
              "[data-account-controls] button",
            )
        )?.focus();
      });
    }
  }, [route.pathname, aiGap, phase]);
  const [profile, setProfile] = useState<AccountProfile>();
  const [signInProvider, setSignInProvider] = useState<
    "github" | "local" | "oidc"
  >();
  const [profileSkipped, setProfileSkipped] = useState(false);
  const identity = hostSnapshot?.identity.web_identity_id ?? sessionIdentity;
  const server = useServer(
    location.pathname,
    hostSnapshot ? identity : undefined,
  );
  const serverTitle = server?.name || "Open Habitat";
  useLayoutEffect(() => {
    document.title = serverTitle;
  }, [serverTitle]);
  const confirmedPreferences = useConfirmedPreferences(identity, csrf);
  const shellHome = "/";
  const navigatePlace = usePlaceNavigation(settingsBackdrop, shellHome);
  usePlaceEscape(
    !settingsOver && (phase === "authenticated" || phase === "stale"),
    shellHome,
  );
  const [abandonedStop, setAbandonedStop] = useState<string>();
  useEffect(() => {
    if (!abandonedStop) return;
    const timer = window.setTimeout(() => setAbandonedStop(undefined), 6000);
    return () => window.clearTimeout(timer);
  }, [abandonedStop]);
  // Whom a page opened without a connection may show the unsent writing of.
  useEffect(() => {
    if (identity && (phase === "authenticated" || phase === "stale"))
      rememberIdentity(identity);
  }, [identity, phase]);
  const readArchiveHelpers = useArchiveHelperRead(csrf);
  const [helperRestores, setHelperRestores] = useState<{
    binding?: string;
    ids: ReadonlySet<string>;
  }>({ ids: new Set() });
  const conversationStore = useMemo(
    () => (identity ? new ConversationStore(identity) : undefined),
    [identity],
  );
  useEffect(() => {
    if (hostSnapshot) conversationStore?.applySnapshot(hostSnapshot);
  }, [conversationStore, hostSnapshot]);
  useEffect(() => {
    if (conversationStore && csrf) conversationStore.attachReadPositions(csrf);
  }, [conversationStore, csrf]);
  // This person's clone jobs, as the daemon keeps them (ADR 0024): read for
  // the rail block, the clone page and onboarding, followed while one runs.
  // Bound to the session rather than the snapshot's identity, so the clones
  // onboarding queues before any snapshot exists carry on into the workspace
  // view; a new login is a new binding and a new store.
  const refreshRef = useRef<() => void>(() => {});
  const cloneOwner = csrf ?? identity;
  const cloneJobs = useMemo(
    () =>
      cloneOwner ? new CloneJobs(() => refreshRef.current(), csrf) : undefined,
    [cloneOwner, csrf],
  );
  useEffect(() => {
    void cloneJobs?.refresh();
    return () => cloneJobs?.dispose();
  }, [cloneJobs]);
  // Unconfirmed commands of this person (ADR 0023): presented over the host
  // snapshot, never kept beyond confirmation, failure or this identity.
  const mutations = useMemo(
    () => (identity ? new MutationLayer() : undefined),
    [identity],
  );
  // A new identity drops every command of the previous one.
  const previousMutations = useRef<MutationLayer | undefined>(undefined);
  useLayoutEffect(() => {
    if (previousMutations.current !== mutations)
      previousMutations.current?.dispose();
    previousMutations.current = mutations;
  }, [mutations]);
  const mutationsRef = useRef(mutations);
  mutationsRef.current = mutations;
  const [nameUndo, setNameUndo] = useState<{
    layer: MutationLayer;
    id: string;
    name: string;
    previous: string;
  }>();
  useEffect(() => {
    if (!nameUndo) return;
    const timer = setTimeout(
      () =>
        setNameUndo((current) => (current === nameUndo ? undefined : current)),
      8000,
    );
    return () => clearTimeout(timer);
  }, [nameUndo]);
  const mutationVersion = useMutationLayer(mutations);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the version is the layer's change signal.
  const snapshot = useMemo(
    () => overlaid(hostSnapshot, mutations),
    [hostSnapshot, mutations, mutationVersion],
  );
  // The announced upgrade outlives the snapshot that carried it: while the
  // daemon is down for the upgrade the page keeps the last schedule, so the
  // banner reads "starting" until a restarted daemon says nothing is due.
  const [upgradeSchedule, setUpgradeSchedule] = useState<UpgradeSchedule>();
  useEffect(() => {
    if (hostSnapshot) setUpgradeSchedule(hostSnapshot.upgrade);
  }, [hostSnapshot]);
  const priorIdentity = useRef<string | undefined>(undefined);
  const identityGeneration = useRef(0);
  const owned = useRef<{
    store?: ConversationStore;
    journal?: ConversationJournal;
    mutations?: MutationLayer;
  }>({});
  // Invalidate callbacks before aborting reads or clearing the visible snapshot.
  // Local concealment does not prove the server session ended.
  const clearPerson = useCallback((person?: string) => {
    ++identityGeneration.current;
    loadDiagnostic.current.clear();
    // The person's shared link URLs are bearer keys: never the next person's.
    resetViewLinks();
    // Nor are their schedules, prompts and runs; a read still on its way
    // for the previous person is dropped.
    resetSchedules();
    window.clearTimeout(quietRetry.current.timer);
    quietRetry.current = { failures: 0 };
    owned.current.journal?.stop();
    owned.current.store?.dispose(); // also cancels every pending page read
    owned.current = {};
    railStarting.current.clear();
    setCreatePending(new Set());
    setDefaultStart(undefined);
    setDefaultReadFailed(false);
    setNewChoiceWorkspace(undefined);
    setRailStartError("");
    setCreationViews({});
    owned.current.mutations?.dispose();
    setArchiveNotice(undefined);
    setNameUndo(undefined);
    setTrashOutcome(undefined);
    archiveFocusPending.current = undefined;
    // After a reload at the login boundary we no longer know which person
    // owned this tab. Clear only identity-scoped keys, not global onboarding.
    for (const key of Object.keys(sessionStorage))
      if (
        person
          ? key.startsWith(`nah:${person}:`)
          : /^nah:wid_[A-Za-z0-9_-]{8,80}:/.test(key)
      )
        sessionStorage.removeItem(key);
    // The unsent messages are the person's, kept in local storage so that a
    // closed tab does not lose them; the next person never sees them.
    clearOutboxes(person);
    clearPendingCreations(person);
    const noticeOwner = person ?? lastSeenIdentity();
    if (noticeOwner) clearReleaseQuiet(noticeOwner);
    forgetIdentity();
    setJournalOffline(false);
    setRecoveredUpdate(false);
    connectionLost.current = false;
    setJournalConnection({ state: "online" });
    outside.current = undefined;
    setSettingsFromMenu(false);
    returningFromSettings.current = false;
    setDaemonSessions([]);
    setCSRF(undefined);
    setSessionIdentity(undefined);
    setProfile(undefined);
    setSignInProvider(undefined);
    setProfileSkipped(false);
    piChecked.current = false;
    siteTextClear.current = false;
    setAiGap(undefined);
    setSiteTextFirst(undefined);
    personLanguage.current = undefined;
  }, []);
  useLayoutEffect(() => {
    if (priorIdentity.current && identity !== priorIdentity.current) {
      clearPerson(priorIdentity.current);
      if (identity) setRefreshKey((n) => n + 1);
    }
    if (identity) priorIdentity.current = identity;
  }, [identity, clearPerson]);
  const openSettings = (path = "/settings") => {
    setSettingsFromMenu(true);
    navigate(path);
  };
  const fixtureName =
    import.meta.env.VITE_ENABLE_TEST_FIXTURES === "true"
      ? new URLSearchParams(route.search).get("fixture")
      : null;
  // One snapshot read at a time. Through the live route a read takes seconds
  // (observed: about 3 s), longer than a running turn's invalidations are apart.
  // When every request aborted the read before it, no read finished during a
  // turn, so a page waiting for one (stale, or a recovering journal) waited
  // out the whole turn, and Yhdistä's own read was aborted the same way. A
  // request during a read is answered by one more read right after it.
  const snapshotRead = useRef<{
    busy: boolean;
    again: boolean;
    wake?: () => void;
  }>({ busy: false, again: false });
  const refresh = useCallback(() => {
    const read = snapshotRead.current;
    if (read.busy) {
      read.again = true;
      read.wake?.();
    } else {
      // Busy from now: the read starts only after the next render.
      read.busy = true;
      setRefreshKey((n) => n + 1);
    }
  }, []);
  // Onboarding was left for something shared, or the site's text was
  // acknowledged: the view needs the snapshot onboarding did without.
  useEffect(() => {
    if (hostPhase === "pi_required" && reading && !siteTextFirst) refresh();
  }, [hostPhase, reading, siteTextFirst, refresh]);
  const landingRetry = useLandingRetry(
    landingAttempting && phase === "daemon_unavailable" ? "loading" : phase,
    landingFailure,
    refresh,
  );
  // A clone that finishes during onboarding must not reload the app: with
  // no snapshot yet, a reload would unmount the AI sign-in.
  refreshRef.current = phase === "pi_required" ? () => {} : refresh;
  // An observed 401 wins over any already-running snapshot/list read. A later
  // successful response cannot re-authenticate this tab without a new login.
  const loginFenced = useRef(false);
  const requireLogin = useCallback(() => {
    if (loginFenced.current) return;
    loginFenced.current = true;
    clearPerson(priorIdentity.current);
    setSessionIdentity(undefined);
    sessionBinding.current = undefined;
    dispatch(authenticationRequired());
  }, [clearPerson, dispatch]);
  // Settings focuses its heading on mount; a return from its Pi sign-in puts
  // focus on the row that now shows the result, or the ChatGPT button
  // that opened the flow. A provider's own button can still be disabled
  // while Settings reads its sign-in state, so focus its row instead.
  const piSignInFocus = useRef<"openai" | PiOnboardingSignIn>(undefined);
  useEffect(() => {
    if (!piSignInFocus.current || piSignInOpen) return;
    const row = piSignInFocus.current;
    piSignInFocus.current = undefined;
    const target = {
      openai: "pi-sign-in",
      claude: "claude-sign-in",
      "google-ai": "google-sign-in",
    }[row];
    const focus = () => {
      const control = document.querySelector<HTMLElement>(
        `[data-settings-page="tekoaly"] [data-testid="${target}"]`,
      );
      if (!control?.getClientRects().length) return false;
      const active = document.activeElement;
      if (active === document.body || active?.matches("h1, h2"))
        control.focus();
      return true;
    };
    if (focus()) return;
    // The Settings registry and native credential reads can finish after
    // the layer returns. Focus the resulting row, not a stale placeholder.
    const observer = new MutationObserver(() => {
      if (focus()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = window.setTimeout(() => observer.disconnect(), 3000);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [piSignInOpen]);
  const sessionChanged = useCallback(() => {
    clearPerson(priorIdentity.current);
    sessionBinding.current = undefined;
    dispatch(loading());
    setRefreshKey((n) => n + 1);
  }, [clearPerson, dispatch]);
  const activeId = useRef<string | undefined>(undefined);
  const routeAgent =
    new URLSearchParams(location.search).get("conversation") ??
    location.pathname.replace("/agents/", "");
  activeId.current = /^pi:[0-9a-fA-F-]{36}$/.test(routeAgent)
    ? routeAgent
    : undefined;
  const lastSeen =
    phase === "daemon_unavailable" ? lastSeenIdentity() : undefined;
  useEffect(() => {
    conversationStore?.setVisible(
      routeAgent.startsWith("pi:") ? activeId.current : undefined,
    );
    const onVisible = () => conversationStore?.setVisible(activeId.current);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [conversationStore, routeAgent]);
  const statusListeners = useRef(
    new Set<
      (id: string, kind: string, payload?: Record<string, unknown>) => void
    >(),
  );
  const onStatusEvent = useCallback(
    (
      listener: (
        id: string,
        kind: string,
        payload?: Record<string, unknown>,
      ) => void,
    ) => {
      statusListeners.current.add(listener);
      return () => {
        statusListeners.current.delete(listener);
      };
    },
    [],
  );
  const [journalOffline, setJournalOffline] = useState(false);
  // The server now serves another bundle and this tab's reads fail: the old
  // bundle validates against its own contract, so a newer host's snapshot
  // can be one it rejects, and retrying repeats the same rejection.
  const [versionChanged, setVersionChanged] = useState(false);
  const [recoveredUpdate, setRecoveredUpdate] = useState(false);
  const connectionLost = useRef(false);
  const [journalConnection, setJournalConnection] = useState<{
    state: "connecting" | "online" | "failed";
    reason?: string;
  }>({ state: "online" });
  // Callbacks read the latest render; the journal itself belongs to the store,
  // not the selected route or a particular snapshot response.
  const journalCallbacks = useRef({
    onSnapshotNeeded: refresh,
    onStatusChange: (
      id: string,
      kind: string,
      payload?: Record<string, unknown>,
    ) => {
      statusListeners.current.forEach((listener) => {
        listener(id, kind, payload);
      });
    },
    onLogin: requireLogin,
    onOffline: setJournalOffline,
    onOpen: () => {},
  });
  journalCallbacks.current.onSnapshotNeeded = refresh;
  // A stream that opens proves the host reachable and carries the live facts
  // again: a stale page leaves its connection notice and reads the snapshot
  // now rather than at the next invalidation.
  journalCallbacks.current.onOpen = () => {
    if (connectionLost.current && !recoveredUpdate) {
      connectionLost.current = false;
      const generation = identityGeneration.current;
      void checkBundle().then((status) => {
        if (generation !== identityGeneration.current || status !== "newer")
          return;
        // Recover in this document, even if an upgrade and a conversation
        // recheck overlap. Only a separate, explicit reload leaves it.
        setRecoveredUpdate(true);
      });
    }
    if (phase !== "stale") return;
    dispatch(streamOpen());
    refresh();
  };
  journalCallbacks.current.onLogin = requireLogin;
  const journal = useMemo(
    () =>
      conversationStore
        ? new ConversationJournal(conversationStore, {
            activeId: () => activeId.current,
            // Creation replies precede the snapshot that discovers the agent.
            workspaceForAgent: (id) =>
              currentSessions.current.find((session) => session.agent_id === id)
                ?.workspace_id,
            onSnapshotNeeded: () => journalCallbacks.current.onSnapshotNeeded(),
            onWorkspaceChanged: (change) => dispatch(hostChanged(change)),
            onStatusChange: (id, kind, payload) =>
              journalCallbacks.current.onStatusChange(id, kind, payload),
            onLogin: () => journalCallbacks.current.onLogin(),
            onOffline: (value) => journalCallbacks.current.onOffline(value),
            onConnection: (state, reason) => {
              if (state === "failed") connectionLost.current = true;
              setJournalConnection({ state, reason });
              if (state === "online") journalCallbacks.current.onOpen();
            },
          })
        : undefined,
    [conversationStore, dispatch],
  );
  // Layout cleanup closes the old connection before a new identity can paint.
  useLayoutEffect(() => {
    owned.current = { store: conversationStore, journal, mutations };
    return () => {
      if (owned.current.store === conversationStore) {
        journal?.stop();
        conversationStore?.dispose();
        // The layer is dropped by clearPerson on an identity change, not here:
        // a development remount must not end this person's commands.
        owned.current = {};
      }
    };
  }, [conversationStore, journal, mutations]);
  const journalSnapshot = useRef(hostSnapshot);
  journalSnapshot.current = hostSnapshot;
  const journalEnabled =
    !!snapshot &&
    (phase === "authenticated" || phase === "stale") &&
    !syntheticDemo &&
    !fixtureName;
  useEffect(() => {
    if (journalEnabled && journalSnapshot.current)
      journal?.start(journalSnapshot.current);
    return () => journal?.stop();
  }, [journal, journalEnabled]);
  useEffect(() => {
    if (hostSnapshot && (phase === "authenticated" || phase === "stale"))
      journal?.resume(hostSnapshot);
  }, [hostSnapshot, journal, phase]);
  // One outage, one notice (connectionNotice.ts): the banner below owns a
  // degraded connection, after a grace and through a short hold, and the
  // views keep their dependent notices quiet meanwhile.
  const connectionDegraded = phase === "stale" || journalOffline;
  const connectionNotice = useConnectionNotice(connectionDegraded);
  // While the journal checks a connection a failed read put in doubt, the
  // views stay quiet too: the check decides whether it is an outage, and on
  // a lossy network it can take seconds. It does not show the banner.
  const [suspecting, setSuspecting] = useState(false);
  const suspectConnection = useRef(() => {});
  suspectConnection.current = () => {
    if (journal?.suspect()) setSuspecting(true);
  };
  const journalState = journalConnection.state;
  // biome-ignore lint/correctness/useExhaustiveDependencies: any connection news ends the check; journalState and journalOffline are the triggers.
  useEffect(() => {
    setSuspecting(false);
  }, [journalState, journalOffline]);
  useEffect(() => {
    if (!suspecting) return;
    const timer = window.setTimeout(() => setSuspecting(false), 8000);
    return () => window.clearTimeout(timer);
  }, [suspecting]);
  // The banner keeps the state and cause it last showed through the hold,
  // and a reconnect attempt does not erase the cause of the failure before.
  const outageState =
    connectionDegraded && journalConnection.state === "connecting"
      ? ("connecting" as const)
      : phase === "stale"
        ? ("stale" as const)
        : journalOffline
          ? ("reconnecting" as const)
          : undefined;
  const lastOutage = useRef<{
    state: "connecting" | "stale" | "reconnecting";
    reason?: string;
  }>({ state: "stale" });
  if (outageState)
    lastOutage.current = {
      state: outageState,
      reason: journalConnection.reason ?? lastOutage.current.reason,
    };
  else if (!connectionNotice.quiet) lastOutage.current = { state: "stale" };
  useEffect(() => {
    if (!journalOffline) return;
    const timer = window.setInterval(refresh, 60000);
    return () => window.clearInterval(timer);
  }, [journalOffline, refresh]);
  const manualRefresh = () => {
    reconnectDiagnostic({ event: "manual-retry" });
    journal?.retry();
    if (selectedAgentId) {
      conversationStore?.markStale(selectedAgentId);
      void conversationStore?.reconnect(selectedAgentId);
    }
    refresh();
  };
  // A laptop's sleep or a changed network can leave the event stream looking
  // open but dead for good: no error arrives until the browser writes to that
  // connection. Reopen it at the validated cursor when the network returns or
  // the page wakes; a healthy stream loses nothing by it.
  useEffect(() => {
    if (!journal) return;
    const revive = () => journal.revive();
    let last = Date.now();
    const tick = window.setInterval(() => {
      const now = Date.now();
      // A hidden tab runs timers at most once a minute; a longer gap means
      // the machine slept or the tab was frozen.
      if (now - last > 90000) revive();
      last = now;
    }, 15000);
    window.addEventListener("online", revive);
    document.addEventListener("resume", revive);
    // A conversation read the host never answered: check the connection
    // here, so its banner, not the reading view, says the connection is out.
    const stopSuspecting = onTransportFailure(() =>
      suspectConnection.current(),
    );
    // The browser saying the network went away is the same doubt.
    const offline = () => suspectConnection.current();
    window.addEventListener("offline", offline);
    return () => {
      stopSuspecting();
      window.removeEventListener("offline", offline);
      window.clearInterval(tick);
      window.removeEventListener("online", revive);
      document.removeEventListener("resume", revive);
    };
  }, [journal]);
  // A disconnected tab can recover without a page reload when the browser
  // announces a restored network. First-load recovery has its own bounded timer.
  useEffect(() => {
    if (phase !== "stale") return;
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [phase, refresh]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey is the explicit refresh trigger, not read inside the effect.
  useEffect(() => {
    if (fixtureName?.startsWith("design") && CatalogPreview) return;
    const controller = new AbortController();
    let active = true;
    snapshotRead.current = { busy: true, again: false };
    let timedOut = false;
    const readStarted = performance.now();
    let diagnosticRead: LoadRead = piChecked.current
      ? "snapshot"
      : "onboarding";
    loadDiagnostic.current.attempt();
    const recordFailure = (
      phase: "landing" | "stale" | "live",
      error?: LoadReadError,
    ) =>
      loadDiagnostic.current.failed(
        error?.read ?? diagnosticRead,
        timedOut ? "timeout" : (error?.reason ?? "other"),
        error?.status ?? 0,
        phase,
        performance.now() - readStarted,
        sessionBinding.current,
      );
    const deadline = window.setTimeout(
      () => {
        timedOut = true;
        controller.abort();
      },
      piChecked.current ? snapshotReadTimeout : firstLoadTimeout,
    );
    const generation = identityGeneration.current;
    // Every page's normal read can reconcile a persisted creation marker.
    // Capture before reading: neither an in-flight write nor a newer attempt
    // may be released by this snapshot/list pair. Identity is checked below.
    const recheck = new Map(
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith("nah:") && canRecheckCreation(key))
        .map((key) => [key, sessionStorage.getItem(key) ?? ""] as const),
    );
    // A read that starts now is the receipt of any command already uncertain.
    const receiptMark = mutationsRef.current?.mark() ?? 0;
    const ready = () =>
      active &&
      generation === identityGeneration.current &&
      !loginFenced.current;
    if (!snapshot && ready()) {
      if (phase === "daemon_unavailable") setLandingAttempting(true);
      else dispatch(loading());
    }
    const fail = (
      gate: "login" | "pi" | "unavailable",
      failure?: {
        outcome: SnapshotFailure;
        status?: number;
        diagnostic?: LoadReadError;
      },
    ) => {
      if (!ready()) return;
      if (gate === "login") {
        loadDiagnostic.current.clear();
        setCSRF(undefined);
        setSessionIdentity(undefined);
        requireLogin();
      } else if (ready() && gate === "pi") dispatch(piRequired());
      else if (ready() && snapshot) {
        const live = !!journal?.live();
        reconnectDiagnostic({
          event: "snapshot-failed",
          outcome: failure?.outcome ?? "other",
          status: failure?.status,
          live,
        });
        // Every failed read asks whether a release replaced this bundle. Only
        // a successful index read answers "newer": an unreachable server
        // keeps the ordinary retry, since reloading would lose the page.
        // A later read superseding this one does not void the answer.
        void checkBundle().then((status) => {
          if (status === "newer")
            bundleDiagnostic({ path: "snapshot-failed", release: status });
          if (generation === identityGeneration.current)
            setVersionChanged(status === "newer");
        });
        if (live) {
          recordFailure("live", failure?.diagnostic);
          // No answer at all may mean the stream only looks open.
          if (failure?.outcome === "network" || failure?.outcome === "timeout")
            suspectConnection.current();
          // The open event stream proves the host reachable and keeps the
          // conversation current, so one failed read is not a lost
          // connection: a live turn refreshes at every interim reply and tool
          // end, and the banner flashed during working turns. Read again
          // later; a newer invalidation reads sooner and cancels this retry.
          const retry = quietRetry.current;
          retry.timer = window.setTimeout(
            refresh,
            Math.min(2000 * ++retry.failures, 15000),
          );
          return;
        }
        journal?.snapshotFailed();
        recordFailure("stale", failure?.diagnostic);
        dispatch(stale());
      } else if (ready()) {
        recordFailure("landing", failure?.diagnostic);
        setLandingFailure(
          !timedOut &&
            (failure?.diagnostic?.reason === "http" ||
              failure?.diagnostic?.reason === "invalid")
            ? "answer"
            : "network",
        );
        dispatch(unavailable());
      }
    };
    const load = async () => {
      if (!ready()) return;
      let gap: "missing" | "unconfirmed" | undefined;
      try {
        // Read the session on every refresh, because another tab can replace
        // the cookie without notifying this tab, but beside the snapshot, not
        // around it. The snapshot is rendered only when it names the same
        // web identity as this session read, so a response for another person
        // never renders even if the cookie changed while both were in flight.
        const sessionRead = syntheticDemo
          ? Promise.resolve(undefined)
          : observeLoadRead("session", () => accountSession(controller.signal));
        // The host has just said who is signed in, whether or not the other
        // reads of this load succeed (bothReads discards a fulfilled session
        // when its companion fails): a page opened offline later must not
        // show the writing of anyone else (lastSeen.ts). Leave reporting a
        // failed read to bothReads rather than rejecting this detached observer.
        void sessionRead.then(
          (session) => {
            if (!session || session === "login" || !ready()) return;
            rememberIdentity(session.webIdentityId);
            if (personLanguage.current?.csrf === session.csrf) return;
            const asked: { csrf: string; adopted: Promise<unknown> } = {
              csrf: session.csrf,
              adopted: Promise.race([
                adoptLanguage(
                  session.webIdentityId,
                  session.csrf,
                  () => personLanguage.current === asked,
                ),
                new Promise((resolve) => window.setTimeout(resolve, 1000)),
              ]),
            };
            personLanguage.current = asked;
          },
          () => {},
        );
        // A changed CSRF means another login replaced this tab's cookie.
        const bind = (
          session: Exclude<Awaited<typeof sessionRead>, "login">,
        ) => {
          if (!session) return true;
          if (
            sessionBinding.current &&
            sessionBinding.current !== session.csrf
          ) {
            clearPerson(priorIdentity.current);
            dispatch(loading());
            sessionBinding.current = session.csrf;
            setRefreshKey((n) => n + 1);
            return false;
          }
          sessionBinding.current = session.csrf;
          // The session is authoritative for account controls even when the
          // daemon snapshot cannot be read. A changed binding was cleared above
          // before this profile can be presented with any retained snapshot.
          setCSRF(session.csrf);
          setSessionIdentity(session.webIdentityId);
          setProfile(session.profile);
          setSignInProvider(session.provider);
          return true;
        };
        const readingNow = opensWithoutAI(
          viewUnderSettings(window.location, outside.current),
        );
        if (!syntheticDemo && !piChecked.current) {
          const session = await sessionRead;
          if (!ready()) return;
          if (session === "login") return fail("login");
          if (!bind(session)) return;
          let status: "usable" | "missing" | "unknown" | "login";
          if (readingNow) {
            // Shared views do not depend on the visitor's own AI sign-in. A
            // failed answer leaves the gate unconfirmed instead of retrying
            // before the page can open what others shared.
            const read = await observeLoadRead("onboarding", () =>
              piStatus(controller.signal),
            );
            status = read === "unavailable" ? "unknown" : read;
          } else {
            let statusFailed: LoadReadError | undefined;
            let statusFailureShown = false;
            const wake = () => controller.abort();
            const readStatus = async (
              signal: AbortSignal,
            ): Promise<"usable" | "missing" | "unknown" | "login"> => {
              try {
                const value = await observeLoadRead("onboarding", () =>
                  piStatus(signal),
                );
                if (value === "unavailable")
                  throw new LoadReadError("onboarding", "http", 503);
                // A valid unknown answer is the daemon's answer about the
                // credentials, not a failed read: let it reach the gate so a
                // person with an expired sign-in can sign in again.
                return value;
              } catch (error) {
                statusFailed =
                  error instanceof LoadReadError
                    ? error
                    : new LoadReadError("onboarding", "invalid", 0, error);
                throw statusFailed;
              }
            };
            snapshotRead.current.wake = wake;
            try {
              status = await readUntilAnswered(
                readStatus,
                controller.signal,
                () => {
                  if (!ready() || statusFailureShown) return;
                  statusFailureShown = true;
                  // A failed status read does not say that the person has not
                  // been set up: show the ordinary no-connection state while
                  // retrying, and let a manual or automatic retry wake it.
                  fail("unavailable", {
                    outcome:
                      statusFailed?.reason === "network" ? "network" : "status",
                    status: statusFailed?.status,
                    diagnostic: statusFailed,
                  });
                },
              );
            } finally {
              if (snapshotRead.current.wake === wake)
                snapshotRead.current.wake = undefined;
            }
          }
          if (!ready()) return;
          if (status === "login") return fail("login");
          if (status === "missing" || status === "unknown") {
            // Pi status names no identity, so its gate still confirms that
            // the cookie it was read with is the one this session describes.
            const current = await sessionCSRF(controller.signal);
            if (!ready()) return;
            if (current !== session?.csrf) {
              clearPerson(priorIdentity.current);
              dispatch(loading());
              sessionBinding.current =
                current === "login" ? undefined : current;
              setRefreshKey((n) => n + 1);
              return;
            }
            gap = status === "missing" ? "missing" : "unconfirmed";
          }
          if (gap && !readingNow) {
            if (gap === "missing") sessionStorage.removeItem("nah:github-step");
            setPiCheckFailed(gap === "unconfirmed");
            return fail("pi");
          }
          // What the site asks of a new person comes before anything others
          // shared with them. Without an AI account no other step has asked
          // yet, so an unreadable answer fails this load instead of passing.
          if (readingNow && session && !siteTextClear.current) {
            try {
              const site = await readSiteOnboarding(controller.signal);
              if (!ready()) return;
              const text = site.site_text;
              if (text?.web_identity_id === session.webIdentityId) {
                flushSync(() => setSiteTextFirst(text));
                return fail("pi");
              }
              siteTextClear.current = true;
            } catch (error) {
              if (gap) throw error;
            }
          }
          // A seeded key or an outstanding site-text acknowledgement can
          // leave onboarding open despite usable Pi credentials. As before,
          // this is a route on the landing page, not an access gate.
          const path = window.location.pathname;
          const pending =
            session && (path === "/" || path === "/workspaces")
              ? await pendingFirstRoute(
                  session.webIdentityId,
                  controller.signal,
                )
              : undefined;
          if (pending) {
            if (!ready()) return;
            if (pending === "seeded")
              sessionStorage.removeItem("nah:github-step");
            setPiCheckFailed(false);
            return fail("pi");
          }
          if (!ready()) return;
          piChecked.current = !gap;
        }
        diagnosticRead = "snapshot";
        const reads = await bothReads(
          sessionRead,
          observeLoadRead("snapshot", () =>
            reconnectFetch(
              "/api/v1/snapshot",
              syntheticDemo
                ? `/api/v1/snapshot?scenario=${new URLSearchParams(route.search).get("scenario") ?? "ready"}`
                : "/api/v1/snapshot",
              {
                credentials: "same-origin",
                cache: "no-store",
                signal: controller.signal,
                headers: {
                  "X-Open-Habitat-Reply-Line": "1",
                  "X-Open-Habitat-Archive-After-Turn": "1",
                  "X-Open-Habitat-Withdrawn-Messages": "1",
                  "X-Open-Habitat-Question-Before-Turn": "1",
                  "X-Open-Habitat-Question-Answer-Pending": "1",
                  "X-Open-Habitat-Worker-Attention": "1",
                  "X-Open-Habitat-Wire-Additions": "1",
                  "X-Open-Habitat-Workspace-Birth": "1",
                  "X-Open-Habitat-Claude-End": "1",
                },
              },
            ),
          ),
          (value) => value === "login",
          (value) => value.status === 401,
        );
        if (!ready()) return;
        if (reads === "login") return fail("login");
        const [session, response] = reads;
        if (session === "login") return; // as above
        if (!bind(session)) return;
        if (
          response.status === 403 ||
          response.status >= 500 ||
          !response.ok ||
          response.headers.get("content-type")?.split(";")[0] !==
            "application/json"
        )
          return fail("unavailable", {
            outcome: "status",
            status: response.status,
            diagnostic: new LoadReadError(
              "snapshot",
              response.ok ? "invalid" : "http",
              response.status,
            ),
          });
        const next = await observeLoadRead(
          "snapshot",
          () => readSnapshot(response),
          response.status,
        );
        if (!ready()) return;
        if (
          session &&
          session.webIdentityId !== next.identity.web_identity_id
        ) {
          // The cookie changed between the two reads. Start over as whoever
          // the cookie now names; a repeat means the two sides disagree.
          if (++identityMismatches.current > 2) {
            recordFailure(
              "landing",
              new LoadReadError("identity_pair", "identity_mismatch"),
            );
            // fail() would be fenced by the generation clearPerson advances.
            clearPerson(priorIdentity.current);
            sessionBinding.current = undefined;
            setLandingFailure("identity");
            dispatch(unavailable());
            return;
          }
          clearPerson(priorIdentity.current);
          sessionBinding.current = undefined;
          dispatch(loading());
          setRefreshKey((n) => n + 1);
          return;
        }
        await personLanguage.current?.adopted;
        if (!ready()) return;
        if (session) loadDiagnostic.current.recovered(session.csrf);
        identityMismatches.current = 0;
        quietRetry.current.failures = 0;
        setVersionChanged(false);
        setPiCheckFailed(gap === "unconfirmed");
        // Known before the snapshot shows, so a view that needs an AI account
        // never appears without one.
        if (gap) flushSync(() => setAiGap(gap));
        else setAiGap(undefined);
        const person = next.identity.web_identity_id;
        const readCatalog = async () => {
          if (syntheticDemo) return undefined;
          try {
            return await listConversations(controller.signal);
          } catch (error) {
            if (ready() && (error as Error).message === "identity_lost")
              fail("login");
            return undefined;
          }
        };
        // A live create can commit after the snapshot but before this read.
        // Keep the normal snapshot path fast when no opening words need proof.
        const needsRecovery = needsCreationRecovery(person);
        const earlyCatalog = needsRecovery ? await readCatalog() : undefined;
        if (!ready()) return;
        const snapshotAgents = new Set(next.agents.map((a) => a.agent_id));
        const catalogCreations = (earlyCatalog ?? []).flatMap((s) =>
          s.creation_key && !snapshotAgents.has(s.agent_id)
            ? [{ ...s, workspace_id: s.worktree_of ?? s.workspace_id }]
            : [],
        );
        const agents = [...next.agents, ...catalogCreations];
        const recoveredCreations = await recoverPendingCreations(
          person,
          agents,
          next.workspaces,
          !!earlyCatalog,
        );
        if (!ready()) return;
        setSnapshotObservation({
          id: next.snapshot_id,
          startedAt: readStarted,
        });
        dispatch(authenticated(next));
        if (earlyCatalog) setDaemonSessions(earlyCatalog);
        if (
          recoveredCreations.some(
            (r) => r.agentId && !snapshotAgents.has(r.agentId),
          )
        )
          refresh();
        if (session?.csrf && next.write_state !== "read_only")
          void flushFirstMessages(
            next.identity.web_identity_id,
            session.csrf,
            ready,
          );
        for (const recovered of recoveredCreations) {
          const path = window.location.pathname;
          const query = new URLSearchParams(window.location.search);
          const onNew =
            query.get("conversation") === "new" ||
            query.get("conversation") === "new-worktree";
          const ownPlace = path === `/workspaces/${recovered.workspaceId}`;
          if (
            path === "/" ||
            path === "/workspaces" ||
            (recovered.fromStarter && path === "/workspaces/first") ||
            (ownPlace && (!query.get("conversation") || onNew))
          ) {
            recoveredArrival.current = true;
            navigate(
              !recovered.agentId && recovered.workspaceId === "muistiinpanot"
                ? "/workspaces/first"
                : `/workspaces/${recovered.workspaceId}?conversation=${
                    recovered.agentId ?? "new"
                  }`,
              { replace: true },
            );
          }
        }
        mutationsRef.current?.reconcile(receiptMark, (entry) => {
          const { kind, id, field } = parseKey(entry.key);
          if (kind === "workspace" && field === "visibility") {
            const w = next.workspaces.find((x) => x.workspace_id === id);
            return !w
              ? "unknown"
              : w.visibility === entry.value
                ? "confirmed"
                : "reverted";
          }
          if (kind === "workspace" && field === "name") {
            const w = next.workspaces.find((x) => x.workspace_id === id);
            return !w
              ? "confirmed"
              : (w.display_name ?? w.name) === (entry.value || w.name)
                ? "confirmed"
                : "reverted";
          }
          if (kind === "conversation" && field === "name") {
            const agent = next.agents.find((a) => a.agent_id === id);
            return !agent
              ? "unknown"
              : agent.title.display === entry.value
                ? "confirmed"
                : "reverted";
          }
          if (kind === "conversation" && field === "archive") {
            const a = next.agents.find((x) => x.agent_id === id);
            return !a
              ? "unknown"
              : a.archive === entry.value
                ? "confirmed"
                : "reverted";
          }
          if (kind === "conversation" && field === "close")
            return next.agents.some((x) => x.agent_id === id)
              ? "reverted"
              : "confirmed";
          return "unknown";
        });
        const catalog = needsRecovery ? earlyCatalog : await readCatalog();
        if (catalog && ready()) {
          if (!earlyCatalog) setDaemonSessions(catalog);
          if (next.write_state !== "read_only") {
            const prefix = `nah:${person}:uncertain:`;
            const found = new Set(
              [...agents, ...catalog].map((a) => a.creation_key),
            );
            for (const [key, marker] of recheck) {
              if (
                !key.startsWith(prefix) ||
                !canRecheckCreation(key) ||
                sessionStorage.getItem(key) !== marker
              )
                continue;
              const attempt = marker.slice("create:".length);
              const result = settleCreationCheck(
                person,
                attempt,
                found.has(attempt),
              );
              if (result === "waiting") continue;
              sessionStorage.removeItem(key);
              setRailStartError("");
              const workspace = key.slice(prefix.length);
              setCreationViews((old) => {
                if (result === "returned") {
                  if (!old[workspace] || old[workspace].session) return old;
                  const nextViews = { ...old };
                  delete nextViews[workspace];
                  return nextViews;
                }
                return { ...old, [workspace]: { rechecked: true } };
              });
            }
          }
        }
      } catch (error) {
        if (ready() && (timedOut || !controller.signal.aborted))
          fail("unavailable", {
            outcome: timedOut ? "timeout" : snapshotFailure(error),
            diagnostic: error instanceof LoadReadError ? error : undefined,
          });
      }
    };
    void load().finally(() => {
      window.clearTimeout(deadline);
      if (!active) return;
      setLandingAttempting(false);
      const read = snapshotRead.current;
      // A request made during this read gets one more, still busy until then.
      read.busy = read.again;
      if (read.again) {
        read.again = false;
        setRefreshKey((n) => n + 1);
      }
    });
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(deadline);
      window.clearTimeout(quietRetry.current.timer);
      snapshotRead.current.busy = false;
      snapshotRead.current.wake = undefined;
    };
  }, [
    dispatch,
    refresh,
    refreshKey,
    fixtureName,
    syntheticDemo,
    requireLogin,
    clearPerson,
    navigate,
  ]);
  const logout = async () => {
    setLogoutPrompt(false);
    loginFenced.current = true;
    clearPerson(priorIdentity.current);
    sessionBinding.current = undefined;
    setLogoutError(false);
    if (syntheticDemo) {
      dispatch(clearIdentity());
      navigate("/workspaces?scenario=login", { replace: true });
      return;
    }
    dispatch(clearIdentity());
    navigate(shellHome, { replace: true });
    try {
      const response = await fetch("/auth/session", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("session unavailable");
      const session: unknown = await response.json();
      if (
        typeof session !== "object" ||
        session === null ||
        !("csrf" in session) ||
        typeof session.csrf !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(session.csrf)
      )
        throw new Error("invalid session");
      const result = await mutationFetch("account.logout", "/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Origin: window.location.origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
      });
      if (result.status !== 204) throw new Error("logout failed");
      navigate(shellHome, { replace: true });
    } catch {
      setLogoutError(true);
    }
  };
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;
  const onCurrentLogin = useCallback(() => {
    if (identity && currentIdentity.current === identity) requireLogin();
  }, [identity, requireLogin]);
  const workspaces = snapshot?.workspaces ?? [];
  // Presentation of unconfirmed commands, all from the one layer.
  const visibilityProblem = (() => {
    const found = mutations
      ?.problemsWith("workspace:")
      .find(([key]) => key.endsWith(":visibility"));
    return found ? { id: found[0].split(":")[1], text: found[1] } : undefined;
  })();
  const closing = new Set(
    (mutations?.entries("conversation:") ?? [])
      .filter((e) => e.key.endsWith(":close"))
      .map((e) => e.key.slice("conversation:".length, -":close".length)),
  );
  const listedWorkspaces = workspaces.filter(isListedWorkspace);
  const visible = listedWorkspaces.filter((w) => w.visibility === "visible");
  const archivedWorkspaces = listedWorkspaces.filter(
    (w) => w.visibility === "hidden",
  );
  const source = snapshot ? sourceState(snapshot) : "unknown";
  const newWorkspaceIds = useNewWorkspaceIds(
    phase === "authenticated" ? snapshot : undefined,
    daemonSessions,
  );
  const selectedId = /^\/workspaces\/(ws_[A-Za-z0-9_-]{8,80})$/.exec(
    location.pathname,
  )?.[1];
  const selected = workspaces.find(
    (w) => w.workspace_id === selectedId && w.presence === "present",
  );
  const archivedHere = selected
    ? (snapshot?.agents.filter(
        (a) =>
          a.workspace_id === selected.workspace_id && a.archive === "archived",
      ) ?? [])
    : [];
  // A conversation in a worktree runs in its place, not in the workspace's
  // main checkout (ADR 0025): its top bar reads the worktree's Git status.
  const conversationQuery = new URLSearchParams(location.search);
  const conversationRoute = conversationQuery.get("conversation");
  // A conversation this tab created is shown at once, in the view it was
  // created in, while the address moves to it.
  const createdConversation =
    selected &&
    ["new", "new-worktree"].includes(conversationRoute ?? "") &&
    creationDictating !== selected.workspace_id
      ? creationViews[selected.workspace_id]?.session?.agent_id
      : undefined;
  const openConversation = createdConversation ?? conversationRoute;
  const conversationWorkspace = useMemo(() => {
    if (!selected || !openConversation) return selected;
    const placeId =
      snapshot?.agents.find(
        (a) =>
          a.agent_id === openConversation &&
          a.workspace_id === selected.workspace_id,
      )?.worktree_id ??
      daemonSessions.find(
        (s) =>
          s.agent_id === openConversation &&
          s.workspace_id !== selected.workspace_id &&
          (s.worktree_of === selected.workspace_id ||
            selected.worktrees?.some((w) => w.worktree_id === s.workspace_id)),
      )?.workspace_id;
    if (!placeId) return selected;
    // Just created: the snapshot that names the place is on its way.
    const place = selected.worktrees?.find(
      (w) => w.worktree_id === placeId,
    ) ?? {
      worktree_id: placeId,
      entry: "",
      name: "",
      path: "",
    };
    return placeWorkspace(selected, place);
  }, [selected, openConversation, snapshot, daemonSessions]);
  // The person's own GitHub connection (proto-github-connection-warning):
  // a settled fault, the confirmation once it works again, and the one
  // repair, which returns to this same page.
  const nativeGitHub = snapshot?.auth?.native_github;
  const githubIssue = githubFault(nativeGitHub?.state, nativeGitHub?.retry);
  // Only a GitHub sign-in can repair a generally rejected credential by
  // signing in again. Repository SSO repair below is a separate action.
  const githubWarning =
    signInProvider === "oidc" && githubIssue?.fault === "expired"
      ? { ...githubIssue, text: githubIssue.place, fix: undefined }
      : githubIssue;
  const githubBound =
    signInProvider === "github" || snapshot?.auth?.provider === "github";
  const localGitHub =
    !syntheticDemo &&
    (snapshot?.auth?.provider === "local" ||
      snapshot?.auth?.provider === "oidc");
  const localGitHubAccount = useLocalGitHubObservation(
    localGitHub &&
      identity &&
      csrf &&
      activeId.current &&
      selected?.git_summary?.github_repo &&
      !isSettingsRoute(route.pathname) &&
      (phase === "authenticated" || phase === "stale")
      ? `${identity}:${csrf}:${route.key}`
      : undefined,
  );
  const conversationGitHubWarning = localGitHub
    ? githubFault(localGitHubAccount?.state)
    : githubWarning;
  const githubAttempt = githubProgress(
    nativeGitHub?.state,
    nativeGitHub?.retry,
  );
  const githubRecovery = useGitHubRecovery(
    identity,
    nativeGitHub?.state,
    nativeGitHub?.login,
  );
  // The page in the address bar, which is Settings when it lies over a view.
  // Whether a reconnect keeps the workflow scope when nobody says otherwise:
  // the person allowed it, or gh's token has it now. Read at call time.
  const keepWorkflow = useRef(false);
  const reconnectGitHub = useCallback(
    (workflow?: unknown, repository?: string) => {
      if (syntheticDemo) return;
      const returnTo = safeRoute(route.pathname);
      markReconnect(
        `${route.pathname}${route.search}`,
        returnTo,
        repository && identity ? { repository, identity } : undefined,
      );
      // Callers that are press handlers pass an event: only a boolean
      // chooses; anything else keeps what the person has.
      const scope =
        typeof workflow === "boolean" ? workflow : keepWorkflow.current;
      window.location.assign(
        `/auth/github/start?return_to=${encodeURIComponent(returnTo)}&reconnect=1${scope ? "&scope=workflow" : ""}`,
      );
    },
    [identity, route.pathname, route.search],
  );
  useEffect(() => {
    const back = takeReturnRoute(route.pathname, route.search, identity);
    if (back) navigate(back, { replace: true });
  }, [identity, route.pathname, route.search, navigate]);
  const selectedAgentId = /^\/agents\/(pi:[0-9a-fA-F-]{36})$/.exec(
    location.pathname,
  )?.[1];
  // A landing held for its minimum time still counts as loading here, so the
  // destination is focused when it actually renders. A failed background
  // refresh only marks the same view stale: during a turn every interim reply
  // refreshes the snapshot, and treating that flip as a new view took the
  // focus from the composer a person was typing in.
  const viewPhase =
    landing.show && phase !== "daemon_unavailable"
      ? "loading"
      : phase === "stale"
        ? "authenticated"
        : phase;
  // "/" is the home page's alias: replacing it with /workspaces shows the
  // same view, so it is not a navigation that moves the focus. The alias is
  // replaced only after the signed-in view has rendered, and focusing its
  // heading again took the focus from what the person had moved to since.
  const viewPath =
    location.pathname === "/" ? "/workspaces" : location.pathname;
  const previousView = useRef({ path: viewPath, phase: viewPhase });
  // Focus only on navigation or a new sign-in state, never on a snapshot refresh.
  // Settings owns its own entry focus and the conversation owns its editor focus.
  useLayoutEffect(() => {
    const previous = previousView.current;
    previousView.current = { path: viewPath, phase: viewPhase };
    if (previous.path === viewPath && previous.phase === viewPhase) return;
    if (
      isSettingsRoute(location.pathname) ||
      viewPhase === "loading" ||
      viewPhase === "pi_required"
    )
      return;
    if (returningFromSettings.current) return;
    if (viewPhase === "authenticated" && selectedAgentId) return;
    const main = document.getElementById("main");
    // A newly mounted composer can already own focus in this commit.
    if (main?.querySelector(".ah-composer textarea:focus")) return;
    // A failed load focuses its own line, not the landing's wordmark.
    const heading =
      main?.querySelector<HTMLElement>("h2.ah-landing-say") ??
      main?.querySelector<HTMLElement>("h1");
    if (heading) heading.tabIndex = -1;
    (heading ?? main)?.focus({ preventScroll: true });
  }, [viewPath, location.pathname, viewPhase, selectedAgentId]);
  // Archive removes the focused control while changing only the query string.
  // Focus after that route's DOM commit, not in a frame racing its mount.
  useLayoutEffect(() => {
    const wanted = archiveFocusPending.current;
    if (!wanted) return;
    if (selectedId !== wanted) {
      archiveFocusPending.current = undefined;
      return;
    }
    if (new URLSearchParams(location.search).has("conversation")) return;
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.focus({ preventScroll: true });
      archiveFocusPending.current = undefined;
    }
  }, [selectedId, location.search]);
  const archiveCommand = (id?: string) =>
    id ? mutations?.get<Agent["archive"]>(archiveKey(id)) : undefined;
  const conversationAgent = (id?: string) => {
    if (!id) return undefined;
    const shown = snapshot?.agents.find((a) => a.agent_id === id);
    // Undo still returns the rail row immediately. In the open conversation
    // keep the read-only view until restore is known, so a refused write
    // does not briefly replace the footer with a composer.
    if (shown && archiveCommand(id)?.value === "active")
      return { ...shown, archive: "archived" as const };
    return shown;
  };
  const restoreBlock = (agent?: Agent) =>
    agent?.history !== "readable" || !agent.observation_token
      ? t.app.historyUnconfirmed
      : !csrf || phase !== "authenticated"
        ? t.app.restoreNeedsConnection
        : undefined;
  const selectedAgent = conversationAgent(selectedAgentId);
  const agentWorkspace = snapshot?.workspaces.find(
    (w) =>
      w.workspace_id === selectedAgent?.workspace_id &&
      w.presence === "present",
  );
  const uncertain =
    source !== "confirmed" ||
    snapshot?.workspaces.some((w) =>
      w.facts.some((f) => f.source === "filesystem" && f.state !== "confirmed"),
    );
  const visibleKey = visible
    .map((w) => `${w.workspace_id}:${w.display_name ?? w.name}`)
    .join(",");
  const placeWorkspaces = useMemo(
    () => allPlaceWorkspaces(listedWorkspaces),
    [listedWorkspaces],
  );
  const quickGuess = useMemo(
    () => guessQuickChoices(placeWorkspaces, snapshot?.agents ?? []),
    [placeWorkspaces, snapshot?.agents],
  );
  const quickChoices = useWorkspaceQuickChoices(
    identity,
    csrf,
    true,
    visibleKey,
    quickGuess,
  );
  const hasUnsentDraft = identity
    ? visible.some(
        (w) =>
          !!sessionStorage
            .getItem(creationKeys(identity, w.workspace_id).draft)
            ?.trim() ||
          !!recoveredCreationDraft(
            identity,
            w.workspace_id,
            undefined,
            "",
          ).trim() ||
          readKeptDrafts(identity, w.workspace_id).length > 0,
      ) ||
      (visible.length === 0 &&
        (!!sessionStorage
          .getItem(`nah:${identity}:draft:new:muistiinpanot`)
          ?.trim() ||
          !!recoveredCreationDraft(
            identity,
            "muistiinpanot",
            undefined,
            "",
          ).trim() ||
          readKeptDrafts(identity, "muistiinpanot").length > 0))
    : false;
  keepWorkflow.current =
    confirmedPreferences.github_workflow ||
    !!nativeGitHub?.scopes?.includes("workflow");
  const icons = useMemo(
    () => (snapshot ? workspaceIcons(snapshot.workspaces) : undefined),
    [snapshot],
  );
  const railCreations = Object.entries(creationViews).flatMap(
    ([workspaceId, view]) => {
      if (view.rechecked) return [];
      // The new shell's empty field is not a conversation yet: nothing is
      // created and nothing waits for the person before the first message.
      if (view.deferred && !view.session) return [];
      if (
        view.session &&
        (!daemonSessions.some((s) => s.agent_id === view.session?.agent_id) ||
          snapshot?.agents.some((a) => a.agent_id === view.session?.agent_id))
      )
        return [];
      return [
        { workspaceId, agentId: view.session?.agent_id, route: view.route },
      ];
    },
  );
  useCreationDiagnostic(
    identity,
    railCreations.flatMap((creation) =>
      creation.agentId ? [creation.agentId] : [],
    ),
    hostSnapshot,
    csrf,
  );
  const now = useRailNow({
    creations: railCreations,
    names: new Map(
      (mutations?.entries<string>("conversation:") ?? [])
        .filter((entry) => entry.command === "conversation.name")
        .map((entry) => [parseKey(entry.key).id, entry.value]),
    ),
    store: conversationStore,
    snapshot,
    workspaces: listedWorkspaces,
    daemonSessions,
    // The rows say a lost connection only once its banner does, so a brief
    // drop does not flash every row.
    phase:
      phase === "stale" && !connectionNotice.shown ? "authenticated" : phase,
    closing,
    selectedAgentId,
    selectedId,
    search: location.search,
    icons,
  });
  // Live command results still show which agents are using the browser now.
  useEffect(() => journal?.subscribeTools(observeBrowserTool), [journal]);
  const runningIds = (snapshot?.agents ?? [])
    .filter((a) => a.activity === "running" || a.activity === "settling")
    .map((a) => a.agent_id)
    .join("\n");
  const browserRunning = useMemo(
    () => new Set(runningIds ? runningIds.split("\n") : []),
    [runningIds],
  );
  // One sound when a conversation becomes the person's turn, only in
  // the tab the person is using.
  useActiveDeviceReports(csrf);
  useAttentionSound({
    identity,
    yours: now.yours,
    retained: now.running,
    loaded:
      confirmedPreferences.loaded && confirmedPreferences.error !== "read",
    stale: phase === "stale",
    currentSound: async () =>
      identity && csrf
        ? currentSoundPreferences(identity, csrf)
        : confirmedPreferences.sound,
  });
  const quietChoice = {
    sort: confirmedPreferences.quiet_sort,
    workspace: confirmedPreferences.quiet_workspace,
    busy: !confirmedPreferences.loaded || !!confirmedPreferences.busy,
    error:
      confirmedPreferences.error === "quiet_sort" ||
      confirmedPreferences.error === "quiet_workspace",
    ...(identity && csrf
      ? {
          onSort: (sort: QuietSort) =>
            void chooseQuietSort(identity, sort, csrf),
          onWorkspace: (id: string | null) =>
            void chooseQuietWorkspace(identity, id, csrf),
        }
      : {}),
  };
  // Sinun vuorosi and Käynnissä each keep a narrowing of their own.
  const sectionChoice = (section: RailSection): SectionChoice => ({
    workspace: confirmedPreferences[`${section}_workspace`],
    busy: !confirmedPreferences.loaded || !!confirmedPreferences.busy,
    error: confirmedPreferences.error === `${section}_workspace`,
    ...(identity && csrf
      ? {
          onWorkspace: (id: string | null) =>
            void chooseSectionWorkspace(identity, section, id, csrf),
        }
      : {}),
  });
  const sectionChoices = {
    yours: sectionChoice("yours"),
    running: sectionChoice("running"),
  };
  type Agent = NonNullable<typeof snapshot>["agents"][number];
  type WorkspaceRecord = NonNullable<typeof snapshot>["workspaces"][number];
  // Closing an empty conversation is a pending command: the conversation
  // stays in the lists, dimmed and marked, until the daemon confirms it.
  const closeConversation = async (
    agent: Agent,
    origin: "conversation" | "home" = "conversation",
  ) => {
    if (
      !csrf ||
      !mutations ||
      phase !== "authenticated" ||
      mutations.get(closeKey(agent.agent_id)) ||
      !agent.agent_id.startsWith("pi:")
    )
      return false;
    const token = csrf;
    const route = `${location.pathname}${location.search}`;
    if (origin !== "home")
      navigate(`/workspaces/${agent.workspace_id}`, { replace: true });
    const result = await mutations.run({
      command: "conversation.close_empty",
      key: closeKey(agent.agent_id),
      value: true,
      send: (_id, signal) => sendCloseEmpty(agent.agent_id, token, signal),
      read: readCloseResult,
      confirmed: (reply) => {
        setDaemonSessions((old) =>
          old.filter((s) => s.agent_id !== agent.agent_id),
        );
        dispatch(
          hostChanged({
            kind: "closed",
            agent_id: agent.agent_id,
            cursor: reply.event_cursor,
          }),
        );
      },
      refused: t.app.closeRefused,
      reverted: t.app.closeReverted,
    });
    if (result.outcome === "login") requireLogin();
    else if (result.outcome === "uncertain") refresh();
    // A refusal reverts in place: back to the conversation, with the reason.
    else if (
      result.outcome === "refused" &&
      origin !== "home" &&
      `${window.location.pathname}${window.location.search}` ===
        `/workspaces/${agent.workspace_id}`
    )
      navigate(route, { replace: true });
    return result.outcome !== "refused" && result.outcome !== "login";
  };
  const closeProblem = mutations
    ?.problemsWith("conversation:")
    .find(([key]) => key.endsWith(":close"));
  // Workspace archive and restore are optimistic (ADR 0023): shown at once,
  // confirmed by the reply's change, reverted with a reason when refused.
  const changeVisibility = async (
    workspace: WorkspaceRecord,
    hidden: boolean,
  ) => {
    const id = workspace.workspace_id;
    const token = workspace.observation_token;
    if (
      !csrf ||
      !mutations ||
      phase !== "authenticated" ||
      !token ||
      workspace.mutation_state !== "allowed"
    )
      return false;
    const writeCSRF = csrf;
    const result = await mutations.run({
      command: "workspace.visibility",
      key: visibilityKey(id),
      value: hidden ? "hidden" : "visible",
      send: (commandId, signal) =>
        sendWorkspace(
          "workspace.visibility",
          {
            action: "visibility",
            workspace_id: id,
            observation_token: token,
            hidden,
          },
          writeCSRF,
          commandId,
          signal,
        ),
      read: readWorkspaceResult,
      confirmed: (reply) => {
        const change = workspaceChange(reply);
        if (change) dispatch(hostChanged(change));
        else refresh();
      },
      refused: hidden ? t.app.hideWorkspaceRefused : t.app.restoreRefused,
      reverted: hidden
        ? t.app.hideWorkspaceReverted
        : t.app.restoreWorkspaceReverted,
    });
    if (result.outcome === "login") requireLogin();
    // The next read is the receipt of a lost reply.
    if (result.outcome === "uncertain") refresh();
    return result.outcome !== "refused" && result.outcome !== "login";
  };
  const renameWorkspace = async (
    workspace: WorkspaceRecord,
    display: string,
  ) => {
    const id = workspace.workspace_id;
    const token = workspace.observation_token;
    if (
      !csrf ||
      !mutations ||
      phase !== "authenticated" ||
      !token ||
      workspace.mutation_state !== "allowed"
    )
      return;
    const writeCSRF = csrf;
    const result = await mutations.run({
      command: "workspace.rename",
      key: renameKey(id),
      value: display,
      send: (commandId, signal) =>
        sendWorkspace(
          "workspace.rename",
          {
            action: "settings",
            workspace_id: id,
            observation_token: token,
            display_name: display,
          },
          writeCSRF,
          commandId,
          signal,
        ),
      read: readWorkspaceResult,
      confirmed: (reply) => {
        const change = workspaceChange(reply);
        if (change) dispatch(hostChanged(change));
        else refresh();
        // The first rename gives the workspace its durable ID; its own
        // sound moves with it.
        if (reply.workspace_id !== id && identity)
          void moveWorkspaceSound(identity, id, reply.workspace_id, writeCSRF);
        if (
          reply.workspace_id !== id &&
          currentRoute.current.pathname === `/workspaces/${id}`
        )
          navigate(
            `/workspaces/${reply.workspace_id}${currentRoute.current.search}`,
            { replace: true },
          );
      },
      refused: t.app.renameRefused,
      reverted: t.app.renameReverted,
    });
    if (result.outcome === "login") requireLogin();
    if (result.outcome === "uncertain") refresh();
  };
  // Conversation archive and restore are optimistic as well. Leaving an
  // archived conversation happens at once; a refusal brings it back.
  const changeArchive = async (
    agent: Agent,
    archived: boolean,
    origin: "conversation" | "home" | "rail" | "foot" = "conversation",
    // Called once the host confirms the change, not on a lost reply.
    onConfirmed?: () => void,
    // The archive notice's undo: the scheduled wakes come back too.
    restoreWakes = false,
    // The row leaves the list now: once any question is answered yes.
    onLeave?: () => void,
    // The exact process-tool instances the person agreed to stop.
    stopProcesses?: ArchiveProcessStop[],
    // The exact unfinished Taskfleet workers the person agreed to stop.
    stopWorkers?: ArchiveWorkerStop[],
    // Archive without stopping any worker because their state was unread.
    skipWorkers = false,
    // The exact people whose access or invitation the person agreed to end.
    endSharing?: string[],
  ) => {
    const token = agent.observation_token;
    const pending = mutations?.get<Agent["archive"]>(
      archiveKey(agent.agent_id),
    )?.value;
    const current = pending ?? agent.archive;
    if (
      !csrf ||
      !mutations ||
      phase !== "authenticated" ||
      !token ||
      agent.archive === "unknown" ||
      current === "unknown" ||
      // A repeated press in the same direction shares the pending write;
      // the inverse enters the queue while the first write is pending.
      (current === "archived") === archived
    )
      return false;
    // A newer archive cancels a confirmed restore's return, even when the
    // route change is already under way. Each direction is sent in order, so
    // the host's previous_archive fence agrees with the earlier reply.
    if (archived && restoreReturn.current) {
      const { from, route } = restoreReturn.current;
      restoreReturn.current = undefined;
      const here = currentView();
      if (here === route || here === from)
        void navigate(from, { replace: true, flushSync: true });
    }
    const writeCSRF = csrf;
    const generation = identityGeneration.current;
    // A restore ends the notices of archives before it, not one made after.
    const noticeAsOf = noticeSeq.current;
    // Archiving cancels the conversation's pending wakes without asking: the
    // snapshot already names them, so the notice says so at once, and its
    // Palauta brings them back.
    const wakes = archived ? pendingWakeModels(agent, snapshot) : [];
    const fromRoute = currentView();
    const departureWaiting =
      archived && origin === "conversation"
        ? nextWaitingAfterArchive(
            now.yours.filter((row) => row.agentId.startsWith("pi:")),
            agent.agent_id,
          )
        : undefined;
    const scopeRoute =
      archived && origin === "conversation"
        ? (departureWaiting?.href ??
          `/workspaces/${agent.workspace_id}?conversation=new`)
        : currentView();
    let archiveSeq: number | undefined;
    if (archived) {
      // The row leaves now: the write below starts in this same turn, and
      // MutationLayer presents the archive over the snapshot at once. What
      // the conversation's helpers are is read in parallel and reported in
      // the notice, which then waits for × instead of its clock.
      onLeave?.();
      const wakeDetail = wakesArchiveDetail(wakes);
      setArchiveNotice({
        id: agent.agent_id,
        seq: ++noticeSeq.current,
        title: agentTitle(agent.title),
        route: fromRoute,
        scopeRoute,
        detail: wakeDetail,
        wakeDetail,
        reading: true,
      });
      if (origin === "conversation") {
        archiveFocusPending.current = agent.workspace_id;
        // The refusal belongs to this workspace. Commit the departure before
        // sending: a transition can leave the old conversation on screen long
        // after the URL changes, with nowhere to show the refusal.
        if (!departureWaiting) {
          if (visible.some((w) => w.workspace_id === agent.workspace_id)) {
            openNewConversation(agent.workspace_id, { flushSync: true });
          } else {
            setCreationViews((old) => ({
              ...old,
              [agent.workspace_id]: { route: "new", deferred: true },
            }));
            void navigate(scopeRoute, { flushSync: true });
          }
        } else {
          void navigate(departureWaiting.href, { flushSync: true });
        }
      }
      const seq = noticeSeq.current;
      archiveSeq = seq;
      void readArchiveHelpers(
        agent.agent_id,
        (agent.spinoffs_working ?? 0) + (agent.spinoffs_idle ?? 0) > 0,
      ).then((read) => {
        if (
          !read ||
          generation !== identityGeneration.current ||
          sessionBinding.current !== writeCSRF
        )
          return;
        const detail =
          [wakeDetail, helpersArchiveDetail(read.runs, read.incomplete)]
            .filter(Boolean)
            .join(factSeparator()) || undefined;
        setArchiveNotice((notice) =>
          notice?.id === agent.agent_id && notice.seq === seq && !notice.problem
            ? {
                ...notice,
                reading: false,
                ...(notice.stoppedWorkers?.length || notice.workersSkipped
                  ? {}
                  : { detail }),
              }
            : notice,
        );
      });
    }
    const result = await mutations.run({
      command: "conversation.archive",
      key: archiveKey(agent.agent_id),
      queue: "all",
      value: archived ? "archived" : "active",
      send: (commandId, signal) =>
        sendArchive(
          agent.agent_id,
          // The daemon resolves the conversation's own directory: a
          // worktree conversation's is its place.
          agent.worktree_id ?? agent.workspace_id,
          token,
          archived,
          writeCSRF,
          commandId,
          signal,
          restoreWakes,
          stopProcesses,
          stopWorkers,
          skipWorkers,
          endSharing,
        ),
      read: (response, commandId) =>
        readArchiveResult(response, agent.agent_id, archived, commandId),
      confirmed: (reply) => {
        onConfirmed?.();
        if (archived) {
          setArchiveNotice((notice) => {
            if (notice?.id !== agent.agent_id || notice.seq !== archiveSeq)
              return notice;
            const stoppedWorkers = reply.stopped_workers ?? [];
            const sharingEnded = reply.sharing_ended ?? [];
            const skipped = reply.workers_skipped === true;
            return {
              ...notice,
              ...(reply.stopped_processes?.length
                ? { stoppedProcesses: reply.stopped_processes }
                : {}),
              ...(stoppedWorkers.length
                ? { stoppedWorkers: stoppedWorkers }
                : {}),
              ...(sharingEnded.length ? { sharingEnded } : {}),
              ...(skipped ? { workersSkipped: true } : {}),
              ...(stoppedWorkers.length || skipped
                ? {
                    detail: notice.wakeDetail,
                    reading: false,
                  }
                : {}),
            };
          });
        }
        if (!archived)
          setArchiveNotice((notice) =>
            notice?.id === agent.agent_id && notice.seq <= noticeAsOf
              ? undefined
              : notice,
          );
        dispatch(
          hostChanged({
            kind: "archive",
            agent_id: agent.agent_id,
            archive: reply.archive,
            cursor: reply.event_cursor,
          }),
        );
        if (
          generation === identityGeneration.current &&
          sessionBinding.current === writeCSRF
        ) {
          setHelperRestores((old) => {
            const ids = new Set(old.binding === writeCSRF ? old.ids : []);
            if (archived) ids.delete(agent.agent_id);
            else ids.add(agent.agent_id);
            return { binding: writeCSRF, ids };
          });
        }
      },
      refused: (reason, code, details) => {
        if (code === "archive_stale") return t.app.archiveStale;
        if (code === "handoff_in_progress") return t.app.archiveHandoffPending;
        if (archived) {
          const specific = archiveProcessRefusal(code, details);
          if (specific) return specific;
        }
        return archived
          ? t.app.archiveConversationRefused(reason)
          : t.app.restoreRefused(reason);
      },
      reverted: archived
        ? t.app.archiveConversationReverted
        : t.app.restoreConversationReverted,
    });
    const details =
      archived &&
      result.outcome === "refused" &&
      (result.code === "process_stop_required" ||
        result.code === "worker_stop_required" ||
        result.code === "sharing_end_required" ||
        result.code === "worker_state_unknown")
        ? readArchiveRefusalDetails(result.details)
        : undefined;
    const questionProcesses = details?.processes ?? [];
    const questionWorkers = details?.workers ?? [];
    const questionParticipants = details?.participants ?? [];
    const unreadableWorkers =
      archived &&
      result.outcome === "refused" &&
      result.code === "worker_state_unknown";
    if (
      unreadableWorkers ||
      questionProcesses.length > 0 ||
      questionWorkers.length > 0 ||
      questionParticipants.length > 0
    ) {
      // The daemon decides whether to ask. Nothing stopped; the row and
      // conversation are back in place, and the refusal is the question.
      mutations.dismiss(archiveKey(agent.agent_id));
      if (archiveSeq !== undefined)
        setArchiveNotice((notice) =>
          notice?.id === agent.agent_id && notice.seq === archiveSeq
            ? undefined
            : notice,
        );
      if (origin === "conversation" && currentView() === scopeRoute)
        void navigate(fromRoute, { replace: true, flushSync: true });
      setArchiveQuestion({
        agent,
        origin,
        processes: questionProcesses,
        workers: questionWorkers,
        participants: questionParticipants,
        unreadableWorkers,
        skipWorkers,
        fromRoute,
        onLeave,
      });
      // The dialog is the feedback, not a failed archive for a card.
      return true;
    }
    if (result.outcome === "login") requireLogin();
    if (
      result.outcome === "uncertain" ||
      (result.outcome === "refused" && result.code === "archive_stale")
    )
      refresh();
    const refusedAfterStops =
      result.outcome === "refused" &&
      archived &&
      (result.code === "archive_process_stop_failed" ||
        result.code === "archive_worker_stop_failed" ||
        result.code === "archive_pi_stop_failed" ||
        result.code === "archive_commit_failed");
    if (
      refusedAfterStops &&
      origin === "conversation" &&
      currentView() === scopeRoute
    )
      void navigate(fromRoute, { replace: true, flushSync: true });
    const processSpecific =
      archived &&
      result.outcome === "refused" &&
      archiveProcessRefusal(result.code, result.details) !== undefined;
    // The notice, if any, stays and says why; the conversation is back. A
    // home card shows its own refusal.
    // A refusal shows in the view that asked, or where this conversation's
    // undo offer has travelled; it never raises a banner in another view.
    if (result.outcome === "refused" && origin !== "home") {
      const view = currentView();
      setArchiveNotice((notice) =>
        view === scopeRoute ||
        (notice?.id === agent.agent_id && !notice.problem)
          ? {
              id: agent.agent_id,
              seq:
                notice?.id === agent.agent_id
                  ? notice.seq
                  : ++noticeSeq.current,
              title: agentTitle(agent.title),
              route: fromRoute,
              scopeRoute: view,
              placement: origin === "foot" ? "foot" : undefined,
              problem: result.text,
              problemOnly: processSpecific,
              wanted: archived ? "archived" : "active",
            }
          : notice,
      );
    }
    return result.outcome !== "refused" && result.outcome !== "login";
  };
  // Leaving settings rereads the default: a credential or Pi sign-in there can
  // change it without a model save.
  const settingsWasOpen = useRef(defaultSettingsOpen);
  useEffect(() => {
    if (settingsWasOpen.current && !defaultSettingsOpen)
      setDefaultRefresh((value) => value + 1);
    settingsWasOpen.current = defaultSettingsOpen;
  }, [defaultSettingsOpen]);
  // The sidebar's + needs the default agent's admission observation. Read it
  // once per identity, then again only on a confirmed default save, a return
  // from settings or an explicit recheck: the catalog helper costs Pi's whole
  // model runtime, so route entry and snapshots do not trigger it. This read
  // writes no default.
  const defaultObserved = useRef<number>(-1);
  useEffect(() => {
    if (phase !== "authenticated" || !identity || syntheticDemo) return;
    if (
      defaultStart?.identity === identity &&
      defaultObserved.current === defaultRefresh
    )
      return;
    setDefaultReadFailed(false);
    const controller = new AbortController();
    void readUntilAnswered(
      (signal) => loadPiModels(signal),
      controller.signal,
      (failures) => {
        if (failures >= 3) setDefaultReadFailed(true);
      },
    )
      .then((models) => {
        if (controller.signal.aborted) return;
        const chosen = models.models.find(
          (model) =>
            model.id === models.default_model &&
            (model.provider ?? "openai-codex") ===
              (models.default_provider ?? "openai-codex"),
        );
        defaultObserved.current = defaultRefresh;
        setDefaultReadFailed(false);
        setDefaultStart({
          identity,
          blocked: !!refused(chosen),
          unavailable: models.catalog_status === "unavailable",
        });
      })
      .catch(() => {
        // Aborted with the page or identity; a later read starts cleanly.
      });
    return () => controller.abort();
  }, [identity, phase, defaultRefresh, defaultStart]);
  const antigravityEnabled =
    !syntheticDemo && !!confirmedPreferences.experimental[acpFeature];
  // Paused by a site rule, a turn in progress still ends in its own page.
  const antigravityShown =
    antigravityEnabled ||
    (!syntheticDemo && !!confirmedPreferences.experimentalPaused[acpFeature]);
  const workspaceSignIn = (id: string) => {
    const entry = snapshot?.workspaces.find(
      (w) =>
        w.workspace_id === id || w.worktrees?.some((p) => p.worktree_id === id),
    );
    return (
      entry && choiceForWorkspace(snapshot?.workspace_subscriptions, entry)
    );
  };
  const usesPersonalAI = (id: string) =>
    !(
      workspaceSignIn(id)?.choice === "assigned" ||
      workspaceSignIn(id)?.choice === "choose"
    );
  const canChooseACP = (workspaceId: string) =>
    usesPersonalAI(workspaceId) &&
    antigravityEnabled &&
    !!csrf &&
    phase === "authenticated" &&
    snapshot?.write_state !== "read_only" &&
    workspaces.some(
      (w) =>
        w.workspace_id === workspaceId &&
        w.visibility !== "hidden" &&
        w.mutation_state === "allowed" &&
        w.facts.some(
          (f) => f.source === "filesystem" && f.state === "confirmed",
        ),
    );
  const interactiveCreateReason = (workspaceId: string) =>
    canChooseACP(workspaceId) ? "" : createReason(workspaceId);
  const createBlock = (workspaceId: string) => {
    if (
      !csrf ||
      phase !== "authenticated" ||
      snapshot?.write_state === "read_only"
    )
      return "createNeedsConnection";
    if (createPending.has(workspaceId)) return "createPending";
    if (
      identity &&
      sessionStorage.getItem(`nah:${identity}:uncertain:${workspaceId}`)
    )
      return "createUncertain";
    if (!usesPersonalAI(workspaceId)) return;
    if (defaultStart?.identity !== identity)
      return defaultReadFailed ? "modelsUnconfirmed" : "loadingDefaultAgent";
    if (defaultStart?.unavailable) return "modelsUnconfirmed";
  };
  const createReason = (workspaceId: string) => {
    const block = createBlock(workspaceId);
    return block ? t.app[block] : "";
  };
  const focusNewField = () => {
    document
      .querySelector<HTMLTextAreaElement>(".ah-composer textarea")
      ?.focus({ preventScroll: true });
  };
  /** Opens the new shell's empty message field. No conversation or agent is
   * created before the person writes and sends. */
  const openNewConversation = (
    workspaceId?: string,
    options?: {
      from?: string;
      text?: string;
      replace?: boolean;
      flushSync?: boolean;
    },
  ) => {
    if (aiGap && !snapshot?.workspace_subscriptions?.subscriptions.length)
      return void navigate("/workspaces");
    if (!identity) return;
    const currentWs =
      selectedId && visible.some((w) => w.workspace_id === selectedId)
        ? selectedId
        : undefined;
    const deferredNow =
      currentWs &&
      ["new", "new-worktree"].includes(conversationRoute ?? "") &&
      !!creationViews[currentWs]?.deferred &&
      !createPending.has(currentWs) &&
      !options?.text;
    if (deferredNow && !workspaceId && !options?.from) {
      focusNewField();
      return;
    }
    if (
      !options?.from &&
      !["new", "new-worktree"].includes(conversationRoute ?? "")
    ) {
      const originId =
        conversationRoute &&
        !["new", "new-worktree"].includes(conversationRoute)
          ? conversationRoute
          : selectedAgentId;
      const origin = originId ? conversationAgent(originId) : undefined;
      setNewPlaceBack(
        originId && origin
          ? {
              href: `${location.pathname}${location.search}`,
              name: agentTitle(origin.title),
            }
          : undefined,
      );
    }
    const placeVisible = placeWorkspaces.filter((w) => !w.hidden && !w.gone);
    let target = workspaceId;
    let why: PlaceWhy | undefined = "usual";
    let foundDraft = false;
    if (target) {
      if (!placeVisible.some((w) => w.id === target)) return;
      why = currentWs === target ? "here" : undefined;
    } else {
      const ordered = [
        ...quickIds(quickChoices.choices, placeVisible),
        ...placeVisible.map((w) => w.id),
      ];
      const withDraft = ordered.find(
        (id) =>
          !!sessionStorage.getItem(creationKeys(identity, id).draft)?.trim() ||
          !!recoveredCreationDraft(identity, id, undefined, "").trim() ||
          readKeptDrafts(identity, id).length > 0,
      );
      if (withDraft) {
        target = withDraft;
        foundDraft = true;
        why =
          resolvePlace({
            choices: quickChoices.choices,
            visible: placeVisible,
            savedWs: withDraft,
          })?.why ?? "usual";
      } else if (currentWs) {
        target = currentWs;
        why = "here";
      } else {
        const place = resolvePlace({
          choices: quickChoices.choices,
          visible: placeVisible,
        });
        target = place?.ws;
        why = place?.why ?? "usual";
      }
      if (!target) {
        if (aiGap) return void navigate("/workspaces");
        navigate("/workspaces/first", {
          replace: options?.replace ?? false,
          flushSync: options?.flushSync,
        });
        return;
      }
    }
    if (aiGap && usesPersonalAI(target)) return void navigate("/workspaces");
    const key = creationKeys(identity, target).draft;
    if (options?.text !== undefined) {
      const previous = sessionStorage.getItem(key);
      if (
        options.from &&
        options.from !== target &&
        previous?.trim() &&
        previous !== options.text
      ) {
        const kept = [...readKeptDrafts(identity, target), previous];
        writeKeptDrafts(identity, target, kept);
        setKeptDrafts((old) => ({ ...old, [target]: kept }));
      }
      sessionStorage.setItem(key, options.text);
      if (options.from && options.from !== target)
        sessionStorage.removeItem(creationKeys(identity, options.from).draft);
      setResumedWs(undefined);
    } else {
      if (!sessionStorage.getItem(key)?.trim()) {
        const kept = readKeptDrafts(identity, target);
        if (kept.length) {
          sessionStorage.setItem(key, kept[0]);
          const rest = kept.slice(1);
          writeKeptDrafts(identity, target, rest);
          setKeptDrafts((old) => {
            const next = { ...old };
            if (rest.length) next[target] = rest;
            else delete next[target];
            return next;
          });
          foundDraft = true;
        }
      }
      foundDraft = foundDraft || !!sessionStorage.getItem(key)?.trim();
      setResumedWs(foundDraft ? target : undefined);
    }
    setNewPlaceWhy(why);
    setNewPlaceFrom(
      options?.from && options.from !== target
        ? newPlaceFrom?.to === options.from && newPlaceFrom?.from === target
          ? undefined
          : { to: target, from: options.from }
        : undefined,
    );
    // A settled earlier creation in this workspace is not this view: a
    // later + in the same workspace starts a fresh field and view.
    if (!createPending.has(target)) delete creationViewKeys.current[target];
    setCreationViews((old) => {
      if (createPending.has(target)) return old;
      // A settled creation is not this new field; only a pending creation
      // or one still waiting for dictation belongs to the view being opened.
      if (old[target]?.session && creationDictating === target) return old;
      return {
        ...old,
        [target]: { route: "new", deferred: true },
      };
    });
    // Opening a new conversation is the moment a better answer may replace
    // the order this page has kept; a place change within it is not.
    if (!options?.from) quickChoices.reload();
    navigate(`/workspaces/${target}?conversation=new`, {
      replace: options?.replace ?? false,
      flushSync: options?.flushSync,
    });
  };
  // / is arrival: the conversation that was open last
  // in this browser while it is still open, otherwise an empty new
  // conversation. Nothing is created and no agent starts on arrival.
  // Keep where the person was: an open conversation is the next arrival's
  // destination in this browser for this person.
  useEffect(() => {
    if (!identity) return;
    const entry = conversationAt(route.pathname, route.search);
    if (!entry) return;
    rememberConversation(identity, entry);
  }, [identity, route.pathname, route.search]);
  const arrivalResolved = useRef<string | undefined>(undefined);
  const openArrivalNewRef = useRef<() => void>(() => {});
  openArrivalNewRef.current = () =>
    openNewConversation(undefined, { replace: true });
  useEffect(() => {
    if (route.pathname !== "/") {
      arrivalResolved.current = undefined;
      recoveredArrival.current = false;
      return;
    }
    if (!confirmedPreferences.loaded) return;
    if (!snapshot || (phase !== "authenticated" && phase !== "stale")) return;
    // Finish the explicitly requested onboarding conversation before
    // choosing a default arrival. Leave its failure visible for retry.
    if (
      aiGap ||
      noteRequest ||
      noteBusy ||
      noteProblem ||
      recoveredArrival.current
    )
      return;
    const key = identity ?? "";
    if (arrivalResolved.current === key) return;
    const target = arrivalFor(key, {
      agents: snapshot.agents,
      workspaces: snapshot.workspaces,
      daemonSessions,
    });
    if (target.kind === "conversation") {
      arrivalResolved.current = key;
      markArrivalOpened(target.entry.id);
      markArrivalOpen();
      navigate(target.entry.href, { replace: true });
      return;
    }
    // Choosing the workspace of an automatic new conversation needs the
    // person's saved default, so wait for that read (or its failure) first.
    if (!quickChoices.loaded) return;
    arrivalResolved.current = key;
    openArrivalNewRef.current();
  }, [
    route.pathname,
    confirmedPreferences.loaded,
    snapshot,
    phase,
    aiGap,
    noteRequest,
    noteBusy,
    noteProblem,
    identity,
    quickChoices.loaded,
    daemonSessions,
    navigate,
  ]);
  const startInteractive = (workspaceId: string) => {
    if (aiGap && usesPersonalAI(workspaceId))
      return void navigate("/workspaces");
    if (canChooseACP(workspaceId)) setNewChoiceWorkspace(workspaceId);
    else openNewConversation(workspaceId);
  };
  const newShellOpenRef = useRef<() => void>(() => {});
  newShellOpenRef.current = () => openNewConversation();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.code !== "KeyN" ||
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".ah-terminal-surface, .sb-viewer")) return;
      event.preventDefault();
      newShellOpenRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  // A worktree agent (ADR 0025) starts like any conversation, except that
  // its first message names the branch and the daemon makes the worktree.
  const startFromHome = (
    workspaceId: string,
    choice?: Choice,
    newWorktree?: string,
    startedGoal?: StartGoal,
    source?: ReturnedDraft,
  ) => {
    if (aiGap && usesPersonalAI(workspaceId)) {
      navigate("/workspaces");
      return false;
    }
    if (
      !csrf ||
      railStarting.current.has(workspaceId) ||
      createReason(workspaceId)
    )
      return false;
    const signIn = workspaceSignIn(workspaceId);
    if (signIn?.choice === "choose") {
      navigate(
        `/workspaces/${workspaceId}?conversation=${newWorktree === undefined ? "new" : "new-worktree"}`,
      );
      return false;
    }
    const assignedRevision =
      signIn?.choice === "assigned" ? signIn.revision : undefined;
    if (assignedRevision !== undefined) choice = undefined;
    // A goal chosen in the new conversation's field leaves its guide, name
    // and model for the conversation its first message starts.
    const goal = identity
      ? readGuide(creationGuideOwner(identity, workspaceId))?.goal
      : undefined;
    const chosenGoal =
      assignedRevision === undefined ? (startedGoal ?? goal) : undefined;
    if (
      assignedRevision === undefined &&
      !choice &&
      !chosenGoal?.model &&
      newWorktree === undefined &&
      defaultStart?.blocked &&
      !confirmedPreferences.workspaceModels[workspaceId]
    ) {
      setNewChoiceWorkspace(workspaceId);
      return false;
    }
    setNewChoiceWorkspace(undefined);
    railStarting.current.add(workspaceId);
    setCreatePending((old) => new Set(old).add(workspaceId));
    const person = identity;
    const version = identityGeneration.current;
    const current = () =>
      currentIdentity.current === person &&
      identityGeneration.current === version;
    const uncertainKey = `nah:${person}:uncertain:${workspaceId}`;
    const modelKey =
      person && (newWorktree !== undefined || choice)
        ? draftModelKey(
            person,
            workspaceId,
            newWorktree !== undefined ? "new-worktree" : "new",
          )
        : undefined;
    // Hand the choice over with the create request. Even if its reply is lost,
    // a later draft must not reuse it. Only a definite refusal gives it back.
    if (modelKey) writeDraftModelChoice(modelKey);
    setRailStartError("");
    // A handler from this opening composer can still run after the reply.
    // It may use only this attempt's target, never a later + in this workspace.
    let boundTarget: ReturnType<NonNullable<Creation["openingTarget"]>>;
    const openingTarget = () => (current() ? boundTarget : undefined);
    // Trying again after a refusal at the limit is counted for its card.
    setCreationViews((old) => ({
      ...old,
      [workspaceId]: {
        route: newWorktree === undefined ? "new" : "new-worktree",
        openingTarget,
        ...(old[workspaceId]?.capacity
          ? { tries: (old[workspaceId]?.tries ?? 0) + 1 }
          : {}),
      },
    }));
    const pendingRoute = `/workspaces/${workspaceId}?conversation=${newWorktree === undefined ? "new" : "new-worktree"}`;
    let creationKey: string | undefined;
    const pendingCreation = person
      ? rememberPendingCreation(
          person,
          workspaceId,
          assignedRevision === undefined
            ? undefined
            : { assignmentRevision: assignedRevision },
          source,
        )
      : Promise.resolve(undefined);
    navigate(pendingRoute);
    // A conversation started from a start-page goal is named after it.
    const name = chosenGoal ? goalConversationName(chosenGoal) : undefined;
    void pendingCreation
      .then((key) => {
        creationKey = key;
        return createTracked(
          workspaceId,
          csrf,
          uncertainKey,
          current,
          choice ??
            (chosenGoal?.model
              ? {
                  goal_model: chosenGoal.model,
                  thinking: chosenGoal.thinking,
                }
              : undefined),
          newWorktree,
          name,
          undefined,
          creationKey,
          assignedRevision,
        );
      })
      .then((session) => {
        if (!session || !current()) return;
        // The new conversation takes over what was written meanwhile.
        if (person) {
          if (
            !adoptCreation(person, workspaceId, session.agent_id, creationKey)
          ) {
            setCreationViews((old) => ({
              ...old,
              [workspaceId]: {
                ...old[workspaceId],
                problem: t.app.firstMessageBindingFailed,
                retryBinding: true,
              },
            }));
            refresh();
            return;
          }
          if (creationKey)
            boundTarget = { agentId: session.agent_id, creationKey };
          void flushFirstMessages(person, csrf, current, session.agent_id);
          adoptGuide(person, workspaceId, session.agent_id);
          // A goal chosen while it was being created names it now.
          const chosen = readGuide(guideOwner(person, session.agent_id))?.goal;
          const late = chosen ? goalConversationName(chosen) : undefined;
          if (late && late !== name)
            void renameConversation(
              session.agent_id,
              session.workspace_id,
              late,
              csrf,
            ).catch(() => {
              /* The automatic title then stands; the person can rename. */
            });
        }
        setDaemonSessions((old) => [...old, session]);
        refresh();
        setCreationViews((old) => ({
          ...old,
          [workspaceId]: { session, openingTarget },
        }));
      })
      .catch((error) => {
        if (!current()) return;
        if ((error as Error).message === "identity_lost") requireLogin();
        else {
          // A definite refusal (such as 429 capacity) created nothing: say
          // why and leave + usable. Only a lost reply or 5xx is uncertain.
          const refusal = error instanceof WriteRefused;
          if (person && creationKey) {
            if (refusal) returnPendingCreation(person, creationKey);
            else releasePendingCreation(person, creationKey);
          }
          if (refusal && modelKey && choice)
            writeDraftModelChoice(modelKey, choice);
          const message = refusal
            ? t.app.createRefused(
                error.code.startsWith("subscription_")
                  ? workspaceSubscriptionReason(error.code)
                  : refusalReason(error.code, error.status, error.rule),
              )
            : sessionStorage.getItem(uncertainKey)
              ? t.app.createUncertainNoResend
              : t.app.createSessionUnconfirmed;
          const capacity =
            refusal && (error as WriteRefused).code === "capacity_exceeded";
          setCreationViews((old) => ({
            ...old,
            [workspaceId]: {
              problem: message,
              refused: refusal || error instanceof FirstMessageStorageError,
              refusedAttempt: refusal ? creationKey : undefined,
              route: newWorktree === undefined ? "new" : "new-worktree",
              deferred: old[workspaceId]?.deferred,
              capacity,
              tries: capacity ? (old[workspaceId]?.tries ?? 0) : undefined,
            },
          }));
          if (
            `${currentRoute.current.pathname}${currentRoute.current.search}` !==
            pendingRoute
          )
            setRailStartError(message);
        }
      })
      .finally(() => {
        if (!current()) return;
        railStarting.current.delete(workspaceId);
        setCreatePending((old) => {
          const next = new Set(old);
          next.delete(workspaceId);
          return next;
        });
      });
    return true;
  };
  // A workspace made with "Luo työtila" gets one conversation, opened with
  // focus in its field (Jari 16.10.2026). The new workspace's ID is known only
  // once a snapshot shows it.
  const [autoStart, setAutoStart] = useState<{
    name: string;
    identity: string;
    route: string;
    until: number;
  }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new snapshot or default-agent observation can make the start possible.
  useEffect(() => {
    if (!autoStart) return;
    // Never pull the person away from somewhere they went meanwhile.
    if (
      autoStart.identity !== identity ||
      Date.now() > autoStart.until ||
      `${route.pathname}${route.search}` !== autoStart.route
    ) {
      setAutoStart(undefined);
      return;
    }
    const created = snapshot?.workspaces.find(
      (w) => w.name === autoStart.name && w.presence === "present",
    );
    if (!created || createReason(created.workspace_id)) return;
    setAutoStart(undefined);
    startFromHome(created.workspace_id);
  }, [autoStart, snapshot, identity, defaultStart, csrf, phase, route]);
  // Conversation links (app/conversationLink.ts): `/new/<workspace>` opens
  // a new conversation in that workspace, as its + does. The link's message
  // goes into the new conversation's draft only when the person allows links
  // (Settings › Vaaralliset toiminnot); otherwise it stays in this tab's
  // memory until Settings closes with links allowed, and a draft the person
  // already has there is never overwritten.
  const linksAllowed = !!confirmedPreferences.risky["conversation-links"];
  const [linkMissing, setLinkMissing] = useState<{
    path: string;
    name: string;
    message: LinkMessage;
  }>();
  const linkHandled = useRef<string | undefined>(undefined);
  /** Opens the new conversation a link asked for, leaving the message for
   * it as the person's choice allows. */
  const arriveByLink = (workspace: WorkspaceRecord, message: LinkMessage) => {
    if (!identity) return;
    forgetConversationLink();
    setLinkMissing(undefined);
    const ws = workspace.workspace_id;
    const owner = creationGuideOwner(identity, ws);
    const key = creationKeys(identity, ws).draft;
    const arrival: LinkArrival = {
      hidden: workspace.visibility === "hidden" || undefined,
    };
    if (message.kind === "text" && !linksAllowed)
      arrival.link = { state: "held", text: message.text };
    else if (message.kind === "text" && sessionStorage.getItem(key)?.trim())
      arrival.link = { state: "card", text: message.text };
    else if (message.kind === "text") {
      // Like the home view's request to an agent: the draft waits in the
      // new conversation's field, unsent, with no goal naming it.
      setGuide(owner, undefined);
      sessionStorage.setItem(key, message.text);
      prepareField(owner, {
        text: message.text,
        start: message.text.length,
        end: message.text.length,
      });
      arrival.link = { state: "mark" };
    } else if (message.kind === "dropped" && linksAllowed)
      arrival.link = {
        state: "dropped",
        reason: message.reason,
        length: message.length,
      };
    setLinkArrival(owner, arrival);
    // The link's address is replaced, so Back does not open it again. A
    // start that cannot go ahead now (no connection, models unconfirmed)
    // leaves the workspace page, whose + then carries the message.
    navigate(`/workspaces/${ws}`, { replace: true });
    if (!createReason(ws)) startFromHome(ws);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new snapshot, preference or default-agent observation can make the start possible.
  useEffect(() => {
    if (!isLinkRoute(route.pathname) || linkHandled.current === route.key)
      return;
    if (
      phase !== "authenticated" ||
      !snapshot ||
      !identity ||
      !csrf ||
      !confirmedPreferences.loaded ||
      source !== "confirmed"
    )
      return;
    const link = conversationLinkAt(route.pathname);
    const name = linkWorkspaceName(route.pathname) ?? "";
    const workspace = findLinkWorkspace(snapshot.workspaces, name);
    if (!workspace) {
      setLinkMissing({ path: route.pathname, name, message: link.message });
      return;
    }
    // The + waits for the default agent's observation; so does the link.
    if (
      defaultStart?.identity !== identity ||
      createPending.has(workspace.workspace_id)
    )
      return;
    linkHandled.current = route.key;
    arriveByLink(workspace, link.message);
  }, [
    route,
    phase,
    snapshot,
    identity,
    csrf,
    confirmedPreferences.loaded,
    source,
    defaultStart,
    createPending,
    linksAllowed,
  ]);
  // A message held while links were not allowed goes to its conversation
  // once they are and Settings, which lies over it, has closed.
  const underSettings = !!settingsOver;
  useEffect(() => {
    if (linksAllowed && !underSettings) releaseHeldLinks();
  }, [linksAllowed, underSettings]);
  // A worktree's run names the conversation that started it; the workspace
  // page's worktree section shows its title and whether it is archived.
  const ownerConversation = (id: string) => {
    const a = snapshot?.agents.find((agent) => agent.agent_id === id);
    if (!a) return undefined;
    return {
      id,
      title: agentTitle(a.title),
      href: browserOwned(a, daemonSessions)
        ? `/workspaces/${a.workspace_id}?conversation=${a.agent_id}`
        : `/agents/${a.agent_id}`,
      archived: a.archive === "archived",
    };
  };
  const shellNoticeItems = useNewShellNoticeItems({
    snapshot,
    source,
    visibleCount: visible.length,
    csrf: syntheticDemo || phase !== "authenticated" ? undefined : csrf,
    onRefresh: manualRefresh,
    onRestored: refresh,
    runLink: (row) => {
      if (!row.owner_conversation_id || !row.run_id) return undefined;
      const owner = ownerConversation(row.owner_conversation_id);
      return owner?.href.startsWith("/workspaces/")
        ? `${owner.href}&spinoff=${encodeURIComponent(row.run_id)}`
        : undefined;
    },
  });
  // A schedule's run, maker or "change in a conversation" opens here.
  const openScheduleConversation = (
    id: string,
    workspaceId: string,
    entryKey?: string,
  ) => {
    if (id === "new") {
      openNewConversation(workspaceId);
      return;
    }
    const target = ownerConversation(id)?.href ?? `/agents/${id}`;
    void navigate(
      entryKey
        ? `${target}${target.includes("?") ? "&" : "?"}entry=${encodeURIComponent(entryKey)}`
        : target,
    );
  };
  const returnConversations: HomeConversation[] = (snapshot?.agents ?? [])
    .filter(
      (a) =>
        a.archive !== "archived" &&
        snapshot?.workspaces.some(
          (w) => w.workspace_id === a.workspace_id && w.presence === "present",
        ),
    )
    .map((a) => {
      const workspace = snapshot?.workspaces.find(
        (w) => w.workspace_id === a.workspace_id,
      );
      const daemonSession = browserOwned(a, daemonSessions);
      const status = now.statuses.get(a.agent_id);
      return {
        id: a.agent_id,
        workspaceId: a.workspace_id,
        status,
        revision: a.changed_at ?? a.observation_token,
        href: daemonSession
          ? `/workspaces/${a.workspace_id}?conversation=${a.agent_id}`
          : `/agents/${a.agent_id}`,
        title: agentTitle(a.title),
        workspace: workspace?.display_name ?? workspace?.name ?? "",
        browserSession: daemonSession,
        history: a.history,
        process: phase === "stale" ? "stale" : a.process,
        command: status?.command,
        liveActivity:
          phase === "stale"
            ? undefined
            : a.activity === "running"
              ? a.live_tail.at(-1)?.kind
              : undefined,
        runActive: status?.runActive ?? a.run_active,
        waitingOn: phase === "stale" ? undefined : a.waiting_on,
        spinoffsWorking: phase === "stale" ? undefined : a.spinoffs_working,
        wakeAt:
          phase === "stale" || !a.wakes?.[0]
            ? undefined
            : Date.parse(a.wakes[0].at),
        pendingQuestion: phase !== "stale" && !!a.pending_question,
        pendingLabel: closing.has(a.agent_id) ? t.app.closing : undefined,
        worktree: a.worktree_id
          ? (() => {
              const place = workspace?.worktrees?.find(
                (w) => w.worktree_id === a.worktree_id,
              );
              const git = place?.git_summary;
              return {
                branch: place?.branch ?? git?.branch,
                base: git?.base?.name,
                ahead: git?.base?.ahead,
                behind: git?.base?.behind,
                dirty: git?.dirty_count,
                merged: worktreeMerged(place),
              };
            })()
          : undefined,
      };
    });
  const cardArchiveReason = (conversation: ReturnConversation) => {
    const agent = snapshot?.agents.find((a) => a.agent_id === conversation.id);
    if (
      !csrf ||
      phase !== "authenticated" ||
      snapshot?.write_state === "read_only"
    )
      return t.app.archiveUnavailable;
    if (closing.has(conversation.id)) return t.app.closingInProgress;
    if (!agent?.observation_token || agent.archive !== "active")
      return t.app.archiveStateUnconfirmed;
    if (conversation.process === "terminal_observed_live")
      return t.app.writerRunning;
    if (
      conversation.runActive ||
      agent.run_active ||
      conversation.command === "accepted" ||
      agent.activity === "running"
    )
      return t.app.waitTurn;
    if (
      conversation.process === "daemon_managed_live" &&
      conversation.command !== "idle"
    )
      return t.app.processUnconfirmed;
    return "";
  };
  // A conversation whose Pi has written no history yet has nothing to keep
  // in the archive: putting it away closes it. The status read proves the
  // first entry before the catalog does, right after the first reply.
  const putAway = (
    id: string,
    origin: "home" | "conversation" | "rail",
    leave?: () => void,
  ) => {
    const agent = snapshot?.agents.find((a) => a.agent_id === id);
    if (!agent) return Promise.resolve(false);
    const status = conversationStore?.readMetadata().statuses.get(id);
    if (agent.history === "missing" && status?.native_history !== "present") {
      leave?.();
      return closeConversation(
        agent,
        origin === "conversation" ? origin : "home",
      );
    }
    return changeArchive(agent, true, origin, undefined, false, leave);
  };
  const archiveFromCard = (id: string) => putAway(id, "home");
  // A rail row is archived like a home card, but the refusal shows in the
  // archive notice, and the open conversation is left as from its own page.
  const closeCreation = (ws: string) => {
    const view = creationViews[ws];
    if (!view?.refused) return;
    if (identity && view.refusedAttempt)
      discardRefusedCreation(identity, view.refusedAttempt);
    setRailStartError("");
    if (
      selectedId === ws &&
      ["new", "new-worktree"].includes(openConversation ?? "")
    )
      navigate(`/workspaces/${ws}`, { replace: true });
    setCreationViews((old) => {
      const next = { ...old };
      delete next[ws];
      return next;
    });
    for (const key of Object.values(creationKeys(identity ?? "", ws)))
      sessionStorage.removeItem(key);
    setNewPlaceFrom(undefined);
    setNewPlaceBack(undefined);
    setResumedWs((old) => (old === ws ? undefined : old));
    if (identity && creationViews[ws].route)
      writeDraftModelChoice(
        draftModelKey(
          identity,
          ws,
          creationViews[ws].route === "new-worktree" ? "new-worktree" : "new",
        ),
      );
    setGuide(creationGuideOwner(identity ?? "", ws), undefined);
    // A link's message closes with the creation it came for, not the next +.
    setLinkArrival(creationGuideOwner(identity ?? "", ws), {});
  };
  const railArchive = {
    closes: (id: string) => {
      if (id.startsWith("new:")) return true;
      const agent = snapshot?.agents.find((a) => a.agent_id === id);
      const status = conversationStore?.readMetadata().statuses.get(id);
      if (!agent)
        return Object.values(creationViews).some(
          (view) => view.session?.agent_id === id,
        );
      return (
        agent.history === "missing" && status?.native_history !== "present"
      );
    },
    reason: (id: string) => {
      if (id.startsWith("new:"))
        return creationViews[id.slice(4)]?.refused
          ? ""
          : t.app.archiveStateUnconfirmed;
      const conversation = returnConversations.find((c) => c.id === id);
      return conversation
        ? cardArchiveReason(conversation)
        : t.app.archiveUnavailable;
    },
    run: (id: string, leave?: () => void) => {
      if (id.startsWith("new:")) {
        leave?.();
        return closeCreation(id.slice(4));
      }
      const open = selectedAgentId === id || openConversation === id;
      void putAway(id, open ? "conversation" : "rail", leave);
    },
  };
  // Nosta and Ei nyt (raise-to-your-turn): the person's daemon
  // keeps the mark, so it shows at once here and on their other devices.
  const changeTurn = (id: string, action: "raise" | "lower" | "not_now") => {
    const agent = snapshot?.agents.find((a) => a.agent_id === id);
    if (!agent || !csrf || !mutations || phase !== "authenticated") return;
    const token = csrf;
    const mark = action === "raise" ? "raised" : "not_now";
    // Ei nyt holds until a reply other than the one there now.
    const reply = mark === "not_now" ? agent.last_reply?.id : undefined;
    const at = new Date().toISOString();
    void mutations
      .run({
        command: "conversation.turn",
        key: turnMarkKey(id),
        value:
          mark === "raised"
            ? { state: "raised", at }
            : { state: "not_now", at, ...(reply ? { reply_id: reply } : {}) },
        send: (_commandId, signal) =>
          sendTurnMark(id, mark, reply, token, signal),
        read: (response) => readTurnMarkResult(response, id, mark),
        confirmed: (result) =>
          dispatch(
            hostChanged({
              kind: "turn",
              agent_id: id,
              turn_mark: result.turn_mark,
              cursor: result.event_cursor,
            }),
          ),
        refused: t.app.turnRefused,
      })
      .then((result) => {
        if (result.outcome === "login") requireLogin();
        if (result.outcome === "uncertain") refresh();
      });
  };
  // Up and down live only in the rail's rows (Jari 7.11.2026).
  const railTurn = { run: changeTurn };
  // A rename receipt can arrive before the first snapshot listing a newly
  // started conversation. Use the same cursor-fenced patch the store will
  // apply to that snapshot; don't fall back to the unnamed placeholder.
  const nameReceipt = (id: string) => {
    const change = hostChanges.find(
      (c) => c.kind === "name" && c.agent_id === id,
    );
    return change?.kind === "name" ? change.name : undefined;
  };
  // The shared overlay survives moving between the header and the rail, and
  // queues subsequent names for the same conversation behind the first.
  const saveConversationName = async (
    id: string,
    name: string,
    workspaceId?: string,
    undo = false,
  ) => {
    // A just-started conversation may not be listed in the snapshot yet.
    const agent = hostSnapshot?.agents.find((a) => a.agent_id === id);
    const place = agent?.worktree_id ?? agent?.workspace_id ?? workspaceId;
    if (!place || !csrf || !mutations) return;
    const key = conversationNameKey(id);
    // Undo must not turn a refused attempt or a generated placeholder
    // into the conversation's native name. The host cannot clear a name.
    const previous =
      agent?.title.source === "native_session"
        ? agent.title.display
        : !agent
          ? nameReceipt(id)
          : undefined;
    setNameUndo(
      !undo &&
        previous &&
        previous !== name &&
        conversationName(previous) === previous
        ? { layer: mutations, id, name, previous }
        : undefined,
    );
    const result = await mutations.run({
      command: "conversation.name",
      key,
      value: name,
      send: (_commandId, signal) =>
        sendConversationName(id, place, name, csrf, signal),
      read: readConversationName,
      confirmed: (reply) =>
        dispatch(
          hostChanged({
            kind: "name",
            agent_id: id,
            name,
            cursor: reply.event_cursor,
          }),
        ),
      refused: (reason, code) =>
        code === "writer_conflict" ||
        code === "controller_unavailable" ||
        code === "name_write_failed"
          ? nameRefusal(code)
          : t.app.renameRefused(reason),
      reverted: textNow(namingText).differentSavedName,
    });
    if (result.outcome === "login") requireLogin();
    if (result.outcome === "uncertain") refresh();
  };
  const railRename = {
    reason: (id: string) => {
      const agent = snapshot?.agents.find((a) => a.agent_id === id);
      if (
        !csrf ||
        phase !== "authenticated" ||
        snapshot?.write_state === "read_only"
      )
        return t.app.renameUnavailable;
      if (!agent) return t.app.conversationNotFound;
      if (agent.process === "terminal_observed_live")
        return t.app.writerRunning;
      return "";
    },
    save: saveConversationName,
    state: (id: string, workspaceId?: string) => {
      const key = conversationNameKey(id);
      const pending = mutations?.get<string>(key);
      const rejected = mutations?.rejected<string>(key);
      const observation = hostSnapshot?.agents.find(
        (a) => a.agent_id === id,
      )?.title;
      const confirmedName = observation ? undefined : nameReceipt(id);
      const actual =
        observation?.source === "native_session"
          ? observation.display
          : confirmedName;
      return {
        pending,
        confirmedName,
        rejected: rejected && {
          name: rejected.value,
          reason: rejected.text,
          savedName: actual,
          retry: () =>
            void saveConversationName(id, rejected.value, workspaceId),
          dismiss: () => mutations?.dismiss(key),
        },
        undo:
          nameUndo &&
          nameUndo.layer === mutations &&
          nameUndo.id === id &&
          !rejected &&
          (pending?.value ?? actual) === nameUndo.name
            ? {
                name: nameUndo.previous,
                run: () =>
                  void saveConversationName(
                    id,
                    nameUndo.previous,
                    workspaceId,
                    true,
                  ),
              }
            : undefined,
      };
    },
  };
  // An empty worktree agent (ADR 0025), from the workspace page's icon row.
  const newWorktree = (ws: WorkspaceRecord) =>
    !createReason(ws.workspace_id) &&
    !syntheticDemo &&
    phase === "authenticated" &&
    csrf &&
    snapshot?.write_state !== "read_only" &&
    ws.mutation_state === "allowed"
      ? (id: string) => {
          // A settled earlier creation in this workspace is not
          // this one; a pending or uncertain one still is.
          if (!createPending.has(id))
            setCreationViews((old) => {
              if (!old[id]?.session && !old[id]?.rechecked && !old[id]?.refused)
                return old;
              const next = { ...old };
              delete next[id];
              return next;
            });
          navigate(`/workspaces/${id}?conversation=new-worktree`);
        }
      : undefined;
  const workspacePage = (ws: WorkspaceRecord) =>
    conversationStore ? (
      <WorkspacePage
        key={ws.workspace_id}
        onVisibility={(hidden) => changeVisibility(ws, hidden)}
        visibilityPhase={mutations?.get(visibilityKey(ws.workspace_id))?.phase}
        visibilityProblem={
          visibilityProblem?.id === ws.workspace_id
            ? visibilityProblem.text
            : undefined
        }
        onRename={(display) => void renameWorkspace(ws, display)}
        conversationProblem={closeProblem?.[1]}
        onDismissProblem={
          closeProblem ? () => mutations?.dismiss(closeProblem[0]) : undefined
        }
        renamePhase={mutations?.get(renameKey(ws.workspace_id))?.phase}
        renameProblem={mutations?.problem(renameKey(ws.workspace_id))}
        onArchive={archiveFromCard}
        archiveReason={cardArchiveReason}
        workspace={ws}
        conversations={returnConversations.filter(
          (c) => c.workspaceId === ws.workspace_id,
        )}
        turns={now.counts.get(ws.workspace_id)}
        csrf={
          phase === "authenticated" && snapshot?.write_state !== "read_only"
            ? csrf
            : undefined
        }
        identity={identity}
        startReason={createReason(ws.workspace_id)}
        onNewInteractive={startInteractive}
        antigravity={antigravityShown && phase === "authenticated"}
        startCatalogUnavailable={
          createBlock(ws.workspace_id) === "modelsUnconfirmed"
        }
        onRecheckCreation={
          identity &&
          canRecheckCreation(`nah:${identity}:uncertain:${ws.workspace_id}`)
            ? manualRefresh
            : undefined
        }
        defaultUnavailable={
          defaultStart?.identity === identity && !!defaultStart?.unavailable
        }
        onRefreshDefault={() => setDefaultRefresh((value) => value + 1)}
        defaultRefused={
          defaultStart?.identity === identity &&
          !!defaultStart?.blocked &&
          !confirmedPreferences.workspaceModels[ws.workspace_id]
        }
        onNewChoice={
          !createReason(ws.workspace_id)
            ? (id, choice) => startFromHome(id, choice)
            : undefined
        }
        onNew={
          !createReason(ws.workspace_id) &&
          !syntheticDemo &&
          phase === "authenticated" &&
          csrf &&
          snapshot?.write_state !== "read_only" &&
          ws.mutation_state === "allowed" &&
          ws.facts.some(
            (f) => f.source === "filesystem" && f.state === "confirmed",
          )
            ? (id, goal) => {
                if (!goal) {
                  openNewConversation(id);
                  return true;
                }
                return startFromHome(id, undefined, undefined, goal);
              }
            : undefined
        }
        onNewWorktree={newWorktree(ws)}
        ownerConversation={ownerConversation}
        onRestoreConversation={(id) => {
          const agent = snapshot?.agents.find((a) => a.agent_id === id);
          return agent ? changeArchive(agent, false) : Promise.resolve(false);
        }}
        icon={icons?.get(ws.workspace_id)}
        onIconChanged={(change) => dispatch(hostChanged(change))}
        onLogin={requireLogin}
        refresh={refresh}
        onDeleted={(outcome) => {
          setTrashOutcome(outcome);
          navigate("/workspaces");
        }}
      />
    ) : null;
  // A forced Pi sign-in returns to the view that opened it, whether it
  // finished or the person went back: the settings section with focus on the
  // signed-in provider's row, or the conversation whose model sign-in failed.
  const returnFromPiSignIn = (signedIn?: PiOnboardingSignIn) => {
    const conversation = new URLSearchParams(location.search).get(
      "conversation",
    );
    if (
      isSettingsRoute(location.pathname) &&
      settingsSection(location.pathname) !== undefined
    ) {
      piSignInFocus.current = signedIn ?? "openai";
      navigate(location.pathname, { replace: true });
    } else
      navigate(
        conversation &&
          /^\/workspaces\/ws_[A-Za-z0-9_-]{8,64}$/.test(location.pathname) &&
          /^pi:[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$/.test(
            conversation,
          )
          ? `${location.pathname}?conversation=${encodeURIComponent(conversation)}`
          : shellHome,
        { replace: true },
      );
  };
  // Closing Settings returns to the view it was opened from, or to the home
  // view when it was opened from a link with nothing before it.
  const closeSettings = () => {
    returningFromSettings.current = true;
    setSettingsFromMenu(false);
    const back = outside.current;
    if (back)
      navigate(`${back.pathname}${back.search}${back.hash}`, {
        state: back.state,
      });
    else navigate(shellHome);
  };
  const askAgent =
    identity && csrf && snapshot?.write_state !== "read_only"
      ? (workspaceId: string, text: string) => {
          // The request waits in the new conversation's field, unsent; no
          // start-page goal names or guides it. Whatever the person had
          // already written there stays below it.
          const owner = creationGuideOwner(identity, workspaceId);
          const key = creationKeys(identity, workspaceId).draft;
          const before = sessionStorage.getItem(key) ?? "";
          const draft =
            before.trim() && before !== text ? `${text}\n\n${before}` : text;
          setGuide(owner, undefined);
          sessionStorage.setItem(key, draft);
          prepareField(owner, {
            text: draft,
            start: text.length,
            end: text.length,
          });
          // A start that waits (the model chooser, a creation still
          // pending) keeps the prepared draft for when it goes ahead.
          return startFromHome(workspaceId);
        }
      : undefined;
  const startNote = useRef(noteStarter());
  const startFirst = useRef(
    noteStarter({ workspaceName: "muistiinpanot", recovery: "first-message" }),
  );
  const startFirstConversation = async (
    text: string,
    choice: Choice | undefined,
    source: ReturnedDraft,
  ) => {
    if (!identity || !csrf || phase !== "authenticated") return false;
    const person = identity;
    const generation = identityGeneration.current;
    const current = () =>
      currentIdentity.current === person &&
      identityGeneration.current === generation;
    try {
      const ok = await startFirst.current({
        identity,
        csrf,
        instruction: text,
        choice,
        source,
        current,
        open: (workspace, agent) => {
          refresh();
          navigate(
            `/workspaces/${workspace}?conversation=${encodeURIComponent(agent)}`,
          );
        },
      });
      return ok;
    } catch (error) {
      if ((error as Error).message === "identity_lost") {
        requireLogin();
        return false;
      }
      if (error instanceof FirstMessageStorageError && current()) refresh();
      return false;
    }
  };
  const startApproval = useRef(
    noteStarter({ recovery: "approval-handover", openOnSendFailure: false }),
  );
  const approvalStarting = useRef(false);
  const startApprovalConversation = async (
    level: Level,
    levelName: string,
    stillCurrent?: () => boolean,
  ): Promise<ApprovalHandoverResult> => {
    if (approvalStarting.current) return { ok: false, reason: "unavailable" };
    if (aiGap || !identity || !csrf || phase !== "authenticated")
      return { ok: false, reason: "unavailable" };
    const person = identity;
    const generation = identityGeneration.current;
    const origin = currentRoute.current;
    const samePerson = () =>
      currentIdentity.current === person &&
      identityGeneration.current === generation;
    const current = () =>
      samePerson() &&
      currentRoute.current === origin &&
      (stillCurrent?.() ?? true);
    const under = conversationAt(location.pathname, location.search);
    const underAgent = under ? conversationAgent(under.id) : undefined;
    const workspaceId = underAgent?.workspace_id ?? under?.workspaceId;
    const conversation = underAgent ? agentTitle(underAgent.title) : undefined;
    const instruction = askAdminText[language].task(levelName, conversation);
    const recoveryId = encodeURIComponent(
      [
        language,
        level,
        workspaceId ?? "",
        under?.id ?? "",
        conversation ?? "",
      ].join("|"),
    );
    approvalStarting.current = true;
    try {
      const ok = await startApproval.current({
        identity,
        csrf,
        instruction,
        workspaceId,
        recoveryId,
        current,
        open: (workspace, agent) => {
          refresh();
          navigate(
            `/workspaces/${workspace}?conversation=${encodeURIComponent(agent)}`,
          );
        },
      });
      return ok ? { ok: true } : { ok: false, reason: "unavailable" };
    } catch (error) {
      if (samePerson()) {
        if ((error as Error).message === "identity_lost") {
          requireLogin();
          return { ok: false, reason: "unavailable" };
        }
        if (error instanceof NoteStartError)
          return {
            ok: false,
            reason: error.stage,
            ...(error.stage === "send" && error.conversation
              ? { conversation: error.conversation }
              : {}),
          };
      }
      return { ok: false, reason: "conversation" };
    } finally {
      approvalStarting.current = false;
    }
  };
  const noteStarting = useRef(false);
  const startNoteConversation = async (instruction: string) => {
    if (noteStarting.current) return false;
    if (aiGap) {
      navigate("/workspaces");
      return false;
    }
    if (!identity || !csrf || phase !== "authenticated") {
      setNoteProblem(agentNoteText[language].conversationError);
      return false;
    }
    noteStarting.current = true;
    const person = identity;
    const generation = identityGeneration.current;
    const origin = currentRoute.current;
    const samePerson = () =>
      currentIdentity.current === person &&
      identityGeneration.current === generation;
    const current = () => samePerson() && currentRoute.current === origin;
    setNoteBusy(true);
    setNoteProblem("");
    setRailStartError("");
    try {
      return await startNote.current({
        identity,
        csrf,
        instruction,
        current,
        open: (workspace, agent) => {
          // Workspace creation returns only its id, not a snapshot resource.
          // Discover it as the ordinary new-workspace surface does.
          refresh();
          navigate(
            `/workspaces/${workspace}?conversation=${encodeURIComponent(agent)}`,
          );
        },
      });
    } catch (error) {
      if (samePerson()) {
        if ((error as Error).message === "identity_lost") {
          requireLogin();
          return false;
        }
        const note = agentNoteText[language];
        const message =
          error instanceof NoteStartError && error.stage === "workspace"
            ? note.workspaceError
            : error instanceof NoteStartError && error.stage === "send"
              ? note.sendError
              : note.conversationError;
        setNoteProblem(message);
        setRailStartError(message);
      }
      return false;
    } finally {
      noteStarting.current = false;
      setNoteBusy(false);
    }
  };
  // Onboarding finishes before starting the explicitly requested conversation.
  // A changed identity or route cancels that handoff, rather than pulling the
  // person away from their next task. Workspace discovery/creation belongs to
  // the starter and fails visibly instead of waiting for a future snapshot.
  // The identity is the one the tab had when the route ended; onboarding
  // may finish before the first snapshot names it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new snapshot, route or default-agent observation can make the start possible.
  useEffect(() => {
    if (!noteRequest) return;
    if (
      noteRequest.generation !== identityGeneration.current ||
      (noteRequest.identity && noteRequest.identity !== identity) ||
      (route.pathname !== "/" && route.pathname !== "/workspaces")
    ) {
      setNoteRequest(undefined);
      return;
    }
    if (!identity || !csrf || phase !== "authenticated") {
      const timer = window.setTimeout(
        () => {
          setNoteRequest(undefined);
          const problem = agentNoteText[language].conversationError;
          setNoteProblem(problem);
          setRailStartError(problem);
        },
        Math.max(0, noteRequest.until - Date.now()),
      );
      return () => window.clearTimeout(timer);
    }
    setNoteRequest(undefined);
    void startNoteConversation(noteRequest.instruction);
  }, [noteRequest, snapshot, identity, csrf, defaultStart, phase, route]);
  const approvalAgent:
    | ((
        level: Level,
        levelName: string,
        stillCurrent?: () => boolean,
      ) => Promise<ApprovalHandoverResult>)
    | undefined =
    !syntheticDemo &&
    identity &&
    csrf &&
    !aiGap &&
    snapshot?.write_state !== "read_only" &&
    (phase === "authenticated" || phase === "stale")
      ? (level, levelName, stillCurrent) =>
          startApprovalConversation(level, levelName, stillCurrent)
      : undefined;
  const settingsView = (
    <AccountSettings
      signInProvider={signInProvider}
      githubBound={githubBound}
      editorIdentity={identity}
      routeSection={settingsSection(route.pathname)}
      routeRow={route.hash.slice(1) || undefined}
      onNavigate={navigate}
      workspaces={snapshot?.workspaces}
      workspaceSubscriptions={snapshot?.workspace_subscriptions}
      onNewWorkspace={() => navigate("/workspaces/new")}
      profile={
        profile ?? {
          name: accountLabel(snapshot?.identity.display_name ?? ""),
          email: "",
          avatar_url: "",
        }
      }
      onLogout={() => setLogoutPrompt(true)}
      nativeState={snapshot?.auth?.native_github.state}
      nativeReason={snapshot?.auth?.native_github.reason}
      nativeLogin={snapshot?.auth?.native_github.login}
      nativeScopes={snapshot?.auth?.native_github.scopes}
      onReconnect={signInProvider === "github" ? reconnectGitHub : undefined}
      onPiSignIn={() => navigate(`${route.pathname}?pi_sign_in=1`)}
      modelSelector={(close, open) => (
        <PiModelSelector
          csrf={csrf}
          open={open}
          onImpactDone={close}
          showDefaultRefusal={false}
          onChoice={() => {
            setDefaultStart(undefined);
            setDefaultReadFailed(false);
            setDefaultRefresh((value) => value + 1);
          }}
        />
      )}
      csrf={csrf}
      onDisconnect={refresh}
      onWorkspacesChanged={refresh}
      onAskAgent={askAgent}
      onStartNote={identity && csrf ? startNoteConversation : undefined}
      onAgentApproval={approvalAgent}
      noteBusy={noteBusy}
      noteProblem={noteProblem}
      onClose={closeSettings}
    />
  );
  // The view under Settings is shown only once Settings closes. A profile
  // that still asks for its name keeps that page instead, as before.
  const profileRequired =
    !syntheticDemo &&
    !!profile &&
    !profileSkipped &&
    signInProvider === "github" &&
    (!profile.name || !profile.email);
  const settingsLayer = !!settingsOver && !profileRequired;
  const placeLayer = !!placeOver && !profileRequired;
  useLayoutEffect(() => {
    if (!settingsLayer) return;
    // The layer covers main's visible box from the top; the view under it
    // gets its scroll position back when Settings closes.
    const view = document.getElementById("main");
    if (!view) return;
    const top = view.scrollTop;
    view.scrollTop = 0;
    return () => {
      view.scrollTop = top;
    };
  }, [settingsLayer]);
  const archivedAgent = archiveNotice
    ? snapshot?.agents.find((a) => a.agent_id === archiveNotice.id)
    : undefined;
  const archiveWrite = archiveNotice
    ? mutations?.get(archiveKey(archiveNotice.id))
    : undefined;
  // Another tab (or the person elsewhere) put the conversation back: the
  // notice says so and has nothing left to undo.
  // A lost reply the next read showed did not happen is the layer's problem,
  // not another tab's doing.
  const archiveProblem =
    archiveNotice?.problem ??
    (archiveNotice
      ? mutations?.problem(archiveKey(archiveNotice.id))
      : undefined);
  const restoredElsewhere =
    !!archiveNotice &&
    !archiveProblem &&
    !archiveNotice.restoring &&
    !archiveWrite &&
    archivedAgent?.archive === "active";
  // The person's own restore settled by a later read (its reply was lost):
  // nothing is left to say.
  const undoneSeq = archiveNotice?.undone ? archiveNotice.seq : undefined;
  useEffect(() => {
    if (undoneSeq !== undefined && restoredElsewhere)
      setArchiveNotice((notice) =>
        notice?.seq === undoneSeq ? undefined : notice,
      );
  }, [undoneSeq, restoredElsewhere]);
  const settledSeq =
    archiveNotice?.wanted &&
    !archiveWrite &&
    archivedAgent?.archive === archiveNotice.wanted
      ? archiveNotice.seq
      : undefined;
  useEffect(() => {
    if (settledSeq !== undefined)
      setArchiveNotice((notice) =>
        notice?.seq === settledSeq && notice.wanted ? undefined : notice,
      );
  }, [settledSeq]);
  // The departure notice (and its Undo) belongs outside the archived
  // conversation. Reopening it should show only its own Restore controls,
  // not a second action and a header that resizes as helper details arrive.
  const viewingArchive =
    archiveNotice?.id === activeId.current &&
    (!!archiveWrite || archivedAgent?.archive === "archived");
  const archiveFeedback =
    archiveNotice &&
    (!viewingArchive || !!archiveProblem) &&
    (!archiveNotice.problem ||
      archiveNotice.scopeRoute === `${location.pathname}${location.search}`) ? (
      <ArchiveNotice
        kind="archive"
        inline={archiveNotice.placement === "foot"}
        key={archiveNotice.id}
        title={archiveNotice.title}
        message={archiveProblem ? t.app.archiveChangeFailed : undefined}
        problemOnly={archiveNotice.problemOnly}
        detail={
          archiveProblem
            ? undefined
            : restoredElsewhere
              ? archiveText.restoredElsewhere
              : [
                  archiveStoppedNotice(
                    archiveNotice.stoppedProcesses ?? [],
                    archiveNotice.stoppedWorkers ?? [],
                    archiveNotice.sharingEnded ?? [],
                  ) || undefined,
                  archiveNotice.workersSkipped
                    ? workersSkippedNotice()
                    : undefined,
                  archiveNotice.detail,
                  archiveNotice.reading
                    ? archiveText.readingHelpers
                    : undefined,
                  // A lost reply: the row stays away and the page says it
                  // checks, until a snapshot settles what the host did.
                  archiveWrite?.phase === "uncertain" &&
                  !archiveNotice.restoring
                    ? archiveText.checking
                    : undefined,
                ]
                  .filter(Boolean)
                  .join(factSeparator()) || undefined
        }
        // Palauta waits only while a restore is on its way. Before the host
        // has acknowledged the archive it already works: the row returns at
        // once and the restore queues behind the archive.
        busy={!archiveProblem && !!archiveNotice.restoring}
        hold={
          !restoredElsewhere &&
          (!!archiveNotice.detail ||
            !!archiveNotice.stoppedProcesses?.length ||
            !!archiveNotice.stoppedWorkers?.length ||
            !!archiveNotice.sharingEnded?.length ||
            !!archiveNotice.workersSkipped ||
            !!archiveNotice.reading ||
            archiveWrite?.phase === "uncertain")
        }
        problem={archiveProblem}
        onClose={() => setArchiveNotice(undefined)}
        onRestore={
          archiveProblem || restoredElsewhere
            ? undefined
            : () => {
                const id = archiveNotice.id;
                const seq = archiveNotice.seq;
                const route = archiveNotice.route;
                const agent = snapshot?.agents.find((a) => a.agent_id === id);
                if (!agent) return;
                const from = currentView();
                setArchiveNotice((notice) =>
                  notice?.id === id && notice.seq === seq
                    ? { ...notice, restoring: true, undone: true }
                    : notice,
                );
                // The notice's undo brings the scheduled wakes back too. Only
                // the host's confirmation ends the notice and takes the
                // person back; a refusal has replaced the notice with its
                // reason, and a lost reply leaves it saying it checks.
                let confirmed = false;
                void changeArchive(
                  agent,
                  false,
                  "conversation",
                  () => {
                    confirmed = true;
                  },
                  true,
                ).then(() => {
                  if (!confirmed) {
                    setArchiveNotice((notice) =>
                      notice?.id === id && notice.seq === seq && !notice.problem
                        ? { ...notice, restoring: false }
                        : notice,
                    );
                    return;
                  }
                  // Not back to where an archive began once the person has
                  // moved on, nor after a newer archive of anything.
                  if (noticeSeq.current !== seq || currentView() !== from)
                    return;
                  if (route === from) return;
                  restoreReturn.current = { from, route };
                  void navigate(route);
                });
              }
        }
      />
    ) : null;
  const main =
    landing.show && phase !== "daemon_unavailable" ? (
      <Landing
        state="connecting"
        name={profile?.name.trim().split(/\s+/)[0] || undefined}
        server={window.location.hostname}
        revealed={landing.revealed}
        slow={landing.slow}
      />
    ) : phase === "authenticated" &&
      new URLSearchParams(location.search).has("pi_sign_in") ? (
      <GitHubOnboarding
        signIn={signInProvider ?? "local"}
        preferredName={profile?.name}
        preferredEmail={profile?.email}
        clones={cloneJobs}
        skipChooser
        forceSignIn
        onSessionChanged={sessionChanged}
        onUsable={(signedIn) => {
          const conversation = new URLSearchParams(location.search).get(
            "conversation",
          );
          if (conversation) conversationStore?.discardStatus(conversation);
          returnFromPiSignIn(signedIn);
          refresh();
        }}
        onReturn={() => returnFromPiSignIn()}
        onLogin={requireLogin}
        onLogout={logout}
      />
    ) : phase === "authentication_required" ? (
      <SiteLoginCard
        onLogin={() => {
          if (syntheticDemo) return;
          keepConversationLinkForSignIn(location.pathname);
          window.location.assign(
            `/auth/github/start?return_to=${encodeURIComponent(signInReturn(location))}`,
          );
        }}
        notice={
          <>
            {isLinkRoute(location.pathname) ? (
              <LinkSignInNotice
                workspace={linkWorkspaceName(location.pathname) ?? ""}
              />
            ) : null}
            {new URLSearchParams(location.search).has("auth_error") && (
              <LoginErrorNotice
                code={new URLSearchParams(location.search).get("auth_error")}
              />
            )}
            {logoutError && (
              <PageNotice
                data-testid="logout-uncertain"
                title={t.signIn.logoutUncertainTitle}
                description={t.signIn.logoutUncertainDetail}
                tone="neutral"
                actions={[
                  {
                    label: t.signIn.logoutRetry,
                    onPress: logout,
                  },
                ]}
              />
            )}
          </>
        }
      />
    ) : !syntheticDemo &&
      profile &&
      !profileSkipped &&
      signInProvider === "github" &&
      (!profile.name || !profile.email) ? (
      <AccountProfileOnboarding
        profile={profile}
        csrf={csrf}
        onSaved={setProfile}
        onLogin={requireLogin}
        onSkip={() => setProfileSkipped(true)}
      />
    ) : location.pathname === "/administration" ? (
      <Navigate to={settingsHref("palvelin")} replace />
    ) : isSettingsRoute(location.pathname) &&
      settingsSection(location.pathname) === undefined ? (
      <Navigate to="/settings" replace />
    ) : isSettingsRoute(location.pathname) &&
      (phase === "authenticated" || phase === "stale" || settingsFromMenu) ? (
      settingsView
    ) : phase === "pi_required" && siteTextFirst && csrf ? (
      <OnboardingRoute
        steps={[
          { id: signInStep[signInProvider ?? "local"] },
          { id: "site-text" },
        ]}
      >
        <SiteTextOnboarding
          initial={siteTextFirst}
          csrf={csrf}
          onDone={() => setSiteTextFirst(undefined)}
        />
      </OnboardingRoute>
    ) : phase === "pi_required" ? (
      <>
        <GuestArrival />
        <SharedWithYouRail
          key={csrf}
          pathname={location.pathname}
          sessionBinding={csrf}
          onboarding
        />
        <SharedBeforeOnboarding />
        <GitHubOnboarding
          signIn={signInProvider ?? "local"}
          preferredName={profile?.name}
          preferredEmail={profile?.email}
          clones={cloneJobs}
          onSessionChanged={sessionChanged}
          skipChooser={
            piCheckFailed ||
            (location.pathname !== "/" && location.pathname !== "/workspaces")
          }
          onUsable={() => {
            piChecked.current = true;
            refresh();
          }}
          onNoteConversation={(instruction) =>
            setNoteRequest({
              instruction,
              identity,
              generation: identityGeneration.current,
              until: Date.now() + 15000,
            })
          }
          onLogin={requireLogin}
          onLogout={logout}
        />
      </>
    ) : phase === "daemon_unavailable" ? (
      <Landing
        state="failed"
        server={window.location.hostname}
        revealed
        slow={false}
        onRetry={refresh}
        failure={landingFailure}
        retry={{ ...landingRetry, attempting: landingAttempting }}
        onSignIn={() => {
          if (signInProvider !== "github") {
            requireLogin();
            return;
          }
          keepConversationLinkForSignIn(location.pathname);
          window.location.assign(
            `/auth/github/start?return_to=${encodeURIComponent(signInReturn(location))}`,
          );
        }}
      >
        {landingFailure === "network" && activeId.current && lastSeen ? (
          <OfflineWork
            key={`${lastSeen}:${activeId.current}`}
            identity={lastSeen}
            conversation={activeId.current}
          />
        ) : null}
      </Landing>
    ) : selectedAgent &&
      agentWorkspace &&
      selectedAgent.archive !== "archived" &&
      !(location.state as { readOnly?: boolean } | null)?.readOnly &&
      browserOwned(selectedAgent, daemonSessions) ? (
      // A browser conversation opens with its composer, never as read-only
      // history; its Pi starts only when the person sends.
      <Redirect
        held={!!settingsOver || !!placeOver}
        replace
        to={`/workspaces/${agentWorkspace.workspace_id}?conversation=${selectedAgent.agent_id}`}
      />
    ) : selectedAgent && agentWorkspace && conversationStore ? (
      <HistoryView
        onLogin={onCurrentLogin}
        store={conversationStore}
        agent={selectedAgent}
        restoreBlockedReason={restoreBlock(selectedAgent)}
        archiveBusy={!!archiveCommand(selectedAgentId)}
        archiving={archiveCommand(selectedAgentId)?.value === "archived"}
        archiveNotice={
          archiveNotice?.placement === "foot" ? archiveFeedback : null
        }
        onRestore={(origin) => void changeArchive(selectedAgent, false, origin)}
        onArchive={() => void changeArchive(selectedAgent, true)}
        onTitleComplete={refresh}
        onRename={railRename}
        csrf={phase === "authenticated" ? csrf : undefined}
        workspaceName={agentWorkspace.display_name ?? agentWorkspace.name}
        workspacePath={agentWorkspace.path}
        workspaceId={agentWorkspace.workspace_id}
      />
    ) : selectedAgentId ? (
      <>
        <h1
          data-testid="conversation-observation"
          data-state={uncertain ? "unknown" : "missing"}
        >
          {uncertain ? t.app.conversationUncertain : t.app.conversationMissing}
        </h1>
        <PageNotice
          title={uncertain ? t.app.checkAgain : t.app.chooseAnother}
          description={
            uncertain
              ? t.app.conversationUncertainDetail
              : t.app.conversationMissingDetail
          }
          tone="neutral"
          actions={[{ label: t.app.retry, onPress: refresh }]}
        />
        <LinkRow href="/workspaces" kind="inline">
          {t.app.allWorkspaces}
        </LinkRow>
      </>
    ) : sharedRoute.test(location.pathname) &&
      (phase === "authenticated" || phase === "stale") ? (
      <SharedPage
        key={`${identity}:${location.pathname}`}
        share={sharedRoute.exec(location.pathname)?.[1] ?? ""}
        csrf={csrf}
        onLogin={requireLogin}
      />
    ) : location.pathname === "/shares" &&
      snapshot &&
      (phase === "authenticated" || phase === "stale") ? (
      <SharesPage
        key={identity}
        snapshot={snapshot}
        csrf={csrf}
        notice={aiGap === "missing" ? <OnboardingOffer /> : undefined}
      />
    ) : location.pathname === "/schedules" &&
      snapshot &&
      (phase === "authenticated" || phase === "stale") ? (
      <SchedulesPage
        key={identity}
        snapshot={snapshot}
        csrf={csrf}
        identity={identity}
        onOpenConversation={openScheduleConversation}
      />
    ) : location.pathname === "/resources" &&
      (phase === "authenticated" || phase === "stale") ? (
      <AgentResourcesPage
        key={identity}
        github={snapshot?.auth?.native_github}
      />
    ) : location.pathname === "/server" &&
      (phase === "authenticated" || phase === "stale") ? (
      server?.administrator === true ? (
        <ServerResourcesPage
          key={identity}
          agents={snapshot?.agents}
          foreground={!settingsLayer}
        />
      ) : server ? (
        <Navigate to="/" replace />
      ) : null
    ) : isLinkRoute(location.pathname) ? (
      linkMissing?.path === location.pathname ? (
        <LinkMissingWorkspace
          workspace={linkMissing.name}
          text={
            linksAllowed && linkMissing.message.kind === "text"
              ? linkMissing.message.text
              : undefined
          }
          others={visible.map((w) => ({
            id: w.workspace_id,
            name: w.display_name ?? w.name,
          }))}
          onStart={(id) => {
            // The same link, in the workspace chosen here.
            const chosen = visible.find((w) => w.workspace_id === id);
            if (chosen) arriveByLink(chosen, linkMissing.message);
          }}
        />
      ) : (
        <p role="status" data-testid="link-opening">
          {conversationLinkText[language].opening}
        </p>
      )
    ) : location.pathname === "/workspaces" &&
      snapshot &&
      (phase === "authenticated" || phase === "stale") ? (
      <WorkspacesPage
        key={identity}
        binding={identity ?? ""}
        snapshot={snapshot}
        now={now}
        visible={visible}
        hidden={archivedWorkspaces}
        onNewConversation={
          phase === "authenticated" &&
          csrf &&
          snapshot.write_state !== "read_only"
            ? startInteractive
            : undefined
        }
        newReason={interactiveCreateReason}
        onCreateWorkspace={
          !syntheticDemo &&
          phase === "authenticated" &&
          csrf &&
          source === "confirmed" &&
          snapshot.write_state !== "read_only"
            ? () => navigate("/workspaces/new")
            : undefined
        }
        onRestoreWorkspace={
          csrf &&
          phase === "authenticated" &&
          snapshot.write_state !== "read_only"
            ? (w) => void changeVisibility(w, false)
            : undefined
        }
        restoreProblem={(id) => mutations?.problem(visibilityKey(id))}
        onRefresh={manualRefresh}
        daemonSessions={daemonSessions}
        onLogin={requireLogin}
      />
    ) : location.pathname === "/workspaces/new" ? (
      <NewWorkspacePage
        localSignIn={!githubBound}
        github={githubWarning}
        onReconnect={
          !syntheticDemo && signInProvider === "github"
            ? reconnectGitHub
            : undefined
        }
        csrf={csrf}
        token={snapshot?.user_observation_token}
        writeReason={
          syntheticDemo
            ? // Demo-only text stays out of the catalog, so the production
              // bundle never carries the demo's markers.
              language !== "fi"
              ? "Workspaces cannot be created in the synthetic demo."
              : "Synteettisessä demossa ei voi luoda työtiloja."
            : phase !== "authenticated" || !csrf
              ? t.app.workspaceNeedsConnection
              : snapshot?.write_state === "read_only"
                ? t.app.serverReadOnly
                : source !== "confirmed"
                  ? t.app.workspacesUnchecked
                  : undefined
        }
        workspaces={listedWorkspaces}
        store={cloneJobs}
        refresh={refresh}
        onCreated={(name) => {
          if (identity)
            setAutoStart({
              name,
              identity,
              route: `${location.pathname}${location.search}`,
              until: Date.now() + 60000,
            });
        }}
        onOpen={(w) => {
          // A fresh clone gets its first conversation, as Luo työtila does
          // (Jari 16.10.2026); a workspace with conversations just opens.
          if (snapshot?.agents.some((a) => a.workspace_id === w.workspace_id))
            navigate(`/workspaces/${w.workspace_id}`);
          else if (!createReason(w.workspace_id)) startFromHome(w.workspace_id);
          else navigate(`/workspaces/${w.workspace_id}`);
        }}
      />
    ) : location.pathname === "/workspaces/first" &&
      snapshot &&
      conversationStore &&
      identity &&
      csrf &&
      (phase === "authenticated" || phase === "stale") ? (
      <BrowserConversation
        viewKey={`${identity}:first`}
        serverTitle={serverTitle}
        focusNewDraft={!settingsOver && !placeOver}
        showClaudeRenewal={!settingsLayer && !placeLayer}
        creation={{
          firstMessage: {
            title: t.newShellFirst.title,
            body: t.newShellFirst.body,
            failed: t.newShellFirst.failed,
            onSend: startFirstConversation,
          },
        }}
        csrf={csrf}
        onLogin={onCurrentLogin}
        store={conversationStore}
        workspace={firstWorkspace}
        identity={identity}
        journalOffline={journalOffline}
        serverUnavailable={phase === "stale"}
        connectionQuiet={connectionNotice.quiet || suspecting}
        recoverySnapshot={snapshot}
        onWorkspaceSignInChanged={refresh}
        onStatusEvent={onStatusEvent}
        nextWaiting={{ yours: now.yours }}
        onSessionCreated={(session) => {
          setDaemonSessions((old) => [...old, session]);
          refresh();
        }}
      />
    ) : selected ? (
      <>
        {!new URLSearchParams(location.search).has("conversation")
          ? workspacePage(selected)
          : null}
        {new URLSearchParams(location.search).has("conversation") &&
        !syntheticDemo &&
        identity &&
        conversationStore &&
        selected.facts.some(
          (f) => f.source === "filesystem" && f.state === "confirmed",
        )
          ? (() => {
              const route =
                new URLSearchParams(location.search).get("conversation") ?? "";
              const ws = selected.workspace_id;
              const acpID = acpRoute.exec(route)?.[1];
              if (acpID)
                return antigravityShown ? (
                  <AntigravityConversation
                    key={`${identity}:${ws}:${acpID}`}
                    id={acpID}
                    workspace={ws}
                    workspaceName={selected.display_name ?? selected.name}
                    identity={identity}
                    csrf={
                      phase === "authenticated" &&
                      snapshot?.write_state !== "read_only"
                        ? csrf
                        : undefined
                    }
                  />
                ) : (
                  workspacePage(selected)
                );
              const creationRoute = ["new", "new-worktree"].includes(route);
              const uncertainCreation = sessionStorage.getItem(
                `nah:${identity}:uncertain:${ws}`,
              );
              // The new shell's empty new conversation is a route, not a
              // creation attempt; a reload reconstructs its idle composer.
              const idleDeferredNew =
                route === "new" &&
                !creationViews[ws] &&
                !createPending.has(ws) &&
                !uncertainCreation;
              if (creationRoute && creationViews[ws]?.rechecked)
                return (
                  <Redirect
                    held={!!settingsOver || !!placeOver}
                    replace
                    to={`/workspaces/${ws}`}
                  />
                );
              const id = creationRoute
                ? createdConversation
                : /^pi:[0-9a-fA-F-]{36}$/.test(route)
                  ? route
                  : undefined;
              const archive = conversationAgent(id);
              const pendingArchive = archiveCommand(id);
              // The view a conversation is created in stays its view once it
              // has an ID, so the field the person types in is not replaced.
              let viewKey: string | undefined;
              let creation: Creation | undefined;
              if (creationRoute) {
                // A concurrent render of the new route can resume after the
                // ID route retired its workspace key. Once adopted, the
                // conversation's key wins; never give it a second view.
                viewKey = id ? createdViews.current.get(id) : undefined;
                if (!viewKey)
                  viewKey = creationViewKeys.current[ws] ??=
                    `${identity}:new:${ws}:${crypto.randomUUID()}`;
                if (id) createdViews.current.set(id, viewKey);
              } else if (id) {
                viewKey = createdViews.current.get(id);
                // A later + in this workspace is a new view.
                if (viewKey && creationViewKeys.current[ws] === viewKey)
                  delete creationViewKeys.current[ws];
              }
              if (creationRoute && !id) {
                const worktree = route === "new-worktree";
                // The new shell's plus waits for the first message too: the
                // field only becomes a conversation when the person writes.
                const deferredNew =
                  route === "new" &&
                  (!!creationViews[ws]?.deferred || idleDeferredNew) &&
                  !creationViews[ws]?.session &&
                  !createPending.has(ws);
                // A worktree agent waits for its first message before
                // anything is created (ADR 0025).
                const firstMessage =
                  worktree &&
                  !creationViews[ws] &&
                  !createPending.has(ws) &&
                  !uncertainCreation;
                creation = {
                  blocked: deferredNew
                    ? createReason(ws) || undefined
                    : undefined,
                  onFirstMessage: deferredNew
                    ? (_text, choice, source) => {
                        startFromHome(ws, choice, undefined, undefined, source);
                      }
                    : undefined,
                  onDictating: (active) => {
                    if (active) return setCreationDictating(ws);
                    // What was said or typed while the created
                    // conversation waited joins its draft too.
                    const session = creationViews[ws]?.session;
                    if (session && identity) {
                      adoptCreation(identity, ws, session.agent_id);
                      adoptGuide(identity, ws, session.agent_id);
                    }
                    setCreationDictating((old) =>
                      old === ws ? undefined : old,
                    );
                  },
                  worktree: worktree
                    ? {
                        base: selected.git_summary?.branch,
                        dirty: selected.git_summary?.dirty_count,
                        blocked: firstMessage
                          ? createReason(ws) || undefined
                          : undefined,
                        onFirstMessage: firstMessage
                          ? (text, choice, source) =>
                              startFromHome(
                                ws,
                                choice,
                                worktreeNameFrom(text),
                                undefined,
                                source,
                              )
                          : undefined,
                      }
                    : undefined,
                  openingTarget: creationViews[ws]?.openingTarget,
                  onRetry:
                    creationViews[ws]?.retryBinding ||
                    canRecheckCreation(`nah:${identity}:uncertain:${ws}`)
                      ? manualRefresh
                      : undefined,
                  retryLabel: t.app.checkCreation,
                  onClose: creationViews[ws]?.refused
                    ? () => closeCreation(ws)
                    : undefined,
                  refused: creationViews[ws]?.refused,
                  capacity: creationViews[ws]?.capacity
                    ? { tries: creationViews[ws]?.tries ?? 0 }
                    : undefined,
                  onCreateAgain:
                    creationViews[ws]?.refused && !createReason(ws)
                      ? worktree
                        ? // The text is back in the field; sending it
                          // again is the new attempt.
                          () =>
                            setCreationViews((old) => {
                              const next = { ...old };
                              delete next[ws];
                              return next;
                            })
                        : () => startFromHome(ws)
                      : undefined,
                  problem:
                    creationViews[ws]?.problem ??
                    (creationViews[ws] || firstMessage || deferredNew
                      ? undefined
                      : t.app.creationUnconfirmed),
                };
              }
              const newShellDeferred =
                route === "new" &&
                !id &&
                (!!creationViews[selected.workspace_id]?.deferred ||
                  idleDeferredNew) &&
                !createPending.has(selected.workspace_id) &&
                !creationViews[selected.workspace_id]?.session &&
                !creationViews[selected.workspace_id]?.problem;
              const newShellPlaceShown =
                newShellDeferred &&
                placeWorkspaces.filter((w) => !w.hidden && !w.gone).length > 1;
              return (
                <>
                  {creationRoute ? (
                    id ? (
                      <Redirect
                        held={!!settingsOver || !!placeOver}
                        replace
                        to={`/workspaces/${ws}?conversation=${id}`}
                      />
                    ) : null
                  ) : closeProblem && closeProblem[0] === closeKey(route) ? (
                    <PageNotice
                      title={t.app.closeFailed}
                      description={closeProblem[1]}
                      tone="danger"
                      actions={[
                        {
                          label: t.app.dismissNotice,
                          onPress: () => mutations?.dismiss(closeProblem[0]),
                        },
                      ]}
                    />
                  ) : null}
                  <BrowserConversation
                    viewKey={viewKey}
                    serverTitle={serverTitle}
                    creation={creation}
                    newShellPlaceShown={newShellPlaceShown}
                    showClaudeRenewal={!settingsLayer && !placeLayer}
                    focusNewDraft={
                      newShellDeferred && !settingsOver && !placeOver
                    }
                    newShellBack={newShellDeferred ? newPlaceBack : undefined}
                    newShellPlace={
                      newShellDeferred
                        ? (draft) => (
                            <NewConversationTools
                              identity={identity ?? ""}
                              draft={draft}
                              workspaceId={selected.workspace_id}
                              why={newPlaceWhy}
                              fromId={
                                newPlaceFrom?.to === selected.workspace_id
                                  ? newPlaceFrom.from
                                  : undefined
                              }
                              fromName={
                                newPlaceFrom?.to === selected.workspace_id
                                  ? (placeWorkspaces.find(
                                      (w) => w.id === newPlaceFrom.from,
                                    )?.name ?? newPlaceFrom.from)
                                  : undefined
                              }
                              workspaces={placeWorkspaces}
                              newWorkspaceIds={newWorkspaceIds}
                              icons={icons}
                              choices={quickChoices.choices}
                              loading={quickChoices.loading}
                              saving={quickChoices.saving}
                              error={quickChoices.error}
                              resumed={resumedWs === selected.workspace_id}
                              kept={
                                identity
                                  ? (keptDrafts[selected.workspace_id] ??
                                      readKeptDrafts(
                                        identity,
                                        selected.workspace_id,
                                      ))[0]
                                  : undefined
                              }
                              onRestoreKept={(currentText) => {
                                if (!identity) return;
                                const ws = selected.workspace_id;
                                const rest = readKeptDrafts(identity, ws).slice(
                                  1,
                                );
                                if (currentText.trim()) rest.push(currentText);
                                writeKeptDrafts(identity, ws, rest);
                                setKeptDrafts((old) => {
                                  const next = { ...old };
                                  if (rest.length) next[ws] = rest;
                                  else delete next[ws];
                                  return next;
                                });
                              }}
                              keyHint={altKey("N")}
                              onChoose={(target, text) =>
                                openNewConversation(target, {
                                  from: selected.workspace_id,
                                  text,
                                  replace: true,
                                })
                              }
                              onStartBlank={() => setResumedWs(undefined)}
                              saveList={quickChoices.saveList}
                              answerOffer={quickChoices.answerOffer}
                            />
                          )
                        : undefined
                    }
                    onOpenLinkSetting={() =>
                      openSettings(
                        settingsHref("vaaralliset", "conversation-links"),
                      )
                    }
                    onRestoreWorkspace={
                      selected.visibility === "hidden"
                        ? () => void changeVisibility(selected, false)
                        : undefined
                    }
                    github={
                      <>
                        <GitHubConnectionNotice
                          warning={
                            concerns(conversationGitHubWarning, {
                              provider: snapshot?.auth?.provider,
                              // A worktree's place has the workspace's origin.
                              githubWorkspace:
                                !!selected.git_summary?.github_repo,
                            })
                              ? conversationGitHubWarning
                              : // An organisation's restriction only where its
                                // repository is worked on: others still work.
                                githubOrgFault(
                                  nativeGitHub?.restricted_orgs,
                                  selected.git_summary?.github_repo,
                                )
                          }
                          progress={githubAttempt}
                          recovery={githubRecovery}
                          onReconnect={
                            syntheticDemo
                              ? undefined
                              : localGitHub
                                ? () =>
                                    openSettings(
                                      settingsHref("koodipalvelut", "github"),
                                    )
                                : signInProvider === "github"
                                  ? reconnectGitHub
                                  : undefined
                          }
                        />
                        <SiteAPICapNotice />
                      </>
                    }
                    csrf={
                      priorIdentity.current &&
                      priorIdentity.current !== identity
                        ? undefined
                        : csrf
                    }
                    onLogin={onCurrentLogin}
                    store={conversationStore}
                    archive={archive}
                    restoreBlockedReason={restoreBlock(archive)}
                    archiveBusy={!!pendingArchive}
                    archiving={pendingArchive?.value === "archived"}
                    onArchive={changeArchive}
                    onDeferredStopAbandoned={setAbandonedStop}
                    archiveNotice={
                      archiveNotice?.placement === "foot"
                        ? archiveFeedback
                        : null
                    }
                    onClose={closeConversation}
                    onRename={railRename}
                    closeBusy={closing.has(id ?? "")}
                    workspace={conversationWorkspace ?? selected}
                    id={id}
                    identity={identity}
                    journalOffline={journalOffline}
                    serverUnavailable={phase === "stale"}
                    connectionQuiet={connectionNotice.quiet || suspecting}
                    recoverySnapshot={snapshot}
                    onWorkspaceSignInChanged={refresh}
                    onStatusEvent={onStatusEvent}
                    title={(() => {
                      const open = snapshot?.agents.find(
                        (a) => a.agent_id === id && a.workspace_id === ws,
                      );
                      return open && agentTitle(open.title);
                    })()}
                    nextWaiting={{ yours: now.yours }}
                    onHandoffStarted={refresh}
                    onSessionCreated={(session) => {
                      setDaemonSessions((old) => [...old, session]);
                      refresh(); // The new agent must be in the snapshot before its live turn is seeded.
                    }}
                  />
                </>
              );
            })()
          : null}
        {!new URLSearchParams(location.search).has("conversation") ? (
          <WorkspaceArchiveLink
            workspaceId={selected.workspace_id}
            count={archivedHere.length}
            partial={
              snapshot?.sources.find((f) => f.source === "annotation")
                ?.state !== "confirmed" ||
              snapshot?.sources.find((f) => f.source === "pi_history")
                ?.state !== "confirmed"
            }
          />
        ) : null}
        {source !== "confirmed" ? (
          <PageNotice
            data-testid="catalog-partial"
            title={t.app.catalogPartialTitle}
            description={t.app.catalogPartialDetail}
            tone="neutral"
          />
        ) : null}
      </>
    ) : selectedId ? (
      <>
        <h1
          data-testid="conversation-observation"
          data-state={uncertain ? "unknown" : "missing"}
        >
          {uncertain ? t.app.targetUncertain : t.app.targetMissing}
        </h1>
        <p>
          {uncertain ? t.app.targetUncertainDetail : t.app.targetMissingDetail}
        </p>
        <PageNotice
          title={t.app.whatNow}
          actions={[{ label: t.app.retry, onPress: refresh }]}
        />
        <LinkRow href="/workspaces" kind="inline">
          {t.app.allWorkspaces}
        </LinkRow>
      </>
    ) : null;
  // The workspace editor sits beside a workspace's conversation; the wrapper
  // is there on every conversation route, so opening it remounts nothing.
  // A refresh can lose the workspace observation without changing the route.
  // In that case the panel still belongs to this conversation's dirty editor.
  const panelScope =
    selectedAgentId ??
    (selectedId &&
    openConversation &&
    /^pi:[0-9a-fA-F-]{36}$/.test(openConversation)
      ? openConversation
      : selectedId &&
          (conversationRoute === "new" || conversationRoute === "new-worktree")
        ? `new:${selectedId}`
        : "workspace");
  const waitingRow = useRef<{ from: string; conversation: string } | undefined>(
    undefined,
  );
  const openWaitingRow = (href: string, conversation: string) => {
    if (panelScope === conversation && !settingsLayer && !placeOver) {
      void openWaitingBrowser(conversation);
    } else {
      waitingRow.current = { from: visibleRoute.key, conversation };
      void navigate(href);
    }
  };
  useEffect(() => {
    const intent = waitingRow.current;
    if (!intent || intent.from === visibleRoute.key) return;
    waitingRow.current = undefined;
    // ViewHost has already closed the previous scope's panel at commit.
    if (intent.conversation === panelScope) void openWaitingBrowser(panelScope);
  }, [visibleRoute.key, panelScope]);
  if (fixtureName?.startsWith("design") && CatalogPreview)
    return (
      <Suspense
        fallback={
          <main id="main">
            <h1>{t.app.loadingCatalog}</h1>
          </main>
        }
      >
        <CatalogPreview
          scenario={fixtureName === "design-unhappy" ? "unhappy" : "happy"}
          toolLayout={fixtureName === "design-tool-layout"}
          quietTurn={fixtureName === "design-quiet-turn"}
        />
      </Suspense>
    );
  const editorRoute = conversationLocation(location);
  const contextPage =
    panelScope.startsWith("pi:") && conversationQuery.get("context") === "1"
      ? location.key
      : undefined;
  // A conversation's top bar carries the bell; elsewhere, and while Settings
  // lies over the conversation, the rail or the phone's toolbar does. One
  // bell per screen.
  const conversationBell =
    editorRoute && !settingsLayer && !isPlace(visibleRoute.pathname);
  const editorWorkspaceId = selectedAgentId
    ? agentWorkspace &&
      (selectedAgent?.worktree_id ?? agentWorkspace.workspace_id)
    : (conversationWorkspace ?? selected)?.workspace_id;
  // The sign-in window names the conversations whose messages wait.
  const aiSignInTitle = (id: string) => {
    const agent = snapshot?.agents.find((a) => a.agent_id === id);
    return agent ? agentTitle(agent.title) : undefined;
  };
  // Habitat's lines about schedules name a workspace by id.
  const workspaceNameOf = (id: string) => {
    const w = snapshot?.workspaces.find((x) => x.workspace_id === id);
    return w ? (w.display_name ?? w.name) : undefined;
  };
  const content = (
    <AccountWithSharingProvider identity={identity} csrf={csrf}>
      <ServerResourcesProvider
        enabled={
          (phase === "authenticated" || phase === "stale") &&
          !syntheticDemo &&
          server?.administrator === true
        }
        identity={identity}
        csrf={csrf}
        onLogin={requireLogin}
      >
        <WorkspaceNames.Provider value={workspaceNameOf}>
          <PiModelsProvider key={identity} enabled={!!identity}>
            <AISignInProvider
              key={identity}
              identity={identity ?? ""}
              csrf={csrf}
              reported={
                phase === "authenticated" || phase === "stale"
                  ? snapshot?.auth?.ai_refused
                  : undefined
              }
              claudeEnd={
                phase === "authenticated" || phase === "stale"
                  ? snapshot?.auth?.claude_sign_in_end
                  : undefined
              }
              snapshotStartedAt={
                snapshotObservation?.id === snapshot?.snapshot_id
                  ? snapshotObservation?.startedAt
                  : undefined
              }
              showSchedules={visibleRoute.pathname === "/schedules"}
              titles={aiSignInTitle}
              onRefresh={refresh}
            >
              <StatusSource
                extra={shellNoticeItems}
                enabled={!!identity}
                identity={
                  phase === "authenticated" && !syntheticDemo
                    ? identity
                    : undefined
                }
                pathname={location.pathname}
                github={
                  (phase === "authenticated" || phase === "stale") &&
                  concerns(githubWarning, {
                    provider: snapshot?.auth?.provider,
                  })
                    ? githubWarning
                    : undefined
                }
                onReconnect={
                  !syntheticDemo && signInProvider === "github"
                    ? reconnectGitHub
                    : undefined
                }
              >
                <AppShell
                  modeBar={
                    <>
                      <ExplainMode />
                      <ClaudeRenewedNotice />
                      <OrdinaryExplanations
                        locationKey={`${location.pathname}${location.search}`}
                      />
                      {identity && abandonedStop === identity ? (
                        <ToastRegion
                          message={textNow(heldMessagesText).stopLeft}
                        />
                      ) : null}
                      <WorkerAttentionNotice
                        identity={identity}
                        rows={now.yours}
                        connected={phase === "authenticated"}
                      />
                      <ServerBrowserKeeper identity={identity} csrf={csrf} />
                      <SwitcherHost
                        snapshot={snapshot}
                        daemonSessions={daemonSessions}
                        now={now}
                        current={
                          selectedAgentId ??
                          (openConversation?.startsWith("pi:")
                            ? openConversation
                            : undefined)
                        }
                        onLogin={requireLogin}
                      />
                    </>
                  }
                  bell={conversationBell ? undefined : <StatusBell />}
                  navigationBadge={now.yours.length}
                  newShellPlus={
                    !syntheticDemo &&
                    phase === "authenticated" &&
                    csrf &&
                    snapshot?.write_state !== "read_only"
                      ? {
                          onPress: () => openNewConversation(),
                          unsent: hasUnsentDraft,
                        }
                      : undefined
                  }
                  className={landing.entering ? "ah-landing-enter" : undefined}
                  mobileTitle={
                    (visibleRoute.pathname === "/workspaces"
                      ? navigationText[language].workspaces
                      : visibleRoute.pathname === "/shares"
                        ? sharesText[language].title
                        : visibleRoute.pathname === "/schedules"
                          ? schedulesText[language].title
                          : visibleRoute.pathname === "/server"
                            ? serverResourcesTitle.title
                            : visibleRoute.pathname === "/resources"
                              ? resourcesTitle.title
                              : undefined) ??
                    (selectedAgent && agentTitle(selectedAgent.title)) ??
                    (selected
                      ? (selected.display_name ?? selected.name)
                      : undefined) ??
                    (isSettingsRoute(location.pathname)
                      ? t.app.settings
                      : sharedRoute.test(location.pathname)
                        ? multiplayerText[language].sharedWithYou
                        : location.pathname === "/shares"
                          ? sharesText[language].title
                          : location.pathname === "/server"
                            ? serverResourcesTitle.title
                            : location.pathname === "/resources"
                              ? resourcesTitle.title
                              : location.pathname === "/workspaces/new"
                                ? t.app.newWorkspace
                                : location.pathname === "/workspaces/first"
                                  ? newConversationText[language].plus
                                  : "")
                  }
                  fallbackAccount={
                    profile &&
                    (phase === "pi_required" ||
                      phase === "daemon_unavailable") ? (
                      <FallbackAccount
                        profile={profile}
                        onSettings={openSettings}
                        onAdministration={() =>
                          navigate(settingsHref("palvelin"))
                        }
                        onLogout={() => setLogoutPrompt(true)}
                      />
                    ) : undefined
                  }
                  connection={
                    <>
                      <StreamAnnouncer
                        summaryText={
                          connectionNotice.recovered &&
                          !recoveredUpdate &&
                          phase === "authenticated"
                            ? statusText[language].connectionRestored
                            : ""
                        }
                      />
                      {syntheticDemo ? (
                        <div className="ah-demo-banner" role="status">
                          {language !== "fi"
                            ? "SYNTHETIC DEMO · Simulated identity and workspace data · No real sign-in, agents or host connection"
                            : "SYNTEETTINEN DEMO · Simuloitu identiteetti ja workspace-data · Ei oikeaa kirjautumista, agentteja eikä host-yhteyttä"}
                        </div>
                      ) : null}
                      {phase === "authentication_required" ? null : (
                        <UpgradeBanner schedule={upgradeSchedule} />
                      )}
                      {csrf && (
                        <DefaultModelUpdateBanner
                          csrf={csrf}
                          writable={snapshot?.write_state !== "read_only"}
                        />
                      )}
                      <ModelListSaveBanner />
                      {phase === "authentication_required" ||
                      phase === "pi_required" ||
                      phase === "daemon_unavailable" ||
                      landing.show ? null : (
                        <ConnectionBanner
                          onRetry={
                            connectionDegraded || connectionNotice.shown
                              ? manualRefresh
                              : undefined
                          }
                          onReload={reloadForNewBundle}
                          connectionDetail={
                            versionChanged
                              ? undefined
                              : lastOutage.current.reason
                          }
                          state={
                            recoveredUpdate ||
                            (connectionDegraded && versionChanged)
                              ? "version-changed"
                              : connectionDegraded || connectionNotice.shown
                                ? connectionNotice.shown
                                  ? lastOutage.current.state
                                  : "online"
                                : phase === "authenticated"
                                  ? "online"
                                  : "loading"
                          }
                          hostWriteState={
                            snapshot?.write_state === "read_only"
                              ? "read_only"
                              : "writable"
                          }
                        />
                      )}
                    </>
                  }
                  rail={
                    (phase === "authenticated" || phase === "stale") &&
                    snapshot &&
                    conversationStore &&
                    !landing.show ? (
                      <ServerBrowserRowMarks
                        running={browserRunning}
                        identity={identity}
                        csrf={csrf}
                        openRow={openWaitingRow}
                      >
                        <AdaptiveRailPlaces
                          on={true}
                          identity={identity}
                          csrf={csrf}
                          sharesCurrent={visibleRoute.pathname === "/shares"}
                          schedulesCurrent={
                            visibleRoute.pathname === "/schedules"
                          }
                          onNavigate={navigatePlace}
                        >
                          {(places) => (
                            <WorkspaceRailView
                              server={server}
                              onNewConversationQuick={
                                !syntheticDemo &&
                                phase === "authenticated" &&
                                csrf &&
                                snapshot?.write_state !== "read_only"
                                  ? () => openNewConversation()
                                  : undefined
                              }
                              unsentDraft={hasUnsentDraft}
                              settingsOpen={isSettingsRoute(location.pathname)}
                              onPlaceNavigate={navigatePlace}
                              phoneLayout={mobileLayout}
                              places={places}
                              shares={
                                railCompact && !mobileLayout ? null : (
                                  <SharedWithYouRail
                                    key={identity}
                                    pathname={location.pathname}
                                    sessionBinding={identity}
                                  />
                                )
                              }
                              bell={
                                conversationBell ? undefined : <StatusBell />
                              }
                              phase={phase}
                              snapshot={snapshot}
                              profile={profile}
                              source={source}
                              collapsed={railCompact && !mobileLayout}
                              now={now}
                              quietChoice={quietChoice}
                              sectionChoices={sectionChoices}
                              newWorkspaceIds={newWorkspaceIds}
                              onOpenNewWorkspace={openNewConversation}
                              newReason={interactiveCreateReason}
                              onNewConversation={
                                csrf &&
                                phase === "authenticated" &&
                                snapshot.write_state !== "read_only"
                                  ? startInteractive
                                  : undefined
                              }
                              onToggle={() => {
                                if (editorShown)
                                  setRailBesideEditor(!railBesideEditor);
                                else if (serverRailNarrow)
                                  setServerRailWidened((wide) => !wide);
                                else setCollapsed(!collapsed);
                              }}
                              onSettings={openSettings}
                              onLogout={() => setLogoutPrompt(true)}
                              onAdministration={() =>
                                navigate(settingsHref("palvelin"))
                              }
                              pathname={visibleRoute.pathname}
                              archiveConversation={railArchive}
                              renameConversation={railRename}
                              turnConversation={railTurn}
                              icons={icons}
                            />
                          )}
                        </AdaptiveRailPlaces>
                      </ServerBrowserRowMarks>
                    ) : undefined
                  }
                  overlays={
                    <>
                      {trashOutcome ? (
                        <TrashNotice
                          key={`${trashOutcome.result.workspace_id}:${trashOutcome.result.entry ?? ""}`}
                          outcome={trashOutcome}
                          csrf={csrf}
                          refresh={refresh}
                          onClose={() => setTrashOutcome(undefined)}
                        />
                      ) : null}
                      {editorSave &&
                      csrf &&
                      editorSave.csrf === csrf &&
                      editorSave.identity === identity ? (
                        <EditorSaveNotice
                          key={editorSave.id}
                          save={editorSave}
                          csrf={csrf}
                          onClose={() => setEditorSave(undefined)}
                        />
                      ) : null}
                      {archiveNotice?.placement !== "foot"
                        ? archiveFeedback
                        : null}
                      {archiveQuestion && phase === "authenticated" ? (
                        <ArchiveProcessDialog
                          key={`${archiveQuestion.agent.agent_id}:${archiveQuestion.unreadableWorkers ? "unreadable" : ""}:${archiveQuestion.processes.map((p) => `${p.id}:${p.process_token}`).join(",")}:${archiveQuestion.workers.map((w) => `${w.run_id}:${w.round}`).join(",")}:${archiveQuestion.participants.map((p) => `${p.subject}:${p.state}`).join(",")}`}
                          processes={archiveQuestion.processes}
                          workers={archiveQuestion.workers}
                          participants={archiveQuestion.participants}
                          unreadableWorkers={archiveQuestion.unreadableWorkers}
                          onCancel={() => setArchiveQuestion(undefined)}
                          onConfirm={() => {
                            const question = archiveQuestion;
                            setArchiveQuestion(undefined);
                            void changeArchive(
                              question.agent,
                              true,
                              question.origin,
                              undefined,
                              false,
                              question.onLeave,
                              question.processes.map(
                                ({ id, process_token }) => ({
                                  id,
                                  process_token,
                                }),
                              ),
                              question.workers.map(({ run_id, round }) => ({
                                run_id,
                                round,
                              })),
                              question.unreadableWorkers
                                ? true
                                : (question.skipWorkers ?? false),
                              question.participants.map(
                                ({ subject }) => subject,
                              ),
                            );
                          }}
                        />
                      ) : null}
                      <AccountLogoutDialog
                        open={
                          logoutPrompt &&
                          (phase === "authenticated" ||
                            phase === "pi_required" ||
                            phase === "daemon_unavailable")
                        }
                        onClose={() => setLogoutPrompt(false)}
                        onConfirm={logout}
                      />
                      {newChoiceWorkspace &&
                        phase === "authenticated" &&
                        csrf && (
                          <NewConversationModelDialog
                            key={`${identity}:${newChoiceWorkspace}`}
                            csrf={csrf}
                            onClose={() => setNewChoiceWorkspace(undefined)}
                            canStartDefault={
                              canChooseACP(newChoiceWorkspace) &&
                              !createReason(newChoiceWorkspace) &&
                              (!defaultStart?.blocked ||
                                !!confirmedPreferences.workspaceModels[
                                  newChoiceWorkspace
                                ])
                            }
                            antigravity={
                              canChooseACP(newChoiceWorkspace)
                                ? {
                                    workspace: newChoiceWorkspace,
                                    onOpened: (session) => {
                                      if (currentIdentity.current !== identity)
                                        return;
                                      setNewChoiceWorkspace(undefined);
                                      navigate(
                                        acpHref(
                                          session.workspace_id,
                                          session.id,
                                        ),
                                      );
                                    },
                                  }
                                : undefined
                            }
                            onCreate={(choice) =>
                              startFromHome(newChoiceWorkspace, choice)
                            }
                          />
                        )}
                    </>
                  }
                  main={
                    <>
                      {settingsLayer ? (
                        <div className="ah-settings-layer">
                          <div className="ah-state">{settingsView}</div>
                        </div>
                      ) : null}
                      {placeLayer ? (
                        <Routes location={visibleRoute}>
                          <Route
                            path="*"
                            element={
                              <div
                                className="ah-place-layer"
                                tabIndex={-1}
                                inert={settingsLayer}
                                data-under-settings={settingsLayer || undefined}
                              >
                                {visibleRoute.pathname === "/shares" &&
                                snapshot ? (
                                  <SharesPage
                                    key={identity}
                                    snapshot={snapshot}
                                    csrf={csrf}
                                    notice={
                                      aiGap === "missing" ? (
                                        <OnboardingOffer />
                                      ) : undefined
                                    }
                                  />
                                ) : visibleRoute.pathname === "/schedules" &&
                                  snapshot ? (
                                  <SchedulesPage
                                    key={identity}
                                    snapshot={snapshot}
                                    csrf={csrf}
                                    identity={identity}
                                    onOpenConversation={
                                      openScheduleConversation
                                    }
                                  />
                                ) : visibleRoute.pathname === "/server" &&
                                  server?.administrator === true ? (
                                  <ServerResourcesPage
                                    key={identity}
                                    agents={snapshot?.agents}
                                    foreground={!settingsLayer}
                                  />
                                ) : (
                                  <AgentResourcesPage
                                    key={identity}
                                    github={snapshot?.auth?.native_github}
                                  />
                                )}
                              </div>
                            }
                          />
                        </Routes>
                      ) : null}
                      {/* The view keeps its own location under Settings and places, also for the
                  components that read it themselves. */}
                      <Routes location={location}>
                        <Route
                          path="*"
                          element={
                            <div
                              className={
                                phase === "authentication_required"
                                  ? "ah-login-view"
                                  : "ah-state"
                              }
                              inert={settingsLayer || placeLayer}
                              data-under-settings={settingsLayer || undefined}
                              data-under-place={placeLayer || undefined}
                            >
                              {railStartError ? (
                                <PageNotice
                                  data-testid="rail-creation-problem"
                                  title={t.app.railCreateUncertain}
                                  description={railStartError}
                                  tone="neutral"
                                />
                              ) : null}
                              <ViewHost
                                identity={identity}
                                scope={panelScope}
                                guideWorkspaceId={editorWorkspaceId}
                                contextPage={contextPage}
                                preserveForward={traversingHistory}
                                questionsAllowed={
                                  !conversationQuery.has("spinoff")
                                }
                                csrf={
                                  phase === "authenticated" || phase === "stale"
                                    ? csrf
                                    : undefined
                                }
                              >
                                <HelperRestoreContext.Provider
                                  value={
                                    helperRestores.binding === csrf
                                      ? helperRestores.ids
                                      : new Set()
                                  }
                                >
                                  {editorRoute ? (
                                    <WorkspaceEditor
                                      journal={journal}
                                      workspaceId={editorWorkspaceId}
                                      workspaces={snapshot?.workspaces}
                                      identity={identity}
                                      onShownChange={showEditor}
                                      onLeaveSaved={(save) =>
                                        setEditorSave({
                                          ...save,
                                          id: ++editorSaveId.current,
                                          identity,
                                          csrf,
                                        })
                                      }
                                      csrf={
                                        phase === "authenticated" ||
                                        phase === "stale"
                                          ? csrf
                                          : undefined
                                      }
                                    >
                                      {main}
                                    </WorkspaceEditor>
                                  ) : (
                                    main
                                  )}
                                </HelperRestoreContext.Provider>
                              </ViewHost>
                            </div>
                          }
                        />
                      </Routes>
                    </>
                  }
                />
                {(phase === "authenticated" || phase === "stale") &&
                identity &&
                csrf &&
                !syntheticDemo ? (
                  <AdminConfirmation
                    identity={identity}
                    csrf={csrf}
                    profile={profile}
                  />
                ) : null}
              </StatusSource>
            </AISignInProvider>
          </PiModelsProvider>
        </WorkspaceNames.Provider>
      </ServerResourcesProvider>
    </AccountWithSharingProvider>
  );
  return (
    <GitHubRenewal
      key={identity}
      identity={identity}
      route={`${route.pathname}${route.search}`}
      restrictions={nativeGitHub?.restricted_orgs}
      csrf={
        !syntheticDemo &&
        (signInProvider === "github" ||
          signInProvider === "oidc" ||
          localGitHub)
          ? csrf
          : undefined
      }
      reconnect={
        !syntheticDemo && signInProvider === "github" && identity
          ? (repository) => reconnectGitHub(undefined, repository)
          : undefined
      }
    >
      {content}
    </GitHubRenewal>
  );
}

```
