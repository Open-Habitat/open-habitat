# app/WorkspacesPage.tsx

Generated from web/src/app/WorkspacesPage.tsx; do not edit.

```tsx
import {
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { HabitatMark, type MarkAsk } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import { agentMark } from "../components/markState";
import { QuickTooltip } from "../components/QuickTooltip";
import { markedParts } from "../components/Switcher";
import { WorkspaceIcon } from "../components/WorkspaceIcon";
import { formatNumber, localeOf, useLanguage, useText } from "../i18n";
import { newShellText } from "../text/newShell";
import type { RailProjection } from "./railNow";
import { type Snapshot, sourceState, type Workspace } from "./snapshot";
import { WorkspacesArchive } from "./WorkspacesArchive";
import { pruneWorkspaceFolds, useWorkspaceFolds } from "./workspaceFolds";
import { workspaceIcons } from "./workspaceIcons";
import { useWorkspaceSearch } from "./workspaceSearch";
import {
  readWorkspaceSearch,
  readWorkspaceSearchExpanded,
  readWorkspacesView,
  rememberWorkspacePlace,
  rememberWorkspaceSearch,
  rememberWorkspaceSearchExpanded,
} from "./workspacesPageState";
import { ConversationLine, Fold, useReturnFocus } from "./workspacesParts";
import "./WorkspaceCalm.css";

type AgentRow = RailProjection["yours"][number];

function brackets(text: string, terms: readonly string[]) {
  return markedParts(text, terms).map((part, index) =>
    part.mark ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
      <mark key={index}>{part.text}</mark>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
      <span key={index}>{part.text}</span>
    ),
  );
}

function SearchField({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}) {
  const t = useText(newShellText);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  return (
    <div className="ws-find cw-find">
      <Icon name="search" />
      <input
        ref={field}
        data-testid="find-field"
        aria-label={t.page.findLabel}
        placeholder={t.page.findPlaceholder}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
          if (event.key === "Enter") {
            event.preventDefault();
            document.querySelector<HTMLElement>(".cw-found .cw-open")?.click();
          }
        }}
      />
      <button
        type="button"
        data-testid="find-close"
        aria-label={t.page.findClose}
        onClick={onClose}
      >
        <Icon name="cross" />
      </button>
    </div>
  );
}

function Signs({
  rowList,
  counts,
  broken,
}: {
  rowList: AgentRow[];
  counts?: {
    yours: number;
    working: number;
    background: number;
    waiting: number;
  };
  broken: boolean;
}) {
  const t = useText(newShellText);
  const own = rowList.length;
  const runs = !!counts && counts.working + counts.background > 0;
  return (
    <>
      {broken ? (
        <span className="cw-sign">
          <HabitatMark state="error" size={16} />
          <span className="ah-visually-hidden">{t.page.workspaceBroken}</span>
        </span>
      ) : null}
      {own ? (
        <span className="cw-sign cw-waits">
          <HabitatMark state="waiting" size={16} />
          <b aria-hidden="true">{formatNumber(own)}</b>
          <span className="ah-visually-hidden">
            {t.page.workspaceWaiting(own)}
          </span>
        </span>
      ) : runs ? (
        <span className="cw-sign">
          <HabitatMark state="working" size={16} />
          <span className="ah-visually-hidden">{t.page.workspaceRunning}</span>
        </span>
      ) : null}
    </>
  );
}

function HiddenRows({
  hidden,
  onRestore,
  restoreProblem,
  open,
  toggle,
}: {
  hidden: Workspace[];
  onRestore?: (workspace: Workspace) => void;
  restoreProblem?: (id: string) => string | undefined;
  open: boolean;
  toggle: () => void;
}) {
  const t = useText(newShellText);
  const language = useLanguage();
  const locale = localeOf(language);
  if (!hidden.length) return null;
  const sorted = [...hidden].sort((a, b) =>
    (a.display_name ?? a.name).localeCompare(b.display_name ?? b.name, locale),
  );
  return (
    <Fold
      id="hidden"
      testId="hidden-workspaces-toggle"
      name={t.page.hidden}
      count={formatNumber(sorted.length)}
      kind="small"
      open={open}
      onToggle={toggle}
    >
      {() => (
        <ul className="cw-lines">
          {sorted.map((w) => {
            const name = w.display_name ?? w.name;
            const problem = restoreProblem?.(w.workspace_id);
            return (
              <li
                key={w.workspace_id}
                className="cw-line"
                data-testid={`hidden-workspace-${w.workspace_id}`}
              >
                <div className="cw-row">
                  <span className="cw-open cw-still">
                    <span className="cw-title cw-mono">{name}</span>
                  </span>
                  {onRestore ? (
                    <ControlButton
                      size="inline"
                      variant="secondary"
                      className="cw-button"
                      data-testid={`restore-hidden-workspace-${w.workspace_id}`}
                      aria-label={t.page.restoreWorkspace(name)}
                      onPress={() => onRestore(w)}
                    >
                      {t.page.restore}
                    </ControlButton>
                  ) : null}
                </div>
                {problem ? (
                  <p className="cw-setting-note" role="alert">
                    {problem}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Fold>
  );
}

function SearchResults({
  query,
  snapshot,
  now,
  visible,
  hidden,
  daemonSessions,
  onLogin,
  onOpen,
  all,
  onAllChange,
}: {
  query: string;
  snapshot: Snapshot;
  now: RailProjection;
  visible: readonly Workspace[];
  hidden: readonly Workspace[];
  daemonSessions: { agent_id: string; workspace_id: string }[];
  onLogin?: () => void;
  onOpen: (id: string, href: string) => void;
  all: boolean;
  onAllChange: (all: boolean) => void;
}) {
  const t = useText(newShellText);
  const workspaces = useMemo(() => {
    const map = new Map<string, Workspace>();
    for (const w of snapshot.workspaces)
      if (w.presence === "present") map.set(w.workspace_id, w);
    return map;
  }, [snapshot.workspaces]);
  const icons = useMemo(
    () => workspaceIcons(snapshot.workspaces),
    [snapshot.workspaces],
  );
  const search = useWorkspaceSearch({
    q: query,
    snapshot,
    workspaces,
    daemonSessions,
    onLogin,
  });
  const terms = search.terms;
  const places = [...visible, ...hidden].filter((w) => {
    if (!terms.length) return false;
    const name = (w.display_name ?? w.name).toLocaleLowerCase();
    return terms.every((term) => name.includes(term));
  });
  if (!terms.length) return null;
  const shown = all ? search.groups : search.groups.slice(0, 12);
  return (
    <div className="cw-found" data-testid="workspaces-found">
      {search.failed ? (
        <p
          className="cw-none"
          role="status"
          data-testid="workspaces-search-failed"
        >
          {t.page.searchFailed}
        </p>
      ) : null}
      {search.building ? (
        <p
          className="cw-none"
          role="status"
          data-testid="workspaces-search-building"
        >
          {t.page.searchBuilding}
        </p>
      ) : null}
      <ul className="cw-lines">
        {places.map((w) => {
          const name = w.display_name ?? w.name;
          const icon = icons.get(w.workspace_id);
          return (
            <li key={w.workspace_id} className="cw-line">
              <div className="cw-row">
                <LinkRow
                  href={`/workspaces/${w.workspace_id}`}
                  kind="inline"
                  className="cw-open"
                  data-testid={`find-space-${w.workspace_id}`}
                  onNavigate={() =>
                    onOpen(w.workspace_id, `/workspaces/${w.workspace_id}`)
                  }
                >
                  <span className="cw-mark">
                    {icon ? (
                      <WorkspaceIcon icon={icon} size="s" />
                    ) : (
                      <Icon name="folder" />
                    )}
                  </span>
                  <span className="cw-title cw-mono">
                    {brackets(name, terms)}
                  </span>
                </LinkRow>
              </div>
            </li>
          );
        })}
        {shown.map((group) => {
          const id = group.conversation.agentId;
          const status = now.statuses.get(id);
          const hit = group.hits[0];
          const archived = group.conversation.archived;
          const markState = archived
            ? undefined
            : status?.newReply || status?.yourTurn
              ? "waiting"
              : (status?.activity ?? "unknown");
          return (
            <ConversationLine
              key={id}
              id={id}
              title={group.conversation.title}
              href={group.conversation.href}
              state={archived ? "old" : status?.yourTurn ? "yours" : "quiet"}
              mark={
                archived ? (
                  <Icon name="archive" />
                ) : (
                  <HabitatMark
                    state={
                      markState === "working"
                        ? "working"
                        : markState === "waiting"
                          ? "waiting"
                          : markState === "waiting_background"
                            ? "background"
                            : "idle"
                    }
                    size={16}
                  />
                )
              }
              said={status?.label}
              wsName={group.conversation.workspaceName}
              terms={group.title ? terms : undefined}
              more={group.title ? undefined : hit?.snippet}
              testId={`find-result-${id}`}
              onOpen={onOpen}
            />
          );
        })}
      </ul>
      {!places.length &&
      !search.groups.length &&
      !search.failed &&
      !search.building ? (
        <p
          className="cw-none"
          role="status"
          data-testid="workspaces-search-empty"
        >
          {t.page.noResults(query.trim())}
        </p>
      ) : null}
      {search.groups.length > shown.length ? (
        <button
          type="button"
          className="cw-rest"
          data-testid="find-more"
          onClick={() => onAllChange(true)}
        >
          {t.page.findMore(search.groups.length - shown.length)}
        </button>
      ) : null}
    </div>
  );
}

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
  restoreProblem,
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
  restoreProblem?: (id: string) => string | undefined;
  onRefresh: () => void;
  daemonSessions: { agent_id: string; workspace_id: string }[];
  onLogin?: () => void;
}) {
  const t = useText(newShellText);
  const language = useLanguage();
  const locale = localeOf(language);
  const navigate = useNavigate();
  const folds = useWorkspaceFolds(binding);
  const [find, setFind] = useState<string | null>(
    () => readWorkspaceSearch(binding) ?? null,
  );
  const [all, setAllState] = useState<boolean>(() =>
    readWorkspaceSearchExpanded(binding),
  );
  const setAll = (value: boolean) => {
    setAllState(value);
    rememberWorkspaceSearchExpanded(binding, value);
  };
  useEffect(() => {
    rememberWorkspaceSearch(binding, find ?? "");
    rememberWorkspaceSearchExpanded(binding, all);
  }, [binding, find, all]);
  const findButton = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sourceState(snapshot) !== "confirmed") return;
    pruneWorkspaceFolds(
      binding,
      new Set(snapshot.workspaces.map((w) => w.workspace_id)),
    );
  }, [binding, snapshot]);

  const mainTop = () => document.getElementById("main")?.scrollTop ?? 0;
  const openRow = (
    id: string,
    href: string,
    _row?: unknown,
    archive?: boolean,
  ) => {
    rememberWorkspacePlace(binding, "list", id, mainTop(), !!archive);
    navigate(href);
  };

  useReturnFocus(binding, "list");

  const closeFind = () => {
    setAll(false);
    setFind(null);
    requestAnimationFrame(() =>
      findButton.current?.querySelector("button")?.focus(),
    );
  };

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

  const broken = useMemo(
    () =>
      [...now.yours, ...now.running, ...now.quiet]
        .filter((row) => row.failed)
        .sort(
          (a, b) =>
            Number(!!b.question) - Number(!!a.question) ||
            (b.changedAt ?? 0) - (a.changedAt ?? 0),
        ),
    [now.yours, now.running, now.quiet],
  );
  const waiting = useMemo(
    () =>
      now.yours
        .filter((row) => !row.failed)
        .sort(
          (a, b) =>
            Number(!!b.question) - Number(!!a.question) ||
            (b.changedAt ?? 0) - (a.changedAt ?? 0),
        ),
    [now.yours],
  );
  const presentWorkspaceIds = useMemo(
    () =>
      new Set(
        snapshot.workspaces
          .filter((w) => w.presence === "present")
          .map((w) => w.workspace_id),
      ),
    [snapshot.workspaces],
  );
  const allArchived = useMemo(
    () =>
      snapshot.agents.filter(
        (a) =>
          a.archive === "archived" && presentWorkspaceIds.has(a.workspace_id),
      ),
    [snapshot.agents, presentWorkspaceIds],
  );
  const archiveIncomplete =
    snapshot.sources.find((f) => f.source === "annotation")?.state !==
      "confirmed" ||
    snapshot.sources.find((f) => f.source === "pi_history")?.state !==
      "confirmed";
  const archiveCount = archiveIncomplete
    ? allArchived.length
      ? t.page.over(Math.max(10, Math.floor(allArchived.length / 10) * 10))
      : undefined
    : formatNumber(allArchived.length);
  const savedArchive = readWorkspacesView(binding, "list");
  const showArchive =
    allArchived.length > 0 ||
    archiveIncomplete ||
    !!savedArchive?.lastRow ||
    (savedArchive?.restored.length ?? 0) > 0;

  // A result found in the archive links to the shared archive with its query
  // when opened from the archive fold; the top search opens the row itself.
  const idsByWorkspace = useMemo(() => {
    const map = new Map<string, { rows: AgentRow[]; broken: boolean }>();
    for (const row of [...now.yours, ...now.running, ...now.quiet]) {
      if (!row.workspaceId) continue;
      const entry = map.get(row.workspaceId) ?? { rows: [], broken: false };
      if (row.failed) entry.broken = true;
      if (now.yours.includes(row)) entry.rows.push(row);
      map.set(row.workspaceId, entry);
    }
    return map;
  }, [now.yours, now.running, now.quiet]);

  const keys = (event: KeyboardEvent<HTMLElement>) => {
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[
      event.key
    ];
    if (
      !step ||
      (event.target as HTMLElement).closest(
        "input, textarea, select, [role=menu]",
      )
    )
      return;
    const all = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        ".cw-open, .cw-fold button[aria-expanded], .cw-tile",
      ),
    ];
    const here =
      (document.activeElement as HTMLElement)
        ?.closest<HTMLElement>(".cw-row")
        ?.querySelector<HTMLElement>(".cw-open") ??
      (document.activeElement as HTMLElement);
    const next = all[all.indexOf(here) + step];
    if (all.indexOf(here) < 0 || !next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/noNoninteractiveElementInteractions: Arrow keys move between the page's rows, as in the sidebar.
    <div
      className="ah-ws-page cw"
      data-testid="workspaces-page"
      data-dir="1"
      onKeyDown={keys}
    >
      <header className="cw-head">
        {find === null ? (
          <>
            <h1 data-testid="workspaces-title">{t.page.title}</h1>
            <div ref={findButton}>
              <QuickTooltip label={t.page.findLabel}>
                <ControlButton
                  size="row"
                  variant="quiet"
                  presentation="icon"
                  data-testid="find-open"
                  aria-label={t.page.findLabel}
                  onPress={() => setFind("")}
                >
                  <Icon name="search" />
                </ControlButton>
              </QuickTooltip>
            </div>
            {onCreateWorkspace ? (
              <QuickTooltip label={t.page.addWorkspace}>
                <ControlButton
                  size="row"
                  variant="quiet"
                  presentation="icon"
                  data-testid="workspace-create"
                  aria-label={t.page.addWorkspace}
                  onPress={onCreateWorkspace}
                >
                  <Icon name="folderPlus" />
                </ControlButton>
              </QuickTooltip>
            ) : null}
          </>
        ) : (
          <>
            <h1 className="ah-visually-hidden">{t.page.title}</h1>
            <SearchField
              value={find}
              onChange={(value) => {
                if (!value) setAll(false);
                setFind(value);
              }}
              onClose={closeFind}
            />
          </>
        )}
      </header>
      {find !== null ? (
        <SearchResults
          query={find}
          snapshot={snapshot}
          now={now}
          visible={visible}
          hidden={hidden}
          daemonSessions={daemonSessions}
          onLogin={onLogin}
          onOpen={openRow}
          all={all}
          onAllChange={setAll}
        />
      ) : (
        <div className="cw-parts">
          {broken.length ? (
            <ul className="cw-lines cw-broken" data-testid="workspaces-broken">
              {broken.map((row) => (
                <ConversationLine
                  key={row.agentId}
                  id={row.agentId}
                  title={row.title}
                  href={row.href}
                  state="yours"
                  mark={
                    <HabitatMark
                      state="error"
                      size={16}
                      ask={row.askKind as MarkAsk}
                    />
                  }
                  said={row.activityLabel}
                  wsName={row.workspaceName}
                  bad={row.activityLabel}
                  testId={`workspace-waiting-${row.agentId}`}
                  onOpen={openRow}
                />
              ))}
            </ul>
          ) : null}
          {waiting.length ? (
            <Fold
              id="waits"
              testId="fold-waits"
              name={t.page.waitingSection}
              count={formatNumber(waiting.length)}
              kind="part"
              mark={<HabitatMark state="waiting" size={18} />}
              open={folds.isOpen("waits")}
              onToggle={() => folds.toggle("waits")}
            >
              {() => (
                <ul className="cw-lines" data-testid="workspaces-waiting">
                  {waiting.map((row) => (
                    <ConversationLine
                      key={row.agentId}
                      id={row.agentId}
                      title={row.title}
                      href={row.href}
                      state="yours"
                      mark={
                        <HabitatMark
                          state={agentMark(row)}
                          size={16}
                          ask={row.askKind as MarkAsk}
                        />
                      }
                      said={row.activityLabel || t.page.waitingSection}
                      wsName={row.workspaceName}
                      testId={`workspace-waiting-${row.agentId}`}
                      onOpen={openRow}
                    />
                  ))}
                </ul>
              )}
            </Fold>
          ) : null}
          <Fold
            id="spaces"
            testId="fold-spaces"
            name={t.page.allWorkspaces}
            count={formatNumber(sortedVisible.length)}
            kind="part"
            open={folds.isOpen("spaces")}
            onToggle={() => folds.toggle("spaces")}
          >
            {() =>
              !sortedVisible.length && !sortedHidden.length ? (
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
                  {sortedVisible.length ? (
                    <ul className="cw-names">
                      {sortedVisible.map((w) => {
                        const name = w.display_name ?? w.name;
                        const counts = now.counts.get(w.workspace_id);
                        const entry = idsByWorkspace.get(w.workspace_id);
                        const reason = newReason?.(w.workspace_id);
                        return (
                          <li key={w.workspace_id} data-matter={w.workspace_id}>
                            <LinkRow
                              href={`/workspaces/${w.workspace_id}`}
                              kind="inline"
                              className="cw-open"
                              data-testid={`workspace-row-${w.workspace_id}`}
                              onNavigate={() =>
                                openRow(
                                  w.workspace_id,
                                  `/workspaces/${w.workspace_id}`,
                                )
                              }
                            >
                              <span className="cw-title cw-mono">{name}</span>
                              <Signs
                                rowList={entry?.rows ?? []}
                                counts={counts}
                                broken={!!entry?.broken}
                              />
                            </LinkRow>
                            <button
                              type="button"
                              className="cw-plus"
                              data-testid={`workspace-start-${w.workspace_id}`}
                              aria-label={t.page.startIn(name)}
                              title={reason || t.page.startIn(name)}
                              disabled={!onNewConversation || !!reason}
                              onClick={() =>
                                onNewConversation?.(w.workspace_id)
                              }
                            >
                              <Icon name="plus" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  <HiddenRows
                    hidden={sortedHidden}
                    onRestore={onRestoreWorkspace}
                    restoreProblem={restoreProblem}
                    open={folds.isOpen("hidden")}
                    toggle={() => folds.toggle("hidden")}
                  />
                </>
              )
            }
          </Fold>
          {showArchive ? (
            <Fold
              id="archive"
              testId="fold-archive"
              name={t.page.archive}
              count={archiveCount}
              kind="part"
              note={
                archiveIncomplete ? (
                  <em className="cw-gap">
                    <Icon name="warning" />
                    {t.page.archiveGap}
                  </em>
                ) : null
              }
              open={folds.isOpen("archive")}
              onToggle={() => folds.toggle("archive")}
            >
              {() => (
                <WorkspacesArchive
                  binding={binding}
                  scope="list"
                  snapshot={snapshot}
                  now={now}
                  daemonSessions={daemonSessions}
                  onLogin={onLogin}
                  onRefresh={onRefresh}
                  onOpen={openRow}
                />
              )}
            </Fold>
          ) : null}
        </div>
      )}
    </div>
  );
}

```
