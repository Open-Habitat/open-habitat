# app/WorkspacesArchive.tsx

Generated from web/src/app/WorkspacesArchive.tsx; do not edit.

```tsx
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { HabitatMark } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import { activityMark } from "../components/markState";
import { relativeRecapAge, useMinuteNow } from "../components/RecapCard";
import { markedParts } from "../components/Switcher";
import {
  formatDate,
  formatNumber,
  localeOf,
  useLanguage,
  useText,
} from "../i18n";
import { newShellText } from "../text/newShell";
import { agentTitle } from "./agentTitle";
import { currentRecap, type RecapRead, readRecap } from "./conversations";
import type { RailProjection } from "./railNow";
import {
  type Agent,
  browserOwned,
  type Snapshot,
  type Workspace,
} from "./snapshot";
import type { SwitcherGroup } from "./switcherModel";
import { useWorkspaceSearch } from "./workspaceSearch";
import {
  type ArchiveGroup,
  byArchivedTime,
  daysBack,
  groupArchive,
  initialWorkspacesView,
  PAGE_STEP,
  readWorkspacesView,
  type SavedArchiveRow,
  stretchOf,
  type WorkspacesView,
  writeWorkspacesView,
} from "./workspacesPageState";
import "./WorkspacesArchive.css";

type PageText = (typeof newShellText)["fi"]["page"];

/* ---------- Recaps: one read per conversation, kept for this visit ---------- */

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
  const entry = recapCache.get(key);
  const cached = entry?.revision === revision ? entry.value : undefined;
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
  return state ?? cached;
}

function useSeen<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!active || seen) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [active, seen]);
  return [ref, seen] as const;
}

function firstSentence(text: string): string {
  return text.split(/\n|(?<=[.!?])\s+/)[0]?.trim() ?? "";
}

function openQuestion(agent: Agent | undefined): string | undefined {
  const q = (agent?.open_questions ?? []).find((item) => !item.withdrawn);
  return q?.text?.trim() || undefined;
}

/* ---------- Rows ---------- */

function MarkedText({
  text,
  terms,
}: {
  text: string;
  terms: readonly string[];
}) {
  return (
    <>
      {markedParts(text, terms).map((part, index) =>
        part.mark ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
          <mark key={index}>{part.text}</mark>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

type LineProps = {
  id: string;
  testid: string;
  state: "yours" | "running" | "quiet" | "old";
  mark?: ReactNode;
  title: string;
  said: string;
  gist?: ReactNode;
  ws?: ReactNode;
  when?: string;
  off?: boolean;
  fresh?: boolean;
  href: string;
  onOpen: (id: string, href: string) => void;
  hit?: { terms: readonly string[]; title?: string; text?: string };
  lineRef?: React.Ref<HTMLLIElement>;
};

function Line({
  id,
  testid,
  state,
  mark,
  title,
  said,
  gist,
  ws,
  when,
  off,
  fresh,
  href,
  onOpen,
  hit,
  lineRef,
}: LineProps) {
  return (
    <li
      ref={lineRef}
      className="ws-line"
      data-matter={id}
      data-state={state}
      data-off={off ? "" : undefined}
      data-fresh={fresh ? "" : undefined}
    >
      <LinkRow
        href={href}
        kind="inline"
        className="ws-line-open"
        data-testid={testid}
        onNavigate={() => onOpen(id, href)}
      >
        <span className="ws-line-mark">{mark}</span>
        <span className="ws-line-title">
          {hit?.title ? (
            <MarkedText text={hit.title} terms={hit.terms} />
          ) : (
            title
          )}
          <span className="ah-visually-hidden">, {said}</span>
        </span>
        <span className="ws-line-gist">
          {hit?.text ? <MarkedText text={hit.text} terms={hit.terms} /> : gist}
        </span>
        {ws ? <span className="ws-line-ws">{ws}</span> : null}
        {when !== undefined ? <small>{when}</small> : null}
      </LinkRow>
    </li>
  );
}

function ArchiveLine({
  row,
  view,
  binding,
  onOpen,
  hit,
  when,
  noWs,
  mark,
}: {
  row: SavedArchiveRow & { revision: string; restored?: boolean };
  view: PageText;
  binding: string;
  onOpen: (id: string, href: string, row?: SavedArchiveRow) => void;
  hit?: { terms: readonly string[]; text?: string; title?: string };
  when?: string;
  noWs?: boolean;
  mark?: boolean;
}) {
  const [ref, seen] = useSeen<HTMLLIElement>(!row.restored);
  const recap = useRecap(row.id, row.revision, seen && !row.restored, binding);
  const current = recap
    ? currentRecap(recap.recap, recap.latest_message)
    : null;
  const gist = row.restored ? (
    <strong>{view.restored}</strong>
  ) : current?.recap ? (
    firstSentence(current.recap)
  ) : undefined;
  const ws = noWs ? undefined : (
    <>
      {row.wsName}
      {row.wsHidden ? <i> {view.hiddenNote}</i> : null}
    </>
  );
  return (
    <Line
      lineRef={ref}
      id={row.id}
      testid={`workspace-archive-${row.id}`}
      state="old"
      mark={
        row.restored ? (
          <HabitatMark state="done" size={16} />
        ) : mark ? (
          <Icon name="archive" />
        ) : undefined
      }
      title={row.title}
      said={row.restored ? view.restoredSaid : view.archivedSaid}
      gist={gist}
      ws={ws}
      when={when}
      off={row.restored}
      href={row.href}
      onOpen={(id, href) => onOpen(id, href, row)}
      hit={hit}
    />
  );
}

/* ---------- Dates ---------- */

function dayLabel(time: number, now: number, t: PageText) {
  const n = daysBack(time, now);
  if (n <= 0) return t.today;
  if (n === 1) return t.yesterday;
  return formatDate(time, {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });
}

function stretchLabel(
  stretch: ArchiveGroup<unknown>["stretch"],
  now: number,
  t: PageText,
  language: ReturnType<typeof useLanguage>,
) {
  if (stretch.kind === "thisWeek") return t.thisWeek;
  if (stretch.kind === "lastWeek") return t.lastWeek;
  const date = new Date(stretch.year, stretch.month, 15);
  const month = formatDate(date, { month: "long" }, language);
  if (stretch.year === new Date(now).getFullYear())
    return t.earlierInMonth(month);
  return t.monthYear(month, String(stretch.year));
}

export function WorkspacesArchive({
  binding,
  scope = "",
  snapshot,
  now,
  daemonSessions,
  onLogin,
  onRefresh,
  fixedWorkspaceId,
  onOpen,
}: {
  binding: string;
  /** The archive's own return memory, separate for a workspace's page. */
  scope?: string;
  snapshot: Snapshot;
  now: RailProjection;
  daemonSessions: { agent_id: string; workspace_id: string }[];
  onLogin?: () => void;
  onRefresh: () => void;
  fixedWorkspaceId?: string;
  /** Saves the page's place and opens the row; without it the page is left
   * through the ordinary router. */
  onOpen?: (
    id: string,
    href: string,
    row?: SavedArchiveRow,
    archive?: boolean,
  ) => void;
}) {
  const t = useText(newShellText);
  const language = useLanguage();
  const locale = localeOf(language);
  const location = useLocation();
  const navigate = useNavigate();
  const nowMs = useMinuteNow();
  const archiveParam =
    fixedWorkspaceId ?? new URLSearchParams(location.search).get("archive");

  const initial = useRef<WorkspacesView | undefined>(undefined);
  if (!initial.current)
    initial.current =
      readWorkspacesView(binding, scope) ??
      (archiveParam
        ? { ...initialWorkspacesView(), ws: archiveParam }
        : initialWorkspacesView());
  const [view, setView] = useState<WorkspacesView>(initial.current);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    writeWorkspacesView(binding, view, scope);
  }, [binding, scope, view]);

  const workspacesById = useMemo(() => {
    const map = new Map<string, Workspace>();
    for (const w of snapshot.workspaces)
      if (w.presence === "present") map.set(w.workspace_id, w);
    return map;
  }, [snapshot.workspaces]);
  const agentsById = useMemo(
    () => new Map(snapshot.agents.map((a) => [a.agent_id, a])),
    [snapshot.agents],
  );

  useEffect(() => {
    const row = view.lastRow;
    if (!row || view.restored.some((r) => r.id === row.id)) return;
    const agent = agentsById.get(row.id);
    if (agent && agent.archive === "active" && workspacesById.has(row.wsId)) {
      setView((old) => ({ ...old, restored: [...old.restored, row] }));
    }
  }, [agentsById, view.lastRow, view.restored, workspacesById]);

  const archivedRows = useMemo(() => {
    const list: (SavedArchiveRow & { revision: string })[] = [];
    for (const a of snapshot.agents) {
      if (a.archive !== "archived") continue;
      const w = workspacesById.get(a.workspace_id);
      if (!w) continue;
      const time =
        Date.parse(a.archived_at ?? a.changed_at ?? "") ||
        (a.changed_at ? Date.parse(a.changed_at) : 0);
      const name = w.display_name ?? w.name;
      list.push({
        id: a.agent_id,
        title: agentTitle(a.title),
        wsId: w.workspace_id,
        wsName: name,
        wsHidden: w.visibility === "hidden",
        archivedAt: a.archived_at,
        time: Number.isFinite(time) ? time : 0,
        href: browserOwned(a, daemonSessions)
          ? `/workspaces/${w.workspace_id}?conversation=${a.agent_id}`
          : `/agents/${a.agent_id}`,
        revision: revisionOf(a),
      });
    }
    return list.sort(byArchivedTime);
  }, [snapshot.agents, workspacesById, daemonSessions]);

  const restoredRows = useMemo(() => {
    const out: (SavedArchiveRow & { revision: string; restored: true })[] = [];
    for (const row of view.restored) {
      if (archivedRows.some((a) => a.id === row.id)) continue;
      const w = workspacesById.get(row.wsId);
      if (!w) continue;
      out.push({
        ...row,
        wsHidden: w.visibility === "hidden",
        revision: row.archivedAt ?? "",
        restored: true,
      });
    }
    return out;
  }, [archivedRows, view.restored, workspacesById]);

  const allArchived = useMemo(
    () =>
      [...archivedRows, ...restoredRows].sort(
        byArchivedTime,
      ) as (SavedArchiveRow & { revision: string; restored?: boolean })[],
    [archivedRows, restoredRows],
  );

  const archiveIncomplete =
    snapshot.sources.find((f) => f.source === "annotation")?.state !==
      "confirmed" ||
    snapshot.sources.find((f) => f.source === "pi_history")?.state !==
      "confirmed";

  const search = useWorkspaceSearch({
    q: view.q,
    snapshot,
    workspaces: workspacesById,
    daemonSessions,
    onLogin,
  });

  const rawOfGroup = (g: SwitcherGroup) =>
    agentsById.get(g.conversation.agentId);
  const inWorkspaceFilter = (g: SwitcherGroup) => {
    if (!view.ws) return true;
    return rawOfGroup(g)?.workspace_id === view.ws;
  };
  const openFound = search.groups.filter(
    (g) => !g.conversation.archived && inWorkspaceFilter(g),
  );
  const archiveFound = search.groups.filter(
    (g) => g.conversation.archived && inWorkspaceFilter(g),
  );
  const foundActive = search.active;

  const filterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of allArchived)
      counts.set(row.wsId, (counts.get(row.wsId) ?? 0) + 1);
    const list = [...counts.keys()]
      .map((id) => {
        const w = workspacesById.get(id);
        if (!w) return undefined;
        return {
          id,
          name: w.display_name ?? w.name,
          hidden: w.visibility === "hidden",
          count: counts.get(id) ?? 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => a.name.localeCompare(b.name, locale));
    if (
      view.ws &&
      !list.some((x) => x.id === view.ws) &&
      workspacesById.has(view.ws)
    ) {
      const w = workspacesById.get(view.ws);
      if (w)
        list.push({
          id: view.ws,
          name: w.display_name ?? w.name,
          hidden: w.visibility === "hidden",
          count: 0,
        });
    }
    return list;
  }, [allArchived, workspacesById, view.ws, locale]);

  const openRow = (id: string, href: string, row?: SavedArchiveRow) => {
    const main = document.getElementById("main");
    const next: WorkspacesView = {
      ...viewRef.current,
      last: id,
      top: main?.scrollTop ?? 0,
      lastRow: row ? { ...row } : undefined,
    };
    setView(next);
    writeWorkspacesView(binding, next, scope);
    if (onOpen) onOpen(id, href, row, true);
    else navigate(href);
  };

  const lineKeys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented) return;
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[
      event.key
    ];
    if (!step) return;
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select")) return;
    const all = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        ".ws-line > .ws-line-open",
      ),
    ];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const next = all[at + step];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  const updateView = (partial: Partial<WorkspacesView>) =>
    setView((old) => ({ ...old, ...partial }));
  const setQuery = (q: string) =>
    updateView({ q, more: PAGE_STEP, last: null, top: 0 });
  const chooseWorkspace = (ws: string | null) =>
    updateView({ ws, more: PAGE_STEP, last: null, top: 0 });

  const shownArchive = useMemo(
    () =>
      view.ws ? allArchived.filter((row) => row.wsId === view.ws) : allArchived,
    [allArchived, view.ws],
  );
  const totalByStretch = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of shownArchive) {
      const key = stretchOf(row.time, nowMs).key;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [shownArchive, nowMs]);
  const visibleArchive = shownArchive.slice(0, view.more);
  const visibleGroups = useMemo(
    () => groupArchive(visibleArchive, nowMs),
    [visibleArchive, nowMs],
  );
  const hasMoreArchive = shownArchive.length > visibleArchive.length;

  const olderRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!hasMoreArchive || !olderRef.current) return;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          setView((old) => ({ ...old, more: old.more + PAGE_STEP }));
      },
      { root: document.getElementById("main"), rootMargin: "400px 0px" },
    );
    observer.observe(olderRef.current);
    return () => observer.disconnect();
  }, [hasMoreArchive]);

  const shownFoundArchive = archiveFound.slice(0, view.more);
  const hasMoreFound = archiveFound.length > shownFoundArchive.length;

  const countText = archiveIncomplete
    ? allArchived.length
      ? t.page.over(Math.max(10, Math.floor(allArchived.length / 10) * 10))
      : undefined
    : formatNumber(allArchived.length);
  const showArchiveEmpty = !archiveIncomplete && !allArchived.length;
  const emptyArchiveMessage = view.ws
    ? t.page.archiveEmptyWorkspace(
        workspacesById.get(view.ws)?.display_name ??
          workspacesById.get(view.ws)?.name ??
          view.ws,
      )
    : t.page.archiveEmpty;

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Arrow keys move between the archive's rows, as on the page.
    <section
      className="ws-archive"
      aria-label={t.page.archiveHeading}
      data-testid="workspaces-archive"
      data-weekly={view.ws ?? ""}
      onKeyDown={lineKeys}
    >
      <div className="ws-archive-head">
        <h2>
          {t.page.archiveHeading}
          {countText ? <span>{countText}</span> : null}
        </h2>
        <div className="ws-find">
          <Icon name="search" />
          <input
            data-testid="workspaces-search"
            type="text"
            autoComplete="off"
            aria-label={t.page.searchLabel}
            placeholder={t.page.searchPlaceholder}
            value={view.q}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && view.q) {
                event.preventDefault();
                setQuery("");
              }
              if (event.key === "Enter") {
                event.preventDefault();
                const first =
                  document.querySelector<HTMLElement>(
                    ".ah-ws-page .ws-found .ws-line > .ws-line-open",
                  ) ??
                  document.querySelector<HTMLElement>(
                    ".ah-ws-page .ws-line > .ws-line-open",
                  );
                first?.click();
              }
              if (event.key === "ArrowDown") {
                event.preventDefault();
                document
                  .querySelector<HTMLElement>(
                    ".ah-ws-page .ws-line > .ws-line-open",
                  )
                  ?.focus();
              }
            }}
          />
          {view.q ? (
            <button
              type="button"
              data-testid="workspaces-search-clear"
              aria-label={t.page.clearSearch}
              onClick={() => setQuery("")}
            >
              <Icon name="cross" />
            </button>
          ) : null}
        </div>
        <span className="ws-pick" data-on={view.ws ? "" : undefined}>
          <select
            data-testid="workspaces-archive-workspace"
            aria-label={t.page.workspaceFilter}
            value={view.ws ?? ""}
            onChange={(event) => chooseWorkspace(event.target.value || null)}
          >
            <option value="">{t.page.allWorkspaceOptions}</option>
            {filterOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {t.page.workspaceOption(
                  option.name,
                  option.count,
                  option.hidden,
                )}
              </option>
            ))}
          </select>
          <Icon name="down" />
        </span>
      </div>

      {archiveIncomplete ? (
        <p
          className="ws-partial"
          role="status"
          data-testid="workspaces-archive-partial"
        >
          <Icon name="warning" />
          <span>{t.page.archivePartial}</span>
          <ControlButton
            size="inline"
            variant="secondary"
            data-testid="workspaces-archive-retry"
            onPress={onRefresh}
          >
            {t.page.readAgain}
          </ControlButton>
        </p>
      ) : null}

      {search.failed ? (
        <p
          className="ws-empty"
          role="status"
          data-testid="workspaces-search-failed"
        >
          {t.page.searchFailed}
        </p>
      ) : null}
      {search.building ? (
        <p
          className="ws-empty"
          role="status"
          data-testid="workspaces-search-building"
        >
          {t.page.searchBuilding}
        </p>
      ) : null}

      {search.active && foundActive ? (
        <div className="ws-found" data-results="">
          {openFound.length ? (
            <section>
              <h3>
                {t.page.foundOpen}
                <span>{formatNumber(openFound.length)}</span>
              </h3>
              <ul className="ws-lines">
                {openFound.map((group) => {
                  const raw = rawOfGroup(group);
                  const hit = group.hits[0];
                  const status = now.statuses.get(group.conversation.agentId);
                  const gist =
                    hit?.snippet || openQuestion(raw) || status?.label || "";
                  const changed = group.conversation.changedAt;
                  return (
                    <Line
                      key={group.conversation.agentId}
                      id={group.conversation.agentId}
                      testid={`workspace-found-open-${group.conversation.agentId}`}
                      state="quiet"
                      mark={
                        <HabitatMark
                          state={
                            status?.newReply || status?.yourTurn
                              ? "waiting"
                              : activityMark(status?.activity)
                          }
                          size={16}
                        />
                      }
                      title={group.conversation.title}
                      said={status?.label ?? ""}
                      hit={{
                        terms: search.terms,
                        title: group.title
                          ? group.conversation.title
                          : undefined,
                        text: hit ? hit.snippet : undefined,
                      }}
                      gist={gist}
                      ws={group.conversation.workspaceName}
                      when={
                        changed ? relativeRecapAge(changed, nowMs) : undefined
                      }
                      href={group.conversation.href}
                      onOpen={(id, href) => openRow(id, href)}
                    />
                  );
                })}
              </ul>
            </section>
          ) : null}
          {archiveFound.length ? (
            <section>
              <h3>
                {t.page.foundArchive}
                <span>{formatNumber(archiveFound.length)}</span>
              </h3>
              <ul className="ws-lines">
                {shownFoundArchive.map((group) => {
                  const raw = rawOfGroup(group);
                  if (!raw) return null;
                  const row = allArchived.find(
                    (x) => x.id === group.conversation.agentId,
                  );
                  if (!row) return null;
                  const hit = group.hits[0];
                  return (
                    <ArchiveLine
                      key={row.id}
                      row={row}
                      view={t.page}
                      binding={binding}
                      noWs={!!view.ws}
                      hit={{
                        terms: search.terms,
                        title: group.title
                          ? group.conversation.title
                          : undefined,
                        text: hit?.snippet,
                      }}
                      when={dayLabel(row.time, nowMs, t.page)}
                      onOpen={openRow}
                    />
                  );
                })}
              </ul>
              {hasMoreFound ? (
                <button
                  type="button"
                  className="ws-more"
                  data-testid="workspaces-show-more"
                  onClick={() => updateView({ more: view.more + PAGE_STEP })}
                >
                  {t.page.showMore}
                </button>
              ) : null}
            </section>
          ) : null}
          {!openFound.length && !archiveFound.length ? (
            <p className="ws-empty" data-testid="workspaces-search-empty">
              {t.page.noResults(
                view.q.trim(),
                view.ws
                  ? (workspacesById.get(view.ws)?.display_name ??
                      workspacesById.get(view.ws)?.name ??
                      view.ws)
                  : undefined,
              )}
            </p>
          ) : null}
        </div>
      ) : search.active && search.failed ? null : search.active &&
        !search.groups.length &&
        !search.building ? (
        <p className="ws-empty" data-testid="workspaces-search-empty">
          {t.page.noResults(
            view.q.trim(),
            view.ws
              ? (workspacesById.get(view.ws)?.display_name ??
                  workspacesById.get(view.ws)?.name ??
                  view.ws)
              : undefined,
          )}
        </p>
      ) : showArchiveEmpty ? (
        <p className="ws-empty" data-testid="workspaces-archive-empty">
          {emptyArchiveMessage}
        </p>
      ) : (
        <>
          {visibleGroups.map((group) => (
            <section key={group.stretch.key} data-stretch={group.stretch.key}>
              <h3>
                {stretchLabel(group.stretch, nowMs, t.page, language)}
                <span>
                  {formatNumber(totalByStretch.get(group.stretch.key) ?? 0)}
                </span>
              </h3>
              {group.days.map((day) => (
                <div className="ws-day" key={day.day}>
                  <h4>{dayLabel(day.day, nowMs, t.page)}</h4>
                  <ul className="ws-lines">
                    {day.items.map((row) => (
                      <ArchiveLine
                        key={row.id}
                        row={row}
                        view={t.page}
                        binding={binding}
                        noWs={!!view.ws}
                        onOpen={openRow}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
          {hasMoreArchive ? (
            <button
              ref={olderRef}
              type="button"
              className="ws-more"
              data-testid="workspaces-show-older"
              onClick={() => updateView({ more: view.more + PAGE_STEP })}
            >
              {t.page.showOlder}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

```
