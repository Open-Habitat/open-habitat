import { useEffect, useId, useRef, useState } from "react";
import type { RecapRead } from "../app/conversations";
import { currentRecap, readRecap } from "../app/conversations";
import type { ConversationStatus, WorkspaceTurns } from "../app/railNow";
import type { Workspace } from "../app/snapshot";
import { liveText } from "../i18n";
import { homeWorkspacesText } from "../text/homeWorkspaces";
import { agentPresentation, waitedFor, waitingName } from "./agentPresentation";
import { ControlButton, LinkRow } from "./ControlElements";
import { HabitatMark } from "./HabitatMark";
import { Icon } from "./Icon";
import { agentMark, waitTargetOf } from "./markState";
import { LatestMessageAge, useMinuteNow } from "./RecapCard";
import type { ReturnConversation } from "./ReturnView";
import { StatusMark } from "./Status";
import { Surface } from "./Surface";
import { WorkspaceActions } from "./WorkspaceActions";
import "./HomeWorkspaces.css";
import { factSeparator, listComma } from "../i18n/facts";

const txt = liveText(homeWorkspacesText);

export type HomeConversation = ReturnConversation & {
  workspaceId: string;
  revision?: string;
  status?: ConversationStatus;
};

export type ConversationCounts = Pick<
  WorkspaceTurns,
  "yours" | "working" | "background"
>;
const newReply = (c: HomeConversation) =>
  c.status?.newReply ?? c.attention === "new";
const activityOf = (c: HomeConversation) =>
  c.status?.activity ?? agentPresentation(c).activity;
export function cardCounts(
  conversations: HomeConversation[],
): ConversationCounts {
  const counts = { yours: 0, working: 0, background: 0 };
  for (const c of conversations) {
    const activity = activityOf(c);
    if (c.status?.yourTurn ?? (newReply(c) || activity === "waiting"))
      counts.yours++;
    else if (activity === "working") counts.working++;
    else if (activity === "waiting_background") counts.background++;
  }
  return counts;
}
export type HomeSection = {
  workspace: Workspace;
  open: HomeConversation[];
  done: number;
};
export function homeSections(
  workspaces: Workspace[],
  conversations: HomeConversation[],
): HomeSection[] {
  return workspaces
    .map((workspace) => {
      const all = conversations.filter(
        (c) => c.workspaceId === workspace.workspace_id,
      );
      const open = all.filter(
        (c) =>
          c.process !== "confirmed_exited" ||
          (c.status?.yourTurn ?? newReply(c)),
      );
      open.sort((a, b) => rank(a) - rank(b));
      return { workspace, open, done: all.length - open.length };
    })
    .sort((a, b) => score(b.open) - score(a.open));
}
function rank(c: HomeConversation): number {
  if (newReply(c)) return 0;
  const activity = activityOf(c);
  return activity === "working"
    ? 1
    : activity === "waiting_background"
      ? 2
      : activity === "waiting"
        ? 3
        : 4;
}
function score(items: HomeConversation[]) {
  return items.reduce((sum, c) => sum + [100, 10, 2, 1, 0][rank(c)], 0);
}

export function HomeCard({
  conversation,
  onArchive,
  archiveReason,
  archiveError,
}: {
  conversation: HomeConversation;
  onArchive?: () => void;
  archiveReason?: string;
  archiveError: boolean;
}) {
  const [state, setState] = useState<RecapRead>();
  const now = useMinuteNow();
  const [error, setError] = useState(false);
  const archiveReasonId = useId();
  // Pi has written nothing yet: there is no recap to read and no state to
  // guess, only an empty conversation.
  const unwritten = conversation.history === "missing";
  useEffect(() => {
    let active = true;
    // A native JSONL append changes the revision even when the ID is stable.
    void conversation.revision;
    setError(false);
    if (unwritten) return;
    void readRecap(conversation.id)
      .then((value) => {
        if (active) setState(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [conversation.id, conversation.revision, unwritten]);
  const activity = activityOf(conversation);
  const unread = newReply(conversation);
  // An outdated recap is not shown as the current situation; the daemon
  // writes a new one once the conversation has been idle.
  const recap = state
    ? currentRecap(state.recap, state.latest_message, activity === "working")
    : null;
  const label = unread
    ? txt.readReply
    : (conversation.status?.yourTurn ?? activity === "waiting")
      ? txt.reply
      : txt.open;
  return (
    <Surface
      as="article"
      state={unread ? "attention" : undefined}
      data-testid={`conversation-card-${conversation.id}`}
      data-agent-id={conversation.id}
      className={`ah-home-card ah-home-card-${activity}${unread ? " ah-home-card-new" : ""}${conversation.pendingLabel ? " ah-pending-item" : ""}`}
      aria-busy={conversation.pendingLabel ? true : undefined}
    >
      <div className="ah-home-card-head">
        <LinkRow
          data-agent-id={conversation.id}
          data-testid={`home-conversation-${conversation.id}`}
          href={conversation.href}
          kind="inline"
        >
          <HabitatMark
            className="ah-home-dot"
            state={
              unread
                ? "waiting"
                : agentMark({
                    activity,
                    waitTarget: waitTargetOf({
                      waitingOn: conversation.waitingOn,
                      spinoffWorking: conversation.spinoffsWorking,
                      wakeAt: conversation.wakeAt,
                    }),
                  })
            }
            size={16}
          />
          <span className="ah-home-card-title">{conversation.title}</span>
        </LinkRow>
        <div className="ah-home-card-meta">
          <span>
            {conversation.pendingLabel ??
              conversation.status?.label ??
              (unread
                ? txt.newReply
                : unwritten && activity === "unknown"
                  ? txt.noMessages
                  : agentPresentation(conversation).activityLabel)}
          </span>
          {!conversation.browserSession && (
            <StatusMark
              data-testid="card-read-only"
              label={txt.readOnly}
              kind="read-only"
            />
          )}
          {recap && (
            <LatestMessageAge at={state?.latest_message_at} now={now} />
          )}
        </div>
        <span className="ah-home-archive-slot">
          <ControlButton
            title={archiveReason || txt.archive}
            data-testid="archive-conversation"
            className="ah-home-archive"
            variant="quiet"
            size="inline"
            aria-label={txt.archive}
            aria-describedby={archiveReason ? archiveReasonId : undefined}
            isDisabled={!onArchive || !!archiveReason}
            onPress={onArchive}
          >
            <Icon name="archive" />
          </ControlButton>
          {archiveReason ? (
            <span id={archiveReasonId} className="ah-visually-hidden">
              {archiveReason}
            </span>
          ) : null}
        </span>
      </div>
      {conversation.worktree ? (
        <WorktreeCardLine worktree={conversation.worktree} />
      ) : null}
      {activity === "waiting_background" ? (
        <p className="ah-home-live">
          {txt.waitingBackground}
          {conversation.waitingOn?.some(waitedFor)
            ? txt.waitingOn(
                conversation.waitingOn
                  .filter(waitedFor)
                  .map(waitingName)
                  .join(listComma()),
              )
            : ""}
        </p>
      ) : null}
      {activity === "working" && (
        <p className="ah-home-live">
          {txt.working}
          {conversation.liveActivity === "tool.started"
            ? txt.usingTool
            : conversation.liveActivity === "assistant.delta"
              ? txt.writing
              : ""}
        </p>
      )}
      {recap ? (
        <>
          <p className="ah-home-recap">{recap.recap}</p>
          <p className="ah-home-next">
            <strong>{txt.next}</strong>
            <span>{recap.next}</span>
          </p>
        </>
      ) : error ? (
        <p>{txt.recapUnreadable}</p>
      ) : state && conversation.attention === "new" ? (
        <p className="ah-home-pending">{txt.recapSoon}</p>
      ) : null}
      {archiveError && (
        <p className="ah-inline-error" role="alert">
          {txt.archiveFailed}
        </p>
      )}
      {(recap || !state || error || conversation.attention !== "new") && (
        <LinkRow
          data-testid="open-conversation"
          className="ah-home-open"
          href={conversation.href}
        >
          {label} →
        </LinkRow>
      )}
    </Surface>
  );
}
function GitLine({ workspace }: { workspace: Workspace }) {
  return (
    <span className="ah-home-git">
      {workspace.git_summary ? (
        <>
          ⑂ {workspace.git_summary.branch}
          {workspace.git_summary.dirty_count > 0 &&
            ` +${workspace.git_summary.dirty_count}`}
        </>
      ) : (
        txt.gitUnknown
      )}
    </span>
  );
}
/** Keep feedback in the owning page even while optimistic archive hides its last card. */
export function useCardArchiveAction(
  onArchive?: (id: string) => Promise<boolean>,
) {
  const [errorId, setErrorId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const archive = useRef(onArchive);
  archive.current = onArchive;
  return {
    errorId,
    pendingId,
    run: onArchive
      ? (id: string) => {
          setErrorId(null);
          setPendingId(id);
          const action = archive.current;
          if (!action) {
            setPendingId(null);
            return;
          }
          void action(id).then((ok) => {
            setPendingId(null);
            if (!ok) setErrorId(id);
          });
        }
      : undefined,
  };
}
/** The worktree agent's branch against its base, as Git says it now. */
function WorktreeCardLine({
  worktree,
}: {
  worktree: NonNullable<HomeConversation["worktree"]>;
}) {
  const facts = [
    worktree.merged && worktree.base ? txt.merged(worktree.base) : "",
    !worktree.merged && worktree.ahead !== undefined
      ? txt.ahead(worktree.ahead)
      : "",
    !worktree.merged && worktree.behind ? txt.behind(worktree.behind) : "",
    worktree.dirty ? txt.changes(worktree.dirty) : "",
  ].filter(Boolean);
  return (
    <p className={`ah-home-card-worktree${worktree.merged ? " merged" : ""}`}>
      <span className="ah-visually-hidden">{txt.worktreeBranch}</span>
      <Icon name={worktree.merged ? "merge" : "worktree"} aria-hidden="true" />
      <code>{worktree.branch ?? "worktree"}</code>
      {worktree.base ? (
        <>
          <span aria-hidden="true">→</span>
          <code>{worktree.base}</code>
        </>
      ) : null}
      {facts.length ? <span>{facts.join(factSeparator())}</span> : null}
    </p>
  );
}

export function HomeConversationGrid({
  conversations,
  archiveAction,
  archiveReason,
}: {
  conversations: HomeConversation[];
  archiveAction: ReturnType<typeof useCardArchiveAction>;
  archiveReason?: (conversation: HomeConversation) => string;
}) {
  return (
    <div className="ah-home-grid">
      {conversations.map((c) => (
        <HomeCard
          key={c.id}
          conversation={c}
          archiveError={archiveAction.errorId === c.id}
          archiveReason={
            archiveAction.pendingId === c.id
              ? txt.archiving
              : (archiveReason?.(c) ??
                (archiveAction.run ? "" : txt.archiveUnavailable))
          }
          onArchive={
            archiveAction.run ? () => archiveAction.run?.(c.id) : undefined
          }
        />
      ))}
    </div>
  );
}

export function HomeWorkspaces({
  workspaces,
  conversations,
  turns,
  onNew,
  newReason,
  onCreate,
  onArchive,
  archiveReason,
}: {
  workspaces: Workspace[];
  conversations: HomeConversation[];
  turns?: ConversationCounts;
  onNew?: (id: string) => void;
  newReason?: (id: string) => string;
  onCreate?: () => void;
  onArchive?: (id: string) => Promise<boolean>;
  archiveReason?: (conversation: HomeConversation) => string;
}) {
  const archiveAction = useCardArchiveAction(onArchive);
  const sections = homeSections(workspaces, conversations);
  const {
    yours: waiting,
    working,
    background,
  } = turns ?? cardCounts(conversations);
  return (
    <div className="ah-home">
      <header className="ah-home-head">
        <div>
          <h1 data-testid="workspaces-title">{txt.title}</h1>
          <p>
            {txt.summary(workspaces.length, waiting, working)}
            {background ? txt.summaryBackground(background) : ""}
          </p>
        </div>
        <ControlButton
          data-testid="workspace-create"
          size="row"
          type="button"
          variant="primary"
          className="ah-home-primary"
          onClick={onCreate}
          isDisabled={!onCreate}
        >
          {txt.newWorkspace}
        </ControlButton>
      </header>
      {sections
        .filter((s) => s.open.length)
        .map(({ workspace, open, done }) => (
          <section
            className="ah-home-section"
            key={workspace.workspace_id}
            aria-label={workspace.display_name ?? workspace.name}
          >
            <header className="ah-home-workspace-head">
              <LinkRow
                data-testid={`workspace-${workspace.display_name ?? workspace.name}`}
                href={`/workspaces/${workspace.workspace_id}`}
                className="ah-home-name"
              >
                {workspace.display_name ?? workspace.name}
              </LinkRow>
              <GitLine workspace={workspace} />
              <span className="ah-home-grow" />
              {done > 0 && <span>{txt.done(done)}</span>}
              <WorkspaceActions
                workspace={workspace}
                newReason={newReason?.(workspace.workspace_id)}
                onNew={onNew}
              />
            </header>
            <HomeConversationGrid
              conversations={open}
              archiveAction={archiveAction}
              archiveReason={archiveReason}
            />
          </section>
        ))}
      {sections.some((s) => !s.open.length) && (
        <section data-testid="empty-workspaces" aria-label={txt.noOpenWork}>
          <h2>{txt.noOpenWork}</h2>
          <div className="ah-home-quiet">
            {sections
              .filter((s) => !s.open.length)
              .map(({ workspace, done }) => (
                <div className="ah-home-row" key={workspace.workspace_id}>
                  <LinkRow
                    data-testid={`workspace-${workspace.display_name ?? workspace.name}`}
                    className="ah-home-name"
                    href={`/workspaces/${workspace.workspace_id}`}
                  >
                    {workspace.display_name ?? workspace.name}
                  </LinkRow>
                  <GitLine workspace={workspace} />
                  <span className="ah-home-grow" />
                  {done ? txt.done(done) : txt.noConversations}
                  <WorkspaceActions
                    workspace={workspace}
                    newReason={newReason?.(workspace.workspace_id)}
                    onNew={onNew}
                  />
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
