import {
  type ComponentProps,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router";
import { ArchiveNotice } from "../components/ArchiveNotice";
import { agentPresentation } from "../components/agentPresentation";
import { ControlButton, LinkRow } from "../components/ControlElements";
import {
  GitStatusDetails,
  type GitSummaryFacts,
} from "../components/GitStatus";
import { HabitatMark, type MarkAsk } from "../components/HabitatMark";
import {
  type HomeConversation,
  useCardArchiveAction,
} from "../components/HomeWorkspaces";
import { Icon } from "../components/Icon";
import { agentMark, waitTargetOf } from "../components/markState";
import { Dialog } from "../components/Overlays";
import { PendingNote } from "../components/PendingNote";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { WorkspacePathCopy } from "../components/WorkspaceActions";
import { WorkspaceGitLayer } from "../components/WorkspaceGitLayer";
import type { WorkspaceIconModel } from "../components/WorkspaceIcon";
import { WorkspaceIcon } from "../components/WorkspaceIcon";
import { WorkspaceIconPicker } from "../components/WorkspaceIconPicker";
import { WorkspaceIconSuggestions } from "../components/WorkspaceIconSuggestions";
import type { OwnerConversation } from "../components/WorktreeAttention";
import { liveText, useText } from "../i18n";
import { listComma } from "../i18n/facts";
import { attentionSoundText } from "../text/attentionSound";
import { homeWorkspacesText } from "../text/homeWorkspaces";
import { workspaceActionsText } from "../text/workspaceActions";
import { workspacePageText } from "../text/workspacePage";
import { ACPConversationList } from "./AntigravityConversation";
import {
  chooseWorkspaceSound,
  useExperimentalFeature,
  useSessionPreferences,
} from "./accountPreferences";
import { playSound } from "./attentionSound";
import { useGitStatus } from "./ConversationGitStatus";
import type { PendingPhase } from "./mutations";
import { type Choice, PiModelSelector } from "./PiModelSelector";
import type { RailProjection } from "./railNow";
import { StartMultiplayer } from "./StartMultiplayer";
import { settingsHref } from "./settingsRoute";
import { type Snapshot, sourceState, type Workspace } from "./snapshot";
import type { HostChange } from "./store";
import { TaskfleetOwnerWorkspace } from "./TaskfleetOwnerTrial";
import { useWorkspaceModel } from "./useWorkspaceModel";
import { type DeletionOutcome, WorkspaceDeletion } from "./WorkspaceDeletion";
import { WorkspaceGitHub } from "./WorkspaceGitHub";
import { WorkspaceLanding } from "./WorkspaceLanding";
import { WorkspaceModelTile } from "./WorkspaceModelTile";
import {
  SettingsRow,
  WorkspaceNameRow,
  WorkspaceSoundRow,
} from "./WorkspaceSettingRows";
import { WorkspacesArchive } from "./WorkspacesArchive";
import { WorktreeCleanup } from "./WorktreeCleanup";
import { pruneWorkspaceFolds, useWorkspaceFolds } from "./workspaceFolds";
import { type IconSeen, useIconSuggestions } from "./workspaceIconSuggestions";
import {
  iconPicker,
  iconSetting,
  imageSuggestionReason,
  isImageCandidate,
  localSuggestions,
  previewIcon,
} from "./workspaceIcons";
import { commitNote, useWorkspaceIconWrite } from "./workspaceIconWrite";
import {
  readWorkspacesView,
  rememberWorkspacePlace,
} from "./workspacesPageState";
import { ConversationLine, Fold, useReturnFocus } from "./workspacesParts";
import "./WorkspaceCalm.css";
import "./WorkspacePage.css";

const txt = liveText(workspacePageText);

/** After an icon choice: what was written to which file and whether it was
 * committed, Kumoa when there was an icon line to return to, and the way
 * back to the suggestions. */
function IconWrittenNotice({
  written,
  logo,
  onUndo,
  onSuggestions,
  onClose,
}: {
  written: NonNullable<ReturnType<typeof useWorkspaceIconWrite>["written"]>;
  logo?: string;
  onUndo: (previous: string) => void;
  onSuggestions: () => void;
  onClose: () => void;
}) {
  const name =
    written.value === "auto"
      ? liveText(workspacePageText).iconAuto
      : written.value === logo
        ? liveText(workspacePageText).iconLogo
        : /\.(svg|png|webp|jpe?g)$/i.test(written.value)
          ? liveText(workspacePageText).iconImage
          : written.value;
  const problem = commitNote(written.commit);
  const detail =
    written.commit === "unchanged"
      ? txt.unchanged
      : written.commit === "not_git"
        ? txt.written
        : written.commit === "committed"
          ? txt.committed
          : undefined;
  const previous = written.previous;
  return (
    <ArchiveNotice
      kind="workspace-icon"
      message={written.undo ? txt.iconRestored : txt.icon}
      title={name}
      detail={detail ? txt.suggestionsBack(detail) : undefined}
      problem={problem}
      busy={false}
      restoreLabel={txt.undo}
      onRestore={
        !written.undo &&
        previous !== undefined &&
        (written.commit === "committed" || written.commit === "not_git")
          ? () => onUndo(previous)
          : undefined
      }
      link={{ label: txt.suggestions, onPress: onSuggestions }}
      onClose={onClose}
    />
  );
}

export function WorkspacePage({
  workspace,
  conversations,
  csrf,
  identity,
  onNew,
  onNewWorktree,
  onArchive,
  archiveReason,
  onNewChoice,
  onNewInteractive,
  antigravity,
  startReason,
  startCatalogUnavailable,
  onRecheckCreation,
  defaultRefused,
  defaultUnavailable,
  onRefreshDefault,
  onVisibility,
  visibilityPhase,
  visibilityProblem = "",
  onRename,
  renamePhase,
  renameProblem = "",
  conversationProblem = "",
  onDismissProblem,
  refresh,
  onDeleted,
  icon,
  onIconChanged,
  onLogin,
  ownerConversation,
  onRestoreConversation,
  binding,
  snapshot,
  now,
  daemonSessions,
}: {
  workspace: Workspace;
  conversations: HomeConversation[];
  csrf?: string;
  /** The person whose new-conversation draft a chosen goal prepares. */
  identity?: string;
  onNew?: ComponentProps<typeof WorkspaceLanding>["onNew"];
  onNewWorktree?: (id: string) => void;
  onArchive?: (id: string) => Promise<boolean>;
  archiveReason?: (conversation: HomeConversation) => string;
  onNewChoice?: (id: string, choice: Choice) => void;
  onNewInteractive?: (id: string) => void;
  antigravity?: boolean;
  startReason?: string;
  startCatalogUnavailable?: boolean;
  onRecheckCreation?: () => void;
  defaultRefused?: boolean;
  defaultUnavailable?: boolean;
  onRefreshDefault?: () => void;
  /** Archive (hide) or restore: optimistic, shown at once (ADR 0023). */
  onVisibility?: (hidden: boolean) => Promise<boolean>;
  visibilityPhase?: PendingPhase;
  visibilityProblem?: string;
  /** Rename: optimistic as well; the dialog closes at once. */
  onRename?: (display: string) => void;
  renamePhase?: PendingPhase;
  renameProblem?: string;
  /** A refused pending command on one of its conversations, with its reason. */
  conversationProblem?: string;
  onDismissProblem?: () => void;
  refresh: () => void;
  /** The workspace left ~/src: the app shows the outcome and leaves the page. */
  onDeleted?: (outcome: DeletionOutcome) => void;
  /** The workspace's icon, as the rail reads it. */
  icon?: WorkspaceIconModel;
  /** A confirmed icon choice, for the host model the rail reads. */
  onIconChanged?: (change: HostChange) => void;
  onLogin?: () => void;
  /** The conversation that started a worktree's run, archived or not. */
  ownerConversation?: (id: string) => OwnerConversation | undefined;
  /** Restores an archived conversation; false when it was refused. An
   * unconfirmed restore still opens it, where the conversation shows its
   * own archive state and Restore. */
  onRestoreConversation?: (id: string) => Promise<boolean>;
  binding: string;
  snapshot: Snapshot;
  now: RailProjection;
  daemonSessions: { agent_id: string; workspace_id: string }[];
}) {
  const navigate = useNavigate();
  const pageTxt = useText(workspacePageText);
  const actionTxt = useText(workspaceActionsText);
  const homeTxt = useText(homeWorkspacesText);
  const soundTxt = useText(attentionSoundText);
  const taskfleetOwnerTrial = useExperimentalFeature("taskfleet-owner-pi");
  const archiveAction = useCardArchiveAction(onArchive);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryChoice, setRecoveryChoice] = useState<Choice>();
  const deleteButton = useRef<HTMLButtonElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [hideNotice, setHideNotice] = useState(false);
  const [multiplayerNoticeHost, setMultiplayerNoticeHost] =
    useState<HTMLDivElement | null>(null);
  const hidden = workspace.visibility === "hidden";
  const folds = useWorkspaceFolds(binding);
  const scope = `ws:${workspace.workspace_id}`;
  const settingsOpen = folds.isOpen(`own:${workspace.workspace_id}:settings`);
  const isGit =
    workspace.kind === "git_main_worktree" ||
    workspace.kind === "git_linked_worktree";
  const gitStatus = useGitStatus(workspace, csrf, {
    eager: folds.isOpen(`own:${workspace.workspace_id}:git`),
  });
  const git = gitStatus.detail;
  const iconWrite = useWorkspaceIconWrite({
    workspace,
    csrf,
    refresh,
    reread: gitStatus.details.onReread,
    onChanged: onIconChanged,
    onLogin,
  });
  const soundPreferences = useSessionPreferences();
  const sound = soundPreferences.sound;
  const ownSound = sound.workspaces[workspace.workspace_id];
  const [suggestDismissed, setSuggestDismissed] = useState(false);
  const [suggestAgain, setSuggestAgain] = useState(false);
  const suggestWanted =
    !!icon &&
    settingsOpen &&
    iconWrite.available &&
    !iconWrite.pending &&
    (suggestAgain ||
      (iconSetting(workspace) === undefined && !suggestDismissed));
  const suggestions = useIconSuggestions(
    workspace.workspace_id,
    csrf,
    suggestWanted,
    identity,
  );
  const speech = useMemo(
    () => ({ onOpenSettings: () => navigate(settingsHref("sanelu")) }),
    [navigate],
  );
  const acceptIcon = (value: string) => {
    setSuggestAgain(false);
    void iconWrite.choose(value);
  };
  const archive = (next: boolean) => {
    if (!onVisibility) return;
    setHideNotice(next);
    void onVisibility(next).then((ok) => {
      if (!ok && next) setHideNotice(false);
    });
  };
  const displayPath = workspace.path?.endsWith(`/src/${workspace.name}`)
    ? `~/src/${workspace.name}`
    : (workspace.path ?? workspace.name);
  const summary = !gitStatus.readError ? gitStatus.facts : undefined;
  const gitControl = isGit ? (
    <WorkspaceGitLayer
      label={pageTxt.gitDetails}
      title={`Git · ${workspace.name}`}
      open={gitStatus.open}
      onOpenChange={gitStatus.setOpen}
    >
      {summary || git ? (
        <GitStatusDetails
          embedded
          summary={(summary ?? git) as GitSummaryFacts}
          {...gitStatus.details}
        />
      ) : (
        <p role="status">{txt.gitUnreadable}</p>
      )}
      {workspace.kind === "git_main_worktree" &&
      (workspace.git_remote === "none" || workspace.publish_continuation) ? (
        <WorkspaceGitHub
          workspace={workspace}
          csrf={csrf}
          refresh={() => {
            refresh();
            gitStatus.details.onReread();
          }}
        />
      ) : null}
    </WorkspaceGitLayer>
  ) : (
    <p className="ah-git-note">
      {workspace.kind === "directory" ? txt.directory : txt.gitUnknown}
    </p>
  );
  const iconPickerElement = icon ? (
    <WorkspaceIconPicker
      model={iconPicker(icon, workspace, iconWrite.pending)}
      onChoose={acceptIcon}
      isDisabled={!iconWrite.available}
      disabledReason={txt.iconUnavailable}
      variant="row"
      rowLabel={soundTxt.stripIcon}
      footer={(close) => (
        <ControlButton
          data-testid="workspace-icon-ask-model"
          size="row"
          variant="quiet"
          onPress={() => {
            close();
            setSuggestDismissed(false);
            setSuggestAgain(true);
          }}
        >
          <Icon name="spark" /> {txt.askModel}
        </ControlButton>
      )}
    />
  ) : null;
  const startChoice = useWorkspaceModel(workspace.workspace_id, identity);
  const startAction = onNewInteractive ?? onNew;
  const startBlocked = onNewInteractive ? undefined : startReason;
  const settingsAvailable = !!csrf && workspace.mutation_state === "allowed";
  const refreshDefault = onRefreshDefault ? (
    <ControlButton size="row" variant="quiet" onPress={onRefreshDefault}>
      {txt.refreshDefault}
    </ControlButton>
  ) : undefined;

  const goto = (
    id: string,
    href: string,
    _row?: unknown,
    archive?: boolean,
  ) => {
    const main = document.getElementById("main");
    rememberWorkspacePlace(binding, scope, id, main?.scrollTop ?? 0, !!archive);
    navigate(href);
  };
  useEffect(() => {
    if (sourceState(snapshot) !== "confirmed") return;
    pruneWorkspaceFolds(
      binding,
      new Set(snapshot.workspaces.map((w) => w.workspace_id)),
    );
  }, [binding, snapshot]);
  useReturnFocus(binding, scope);

  const broken = useMemo(
    () =>
      conversations.filter((c) => {
        const row = [...now.yours, ...now.running, ...now.quiet].find(
          (r) => r.agentId === c.id,
        );
        if (row) return !!row.failed;
        const agent = snapshot.agents.find((a) => a.agent_id === c.id);
        if (!agent) return false;
        return (
          agent.failure !== undefined ||
          agent.interrupted_turn === true ||
          (!!agent.rest &&
            !agent.rest.awake &&
            (agent.rest.cause === "crash" ||
              (agent.rest.cause !== "person" && !!agent.interrupted_turn)))
        );
      }),
    [conversations, now.yours, now.running, now.quiet, snapshot.agents],
  );
  const brokenIds = new Set(broken.map((c) => c.id));
  const waiting = useMemo(
    () =>
      conversations.filter((c) => !brokenIds.has(c.id) && c.status?.yourTurn),
    [conversations, brokenIds],
  );
  const waitingIds = new Set(waiting.map((c) => c.id));
  const done = useMemo(
    () =>
      conversations.filter(
        (c) =>
          !brokenIds.has(c.id) &&
          !waitingIds.has(c.id) &&
          c.process === "confirmed_exited" &&
          !(c.status?.newReply ?? c.attention === "new"),
      ),
    [conversations, brokenIds, waitingIds],
  );
  const doneIds = new Set(done.map((c) => c.id));
  const open = useMemo(
    () =>
      conversations.filter(
        (c) =>
          !brokenIds.has(c.id) && !waitingIds.has(c.id) && !doneIds.has(c.id),
      ),
    [conversations, brokenIds, waitingIds, doneIds],
  );
  const archivedHere = useMemo(
    () =>
      snapshot.agents.filter(
        (a) =>
          a.workspace_id === workspace.workspace_id && a.archive === "archived",
      ),
    [snapshot.agents, workspace.workspace_id],
  );
  const archiveIncomplete =
    snapshot.sources.find((f) => f.source === "annotation")?.state !==
      "confirmed" ||
    snapshot.sources.find((f) => f.source === "pi_history")?.state !==
      "confirmed";
  const savedArchive = readWorkspacesView(binding, scope);
  const showArchive =
    archivedHere.length > 0 ||
    archiveIncomplete ||
    !!savedArchive?.lastRow ||
    (savedArchive?.restored.length ?? 0) > 0;

  const markOf = (c: HomeConversation) => {
    if (brokenIds.has(c.id)) return <HabitatMark state="error" size={16} />;
    const unread = c.status?.newReply ?? c.attention === "new";
    const activity = c.status?.activity ?? agentPresentation(c).activity;
    const state =
      c.status?.yourTurn || unread
        ? "waiting"
        : agentMark({
            activity,
            waitTarget: waitTargetOf({
              waitingOn: c.waitingOn,
              spinoffWorking: c.spinoffsWorking,
              wakeAt: c.wakeAt,
            }),
          });
    return (
      <HabitatMark
        state={state}
        size={16}
        ask={c.pendingQuestion ? ("question" as MarkAsk) : undefined}
      />
    );
  };
  const line = (
    c: HomeConversation,
    state: "yours" | "running" | "quiet",
    ws = false,
  ) => {
    const reason =
      archiveAction.pendingId === c.id
        ? homeTxt.archiving
        : (archiveReason?.(c) ??
          (archiveAction.run ? "" : homeTxt.archiveUnavailable));
    return (
      <ConversationLine
        key={c.id}
        id={c.id}
        title={c.title}
        href={c.href}
        state={state}
        mark={markOf(c)}
        said={c.status?.label}
        bad={brokenIds.has(c.id) ? c.status?.label : undefined}
        wsName={ws ? (workspace.display_name ?? workspace.name) : undefined}
        error={
          archiveAction.errorId === c.id ? homeTxt.archiveFailed : undefined
        }
        testId={`home-conversation-${c.id}`}
        onOpen={goto}
        onArchive={
          archiveAction.run
            ? () => {
                void archiveAction.run?.(c.id);
              }
            : undefined
        }
        archiveReason={reason}
        archiveLabel={homeTxt.archive}
        readOnlyLabel={c.browserSession ? undefined : homeTxt.readOnly}
      />
    );
  };

  return (
    <div
      className="ah-ws-page cw cw-own ah-workspace-page"
      data-testid="own-page"
      data-dir="1"
    >
      <header className="cw-head">
        {icon ? <WorkspaceIcon icon={icon} size="m" /> : <Icon name="folder" />}
        <h1 className="cw-mono" data-testid="workspace-title">
          {workspace.display_name ?? workspace.name}
        </h1>
        <button
          type="button"
          className="cw-button"
          data-testid="conversation-start"
          disabled={!startAction || !!startBlocked}
          title={
            startBlocked ||
            (startChoice.model
              ? actionTxt.newConversationWith(
                  `${startChoice.model}${startChoice.thinking ? ` · ${startChoice.thinking}` : ""}`,
                )
              : actionTxt.newConversation)
          }
          onClick={() => startAction?.(workspace.workspace_id)}
        >
          <Icon name="plus" />
          <span>{actionTxt.newConversation}</span>
        </button>
      </header>
      <div
        className="ah-workspace-multiplayer-notice"
        ref={setMultiplayerNoticeHost}
      />
      {hidden ? (
        <span className="ah-workspace-hidden">{txt.hidden}</span>
      ) : null}
      {csrf && onDeleted && deleteOpen ? (
        <WorkspaceDeletion
          workspace={workspace}
          csrf={csrf}
          isOpen
          onClose={() => {
            setDeleteOpen(false);
            queueMicrotask(() => deleteButton.current?.focus());
          }}
          onDone={(outcome) => {
            setDeleteOpen(false);
            onDeleted(outcome);
          }}
          refresh={refresh}
          conversation={(agentId) =>
            conversations.find((c) => c.id === agentId)
          }
        />
      ) : null}
      {hideNotice && hidden ? (
        <ArchiveNotice
          kind="workspace-archive"
          title={workspace.display_name ?? workspace.name}
          message={txt.hiddenNotice}
          detail={txt.hiddenRail}
          restoreLabel={txt.undo}
          busy={false}
          onRestore={() => archive(false)}
          onClose={() => setHideNotice(false)}
        />
      ) : null}
      <PendingNote phase={visibilityPhase ?? renamePhase} />
      {icon && iconWrite.written ? (
        <IconWrittenNotice
          written={iconWrite.written}
          logo={workspace.icon_logo?.path}
          onUndo={(previous) => void iconWrite.choose(previous, true)}
          onSuggestions={() => {
            iconWrite.dismissWritten();
            setSuggestDismissed(false);
            setSuggestAgain(true);
          }}
          onClose={iconWrite.dismissWritten}
        />
      ) : null}
      {icon && iconWrite.note ? (
        <p role="status" data-testid="workspace-icon-note">
          {iconWrite.note}
        </p>
      ) : null}
      {visibilityProblem ? <p role="alert">{visibilityProblem}</p> : null}
      {renameProblem ? <p role="alert">{renameProblem}</p> : null}
      {conversationProblem ? (
        <p role="alert">
          {conversationProblem}{" "}
          {onDismissProblem ? (
            <ControlButton
              data-testid="dialog-close"
              variant="quiet"
              size="inline"
              onPress={onDismissProblem}
            >
              {txt.close}
            </ControlButton>
          ) : null}
        </p>
      ) : null}
      {startCatalogUnavailable ? (
        <ServiceFailureRow
          status="info"
          announce="status"
          message={startReason}
          action={refreshDefault}
        />
      ) : startReason ? (
        <p role="status">{startReason}</p>
      ) : null}
      {onRecheckCreation ? (
        <ControlButton
          data-testid="creation-recheck"
          size="row"
          variant="secondary"
          onPress={onRecheckCreation}
        >
          {txt.recheckCreation}
        </ControlButton>
      ) : null}
      {defaultUnavailable && !startCatalogUnavailable ? refreshDefault : null}
      {defaultRefused && onNewChoice ? (
        <Dialog
          data-testid="model-picker-open"
          triggerLabel={txt.chooseModel}
          title={txt.modelTitle}
          isOpen={recoveryOpen}
          onOpenChange={setRecoveryOpen}
        >
          <PiModelSelector
            csrf={csrf}
            scope="new"
            onChoice={setRecoveryChoice}
          />
          <ControlButton
            data-testid="conversation-model-start"
            size="page"
            isDisabled={!recoveryChoice || !csrf}
            onPress={() => {
              if (recoveryChoice) {
                onNewChoice(workspace.workspace_id, recoveryChoice);
                setRecoveryOpen(false);
              }
            }}
          >
            {txt.startWithModel}
          </ControlButton>
        </Dialog>
      ) : null}

      <div className="cw-parts">
        {broken.length ? (
          <ul className="cw-lines cw-broken" data-testid="own-broken">
            {broken.map((c) => line(c, "yours", false))}
          </ul>
        ) : null}
        {waiting.length ? (
          <Fold
            id={`own:${workspace.workspace_id}:waits`}
            name={pageTxt.waitingSection}
            count={waiting.length ? String(waiting.length) : undefined}
            kind="part"
            mark={<HabitatMark state="waiting" size={18} />}
            open={folds.isOpen(`own:${workspace.workspace_id}:waits`)}
            onToggle={() => folds.toggle(`own:${workspace.workspace_id}:waits`)}
          >
            {() => (
              <ul className="cw-lines">
                {waiting.map((c) => line(c, "yours", false))}
              </ul>
            )}
          </Fold>
        ) : null}
        {open.length ||
        done.length ||
        (taskfleetOwnerTrial && identity && csrf) ||
        antigravity ? (
          <Fold
            id={`own:${workspace.workspace_id}:open`}
            name={pageTxt.otherOpen}
            count={String(open.length + done.length)}
            kind="part"
            mark={
              open.some((c) => c.status?.activity === "working") ? (
                <HabitatMark state="working" size={18} />
              ) : null
            }
            open={folds.isOpen(`own:${workspace.workspace_id}:open`)}
            onToggle={() => folds.toggle(`own:${workspace.workspace_id}:open`)}
          >
            {() => (
              <>
                {open.length ? (
                  <ul className="cw-lines" data-testid="open-conversations">
                    {open.map((c) =>
                      line(
                        c,
                        c.status?.activity === "working" ? "running" : "quiet",
                        false,
                      ),
                    )}
                  </ul>
                ) : (
                  <p data-testid="workspace-conversations-empty">
                    {pageTxt.empty}
                  </p>
                )}
                {taskfleetOwnerTrial && identity && csrf ? (
                  <TaskfleetOwnerWorkspace
                    key={`${identity}:${workspace.workspace_id}`}
                    workspace={workspace.workspace_id}
                    csrf={csrf}
                  />
                ) : null}
                {antigravity ? (
                  <ACPConversationList
                    key={identity}
                    workspace={workspace.workspace_id}
                  />
                ) : null}
                {done.length ? (
                  <details
                    className="ah-workspace-done"
                    open={folds.isOpen(`own:${workspace.workspace_id}:done`)}
                    onToggle={(event) => {
                      const key = `own:${workspace.workspace_id}:done`;
                      if (event.currentTarget.open !== folds.isOpen(key))
                        folds.toggle(key);
                    }}
                  >
                    <summary>{pageTxt.done(done.length)}</summary>
                    <ul>
                      {done.map((c) => (
                        <li key={c.id} data-matter={c.id}>
                          <div className="cw-row">
                            <LinkRow
                              href={c.href}
                              kind="inline"
                              className="cw-open"
                              onNavigate={() => goto(c.id, c.href)}
                            >
                              {c.title}
                            </LinkRow>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </>
            )}
          </Fold>
        ) : null}
        {showArchive ? (
          <Fold
            id={`own:${workspace.workspace_id}:archive`}
            name={pageTxt.archive}
            count={String(archivedHere.length)}
            kind="part"
            note={
              archiveIncomplete ? (
                <em className="cw-gap">
                  <Icon name="warning" />
                  {pageTxt.archiveGap}
                </em>
              ) : null
            }
            open={folds.isOpen(`own:${workspace.workspace_id}:archive`)}
            onToggle={() =>
              folds.toggle(`own:${workspace.workspace_id}:archive`)
            }
          >
            {() => (
              <WorkspacesArchive
                binding={binding}
                scope={scope}
                snapshot={snapshot}
                now={now}
                daemonSessions={daemonSessions}
                onLogin={onLogin}
                onRefresh={refresh}
                fixedWorkspaceId={workspace.workspace_id}
                onOpen={goto}
              />
            )}
          </Fold>
        ) : null}
        {workspace.facts.some(
          (f) => f.source === "filesystem" && f.state === "confirmed",
        ) ? (
          <Fold
            id={`own:${workspace.workspace_id}:goals`}
            name={pageTxt.goals}
            kind="part"
            open={folds.isOpen(`own:${workspace.workspace_id}:goals`)}
            onToggle={() => folds.toggle(`own:${workspace.workspace_id}:goals`)}
          >
            {() => (
              <WorkspaceLanding
                key={workspace.workspace_id}
                workspaceId={workspace.workspace_id}
                identity={identity}
                onNew={onNew}
                startReason={startReason}
                namesOnly
              />
            )}
          </Fold>
        ) : null}
        <Fold
          id={`own:${workspace.workspace_id}:git`}
          name={pageTxt.changes}
          count={
            summary?.dirty_count || git?.files.length
              ? String(git?.files.length ?? summary?.dirty_count)
              : undefined
          }
          kind="part"
          open={folds.isOpen(`own:${workspace.workspace_id}:git`)}
          onToggle={() => folds.toggle(`own:${workspace.workspace_id}:git`)}
        >
          {() => (
            <>
              {git?.files.length ? (
                <ul className="cw-lines cw-files">
                  {git.files.map((file) => (
                    <li key={file.path} className="cw-line">
                      <div className="cw-row">
                        <span className="cw-open cw-still">
                          <span className="cw-title cw-mono">{file.path}</span>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="ah-workspace-git">
                {gitControl}
                <button
                  type="button"
                  className="cw-button"
                  data-testid="open-github"
                  disabled={!workspace.git_summary?.github_repo}
                  title={
                    workspace.git_summary?.github_repo
                      ? actionTxt.openGitHubRepo(
                          workspace.git_summary.github_repo,
                        )
                      : actionTxt.noOrigin
                  }
                  onClick={() => {
                    if (workspace.git_summary?.github_repo)
                      window.open(
                        `https://github.com/${workspace.git_summary.github_repo}`,
                        "_blank",
                        "noopener,noreferrer",
                      );
                  }}
                >
                  <Icon name="github" />
                  <span>{actionTxt.openGitHub}</span>
                </button>
              </div>
              {csrf && workspace.kind === "git_main_worktree" ? (
                <WorktreeCleanup
                  csrf={csrf}
                  workspaceId={workspace.workspace_id}
                  hideWhenEmpty
                  onChanged={refresh}
                  conversation={ownerConversation}
                  onOpenConversation={(c) => {
                    if (!c.archived) goto(c.id, c.href);
                    else if (onRestoreConversation)
                      void onRestoreConversation(c.id).then((ok) => {
                        if (ok) goto(c.id, c.href);
                      });
                  }}
                />
              ) : null}
            </>
          )}
        </Fold>
        <Fold
          id={`own:${workspace.workspace_id}:settings`}
          name={pageTxt.settings}
          kind="part"
          open={folds.isOpen(`own:${workspace.workspace_id}:settings`)}
          onToggle={() =>
            folds.toggle(`own:${workspace.workspace_id}:settings`)
          }
        >
          {() => (
            <>
              <p className="cw-intro cw-path">
                <code data-testid="workspace-path" title={workspace.path}>
                  {displayPath}
                </code>
                <WorkspacePathCopy path={workspace.path} inline />
              </p>
              <ul className="cw-lines cw-settings" aria-label={soundTxt.strip}>
                <SettingsRow testId="setting-name">
                  <WorkspaceNameRow
                    name={workspace.display_name ?? workspace.name}
                    folder={displayPath}
                    onRename={
                      onRename && settingsAvailable
                        ? (value) => onRename(value)
                        : undefined
                    }
                  />
                </SettingsRow>
                {iconPickerElement ? (
                  <SettingsRow testId="strip-icon">
                    {iconPickerElement}
                  </SettingsRow>
                ) : null}
                <SettingsRow testId="setting-sound">
                  <WorkspaceSoundRow
                    workspaceId={workspace.workspace_id}
                    sound={ownSound ?? sound.default}
                    ownSound={ownSound}
                    defaultSound={sound.default}
                    length={sound.length}
                    enabled={sound.enabled}
                    onChoose={
                      soundPreferences.identity &&
                      soundPreferences.csrf &&
                      soundPreferences.loaded
                        ? (id) => {
                            if (
                              soundPreferences.identity &&
                              soundPreferences.csrf
                            )
                              void chooseWorkspaceSound(
                                soundPreferences.identity,
                                workspace.workspace_id,
                                id,
                                soundPreferences.csrf,
                              );
                          }
                        : undefined
                    }
                    onPreview={(id, where) =>
                      playSound(id, sound.length, where)
                    }
                  />
                </SettingsRow>
                <SettingsRow testId="setting-model">
                  <WorkspaceModelTile
                    workspace={workspace.workspace_id}
                    identity={identity}
                    csrf={csrf}
                    selection={startChoice}
                    variant="row"
                    onEdit={() =>
                      navigate(`${settingsHref("tekoaly")}?from=view#models`)
                    }
                  />
                </SettingsRow>
                {csrf && identity && !hidden ? (
                  <SettingsRow testId="setting-multiplayer">
                    <StartMultiplayer
                      key={`${identity}:${csrf}:${workspace.workspace_id}`}
                      workspace={workspace.workspace_id}
                      csrf={csrf}
                      identity={identity}
                      blocked={!!startReason}
                      noticeHost={multiplayerNoticeHost}
                      row
                    />
                  </SettingsRow>
                ) : null}
                {workspace.kind === "git_main_worktree" ? (
                  <SettingsRow testId="setting-worktree">
                    <button
                      type="button"
                      className="cw-open"
                      data-testid="new-worktree"
                      aria-label={actionTxt.newWorktreeIn(
                        workspace.display_name ?? workspace.name,
                      )}
                      title={startBlocked || actionTxt.newWorktreeHint}
                      disabled={!onNewWorktree || !!startBlocked}
                      onClick={() => onNewWorktree?.(workspace.workspace_id)}
                    >
                      <span className="cw-mark">
                        <Icon name="worktreeNew" />
                      </span>
                      <span className="cw-title">{actionTxt.newWorktree}</span>
                    </button>
                  </SettingsRow>
                ) : null}
                <SettingsRow testId="setting-visibility">
                  <button
                    type="button"
                    className="cw-open"
                    data-testid={
                      hidden ? "workspace-restore" : "workspace-archive"
                    }
                    aria-label={hidden ? actionTxt.restore : actionTxt.hide}
                    title={
                      !settingsAvailable || !onVisibility
                        ? actionTxt.changesUnavailable
                        : hidden
                          ? actionTxt.restoreHint
                          : actionTxt.hideHint
                    }
                    disabled={!settingsAvailable || !onVisibility}
                    onClick={() => archive(!hidden)}
                  >
                    <span className="cw-mark">
                      <Icon name={hidden ? "eye" : "eyeOff"} />
                    </span>
                    <span className="cw-title">
                      {hidden ? actionTxt.restore : actionTxt.hide}
                    </span>
                  </button>
                </SettingsRow>
                <SettingsRow testId="setting-delete">
                  <button
                    ref={deleteButton}
                    type="button"
                    className="cw-open cw-danger"
                    data-testid="delete-workspace"
                    aria-label={actionTxt.delete}
                    title={
                      settingsAvailable && onDeleted
                        ? actionTxt.delete
                        : actionTxt.deleteUnavailable
                    }
                    disabled={
                      !settingsAvailable ||
                      !csrf ||
                      !onDeleted ||
                      !workspace.observation_token
                    }
                    onClick={() => setDeleteOpen(true)}
                  >
                    <span className="cw-mark">
                      <Icon name="trash" />
                    </span>
                    <span className="cw-title">{actionTxt.delete}</span>
                  </button>
                </SettingsRow>
              </ul>
              {icon && suggestWanted && suggestions.state ? (
                <WorkspaceIconSuggestions
                  model={(() => {
                    const state = suggestions.state;
                    const round = state.rounds[state.at];
                    return {
                      status: state.status,
                      reason: state.reason,
                      items: round
                        ? round.suggestions.map((s) => ({
                            value: s.icon,
                            why: s.why,
                            icon: previewIcon(icon, workspace, s.icon),
                            label:
                              s.icon === workspace.icon_logo?.path
                                ? txt.repoLogo
                                : isImageCandidate(s.icon)
                                  ? imageSuggestionReason(s.icon)
                                  : undefined,
                          }))
                        : state.status === "failed"
                          ? localSuggestions(icon, workspace)
                          : undefined,
                      reply: round?.reply,
                      wishing: !!state.wish,
                      startedAt: state.startedAt,
                      round: { at: state.at, count: state.rounds.length },
                      seen: seenText(state.seen),
                      model: round?.model,
                    };
                  })()}
                  onAccept={acceptIcon}
                  onAsk={suggestions.ask}
                  onRound={suggestions.move}
                  onOpenSettings={() => navigate(settingsHref("tekoaly"))}
                  csrf={csrf}
                  speech={speech}
                  onDismiss={() => {
                    setSuggestDismissed(true);
                    setSuggestAgain(false);
                  }}
                />
              ) : null}
            </>
          )}
        </Fold>
      </div>
    </div>
  );
}

/** What the model was shown, in the words the row's footer uses. */
function seenText(seen: IconSeen | undefined) {
  if (!seen) return txt.seenAll;
  const languages = seen.languages
    ?.map((l) => txt.languagePercent(l.name, l.percent))
    .join(listComma());
  return [
    txt.seenName,
    seen.readme ? txt.seenReadme : "",
    seen.start_page ? txt.seenStart : "",
    languages ? txt.seenLanguages(languages) : "",
    seen.logo ? txt.seenLogo : "",
  ]
    .filter(Boolean)
    .join(listComma());
}
