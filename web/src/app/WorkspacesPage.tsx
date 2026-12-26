import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { HabitatMark, type MarkAsk } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import { agentMark } from "../components/markState";
import { relativeRecapAge, useMinuteNow } from "../components/RecapCard";
import { formatNumber, localeOf, useLanguage, useText } from "../i18n";
import { newShellText } from "../text/newShell";
import { currentRecap, type RecapRead, readRecap } from "./conversations";
import type { RailProjection } from "./railNow";
import type { Agent, Snapshot, Workspace } from "./snapshot";
import { workspaceAge } from "./workspacesPageState";
import "./WorkspacesPage.css";

type PageText = (typeof newShellText)["fi"]["page"];
type AgentRow = RailProjection["yours"][number];

const recapCache = new Map<
  string,
  { revision: string; promise: Promise<RecapRead>; value?: RecapRead }
>();

function revisionOf(agent: Pick<Agent, "changed_at" | "native_bytes">) {
  return `${agent.changed_at ?? ""}:${agent.native_bytes ?? ""}`;
}

function useRecap(
  id: string,
  revision: string,
  active: boolean,
  binding: string,
): RecapRead | undefined {
  const [state, setState] = useState<RecapRead>();
  const key = `${binding}:${id}`;
  useEffect(() => {
    if (!active) return;
    let live = true;
    let entry = recapCache.get(key);
    if (!entry || entry.revision !== revision) {
      const promise = readRecap(id)
        .then((value) => {
          if (recapCache.get(key)?.promise === promise)
            recapCache.set(key, { revision, promise, value });
          return value;
        })
        .catch((error) => {
          if (recapCache.get(key)?.promise === promise) recapCache.delete(key);
          throw error;
        });
      promise.catch(() => {});
      entry = { revision, promise };
      recapCache.set(key, entry);
    }
    if (entry.value) {
      setState(entry.value);
      return;
    }
    entry.promise
      .then((value) => {
        if (live) setState(value);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key, id, revision, active]);
  return active ? state : undefined;
}

function openQuestion(agent: Agent | undefined): string | undefined {
  const q = (agent?.open_questions ?? []).find((item) => !item.withdrawn);
  return q?.text?.trim() || undefined;
}

function WaitingLine({
  row,
  agent,
  binding,
  nowMs,
  onOpen,
}: {
  row: AgentRow;
  agent?: Agent;
  binding: string;
  nowMs: number;
  onOpen: (href: string) => void;
}) {
  const t = useText(newShellText);
  const question = openQuestion(agent);
  const recap = useRecap(
    row.agentId,
    agent ? revisionOf(agent) : "",
    !question,
    binding,
  );
  const current = recap
    ? currentRecap(recap.recap, recap.latest_message)
    : null;
  const gist = question ? (
    question
  ) : current?.next ? (
    <>
      <b>{t.page.next}</b> {current.next}
    </>
  ) : undefined;
  return (
    <li className="ws-line" data-matter={row.agentId} data-state="yours">
      <LinkRow
        href={row.href}
        kind="inline"
        className="ws-line-open"
        data-testid={`workspace-waiting-${row.agentId}`}
        onNavigate={onOpen}
      >
        <span className="ws-line-mark">
          <HabitatMark
            state={agentMark(row)}
            size={16}
            ask={row.askKind as MarkAsk}
          />
        </span>
        <span className="ws-line-title">
          {row.title}
          <span className="ah-visually-hidden">
            , {row.activityLabel || t.page.waitingSection}
          </span>
        </span>
        <span className="ws-line-gist">{gist}</span>
        <span className="ws-line-ws">{row.workspaceName}</span>
        {row.changedAt ? (
          <small>{relativeRecapAge(row.changedAt, nowMs)}</small>
        ) : null}
      </LinkRow>
    </li>
  );
}

function HiddenWorkspaces({
  workspaces,
  onRestore,
}: {
  workspaces: readonly Workspace[];
  onRestore?: (workspace: Workspace) => void;
}) {
  const t = useText(newShellText);
  const language = useLanguage();
  const locale = localeOf(language);
  const [open, setOpen] = useState(false);
  if (!workspaces.length) return null;
  const sorted = [...workspaces].sort((a, b) =>
    (a.display_name ?? a.name).localeCompare(b.display_name ?? b.name, locale),
  );
  return (
    <div className="ws-hidden" data-testid="workspaces-hidden">
      <button
        type="button"
        data-testid="hidden-workspaces-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name={open ? "down" : "forward"} />
        {t.page.hidden}
        <span className="ah-rail-count">{formatNumber(sorted.length)}</span>
      </button>
      {open ? (
        <ul>
          {sorted.map((w) => {
            const name = w.display_name ?? w.name;
            return (
              <li
                key={w.workspace_id}
                data-testid={`hidden-workspace-${w.workspace_id}`}
              >
                <span>{name}</span>
                {onRestore ? (
                  <ControlButton
                    size="inline"
                    variant="secondary"
                    data-testid={`restore-hidden-workspace-${w.workspace_id}`}
                    aria-label={t.page.restoreWorkspace(name)}
                    onPress={() => onRestore(w)}
                  >
                    {t.page.restore}
                  </ControlButton>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/** The page of workspaces: what waits for the person and the workspaces. */
export function WorkspacesPage({
  binding,
  snapshot,
  now,
  visible,
  hidden,
  onNewConversation,
  newReason,
  onCreateWorkspace,
  onRestoreWorkspace,
  onRefresh,
  daemonSessions,
  onLogin,
}: {
  binding: string;
  snapshot: Snapshot;
  now: RailProjection;
  visible: readonly Workspace[];
  hidden: readonly Workspace[];
  onNewConversation?: (workspaceId: string) => void;
  newReason?: (workspaceId: string) => string;
  onCreateWorkspace?: () => void;
  onRestoreWorkspace?: (workspace: Workspace) => void;
  onRefresh: () => void;
  daemonSessions: { agent_id: string; workspace_id: string }[];
  onLogin?: () => void;
}) {
  const t = useText(newShellText);
  const navigate = useNavigate();
  const language = useLanguage();
  const locale = localeOf(language);
  const nowMs = useMinuteNow();
  void onRefresh;
  void daemonSessions;
  void onLogin;
  const agentsById = useMemo(
    () => new Map(snapshot.agents.map((a) => [a.agent_id, a])),
    [snapshot.agents],
  );
  const urgent = useMemo(() => {
    const questionOf = (r: AgentRow) =>
      !!openQuestion(agentsById.get(r.agentId)) || !!r.question;
    return [...now.yours].sort(
      (a, b) =>
        Number(questionOf(b)) - Number(questionOf(a)) ||
        (b.changedAt ?? 0) - (a.changedAt ?? 0),
    );
  }, [now.yours, agentsById]);
  const [taken, setTaken] = useState<string[]>(() =>
    urgent.map((r) => r.agentId),
  );
  const byId = new Map(urgent.map((r) => [r.agentId, r]));
  const fresh = urgent.filter((r) => !taken.includes(r.agentId));
  const waiting = taken
    .map((id) => byId.get(id))
    .filter((r): r is AgentRow => !!r);
  const sortedVisible = useMemo(
    () =>
      [...visible].sort((a, b) =>
        (a.display_name ?? a.name).localeCompare(
          b.display_name ?? b.name,
          locale,
        ),
      ),
    [visible, locale],
  );
  const sortedHidden = useMemo(
    () =>
      [...hidden].sort((a, b) =>
        (a.display_name ?? a.name).localeCompare(
          b.display_name ?? b.name,
          locale,
        ),
      ),
    [hidden, locale],
  );
  const noWorkspaces = !sortedVisible.length && !sortedHidden.length;
  const page: PageText = t.page;
  return (
    <div className="ah-ws-page" data-testid="workspaces-page">
      <header className="ah-ws-head">
        <div>
          <h1>{t.page.title}</h1>
          {!noWorkspaces ? (
            <p data-testid="workspaces-summary">
              {t.page.summary(now.yours.length, now.running.length)}
            </p>
          ) : null}
        </div>
        {onCreateWorkspace ? (
          <ControlButton
            size="row"
            variant="secondary"
            data-testid="workspaces-new"
            onPress={onCreateWorkspace}
          >
            <Icon name="folderPlus" />
            {t.page.addWorkspace}
          </ControlButton>
        ) : null}
      </header>
      {noWorkspaces ? (
        <div className="ah-ws-none" data-testid="workspaces-page-empty">
          <b>{t.page.noWorkspaces}</b>
          <p>{t.page.noWorkspacesDetail}</p>
          {onCreateWorkspace ? (
            <ControlButton
              size="row"
              variant="primary"
              data-testid="workspaces-add-first"
              onPress={onCreateWorkspace}
            >
              <Icon name="plus" />
              {t.page.addFirst}
            </ControlButton>
          ) : null}
        </div>
      ) : (
        <>
          <div className="ws-fresh" role="status">
            {fresh.length ? (
              <button
                type="button"
                data-testid="workspaces-show-fresh"
                onClick={() =>
                  setTaken((old) => [
                    ...new Set([...fresh.map((r) => r.agentId), ...old]),
                  ])
                }
              >
                <Icon name="up" />
                {t.page.newWaiting(fresh.length)}
                <b>{t.page.showNew}</b>
              </button>
            ) : null}
          </div>
          {waiting.length ? (
            <section
              className="ws-waits"
              aria-label={t.page.waitingSection}
              data-testid="workspaces-waiting"
            >
              <ul className="ws-lines">
                {waiting.map((row) => (
                  <WaitingLine
                    key={row.agentId}
                    row={row}
                    agent={agentsById.get(row.agentId)}
                    binding={binding}
                    nowMs={nowMs}
                    onOpen={(href) => void navigate(href)}
                  />
                ))}
              </ul>
            </section>
          ) : null}
          <section className="ws-spaces" aria-label={page.allWorkspaces}>
            <h2>{t.page.allWorkspaces}</h2>
            <ul className="ws-space-list">
              {sortedVisible.map((w) => {
                const name = w.display_name ?? w.name;
                const counts = now.counts.get(w.workspace_id);
                const last = snapshot.agents
                  .filter((a) => a.workspace_id === w.workspace_id)
                  .map((a) => (a.changed_at ? Date.parse(a.changed_at) : 0))
                  .reduce((max, time) => Math.max(max, time), 0);
                const age = workspaceAge(last || undefined, nowMs);
                const reason = newReason?.(w.workspace_id);
                return (
                  <li key={w.workspace_id}>
                    <LinkRow
                      href={`/workspaces/${w.workspace_id}`}
                      kind="workspace"
                      className="ws-space-open"
                      data-testid={`workspace-row-${w.workspace_id}`}
                    >
                      <Icon name="folder" className="ws-folder" />
                      <span>{name}</span>
                      <small>
                        {counts?.yours ? (
                          <b>{t.page.workspaceWaiting(counts.yours)}</b>
                        ) : counts && counts.working + counts.background > 0 ? (
                          <span className="ws-run">
                            <HabitatMark state="working" size={13} />
                            {t.page.workspaceRunning}
                          </span>
                        ) : age.unit === "new" ? (
                          t.page.workspaceNew
                        ) : age.unit === "minutes" ? (
                          t.page.usedMinutes(age.n)
                        ) : age.unit === "hours" ? (
                          t.page.usedHours(age.n)
                        ) : age.unit === "days" ? (
                          t.page.usedDays(age.n)
                        ) : age.unit === "weeks" ? (
                          t.page.usedWeeks(age.n)
                        ) : (
                          t.page.usedMonths(age.n)
                        )}
                      </small>
                    </LinkRow>
                    <ControlButton
                      size="row"
                      variant="quiet"
                      className="ws-space-start"
                      data-testid={`workspace-start-${w.workspace_id}`}
                      aria-label={t.page.startIn(name)}
                      title={reason || t.page.startIn(name)}
                      isDisabled={!onNewConversation || !!reason}
                      onPress={() => onNewConversation?.(w.workspace_id)}
                    >
                      <Icon name="plus" />
                    </ControlButton>
                  </li>
                );
              })}
            </ul>
            <HiddenWorkspaces
              workspaces={sortedHidden}
              onRestore={onRestoreWorkspace}
            />
          </section>
        </>
      )}
    </div>
  );
}
