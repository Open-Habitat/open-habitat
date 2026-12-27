# app/WorkspacesPage.tsx

Generated from web/src/app/WorkspacesPage.tsx; do not edit.

```tsx
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { HabitatMark, type MarkAsk } from "../components/HabitatMark";
import { Icon } from "../components/Icon";
import { activityMark, agentMark } from "../components/markState";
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
import { type SearchReply, searchConversations } from "./search";
import {
  type Agent,
  browserOwned,
  type Snapshot,
  type Workspace,
} from "./snapshot";
import {
  rankGroups,
  type SwitcherConversation,
  type SwitcherGroup,
  stemsOf,
} from "./switcherModel";
import {
  type ArchiveGroup,
  byArchivedTime,
  daysBack,
  groupArchive,
  initialWorkspacesView,
  PAGE_STEP,
  readWorkspacesView,
  resetWorkspacesView,
  type SavedArchiveRow,
  stretchOf,
  type WorkspacesView,
  workspaceAge,
  writeWorkspacesView,
} from "./workspacesPageState";
import "./WorkspacesPage.css";

type Text = (typeof newShellText)["fi"];
type PageText = Text["page"];
type AgentRow = RailProjection["yours"][number];

/* ---------- Recaps: one read per conversation, kept for this visit ---------- */

const recapCache = new Map<
  string,
  {
    revision: string;
    promise: Promise<RecapRead>;
    value?: RecapRead;
  }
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
  // A visit's cached recap is layout, not a new read: show it before the row
  // is seen again so returning to the archive restores the same heights and
  // scroll position.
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
      // Avoid an unhandled rejection for rows that leave before the read ends.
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

/* ---------- Search: the product's own rule, the same as Ctrl+K ---------- */

const SEARCH_DEBOUNCE = 220;
const SEARCH_POLL = 900;

function useArchiveSearch({
  q,
  snapshot,
  workspaces,
  daemonSessions,
  onLogin,
}: {
  q: string;
  snapshot: Snapshot;
  workspaces: ReadonlyMap<string, Workspace>;
  daemonSessions: { agent_id: string; workspace_id: string }[];
  onLogin?: () => void;
}) {
  const [reply, setReply] = useState<{ q: string; value: SearchReply }>();
  const [failed, setFailed] = useState(false);
  const [poll, setPoll] = useState(0);
  const terms = stemsOf(q);
  const active = terms.length > 0;
  const conversations = useMemo<SwitcherConversation[]>(() => {
    return snapshot.agents.flatMap((a) => {
      const w = workspaces.get(a.workspace_id);
      if (!w) return [];
      const changed = a.changed_at ? Date.parse(a.changed_at) : Number.NaN;
      return [
        {
          agentId: a.agent_id,
          href: browserOwned(a, daemonSessions)
            ? `/workspaces/${w.workspace_id}?conversation=${a.agent_id}`
            : `/agents/${a.agent_id}`,
          title: agentTitle(a.title),
          workspaceName: w.display_name ?? w.name,
          archived: a.archive === "archived",
          changedAt: Number.isFinite(changed) ? changed : undefined,
        },
      ];
    });
  }, [snapshot, workspaces, daemonSessions]);
  useEffect(() => {
    void poll;
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchConversations(q, controller.signal)
        .then((value) => {
          if (controller.signal.aborted) return;
          setReply({ q, value });
          setFailed(false);
        })
        .catch((error: Error) => {
          if (controller.signal.aborted) return;
          if (error.message === "identity_lost") onLogin?.();
          else setFailed(true);
        });
    }, SEARCH_DEBOUNCE);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [active, q, poll, onLogin]);
  const building =
    reply?.q === q && reply.value.index.state === "building" && active;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each reply while building schedules the next ask.
  useEffect(() => {
    if (!building) return;
    const timer = setTimeout(() => setPoll((n) => n + 1), SEARCH_POLL);
    return () => clearTimeout(timer);
  }, [building, reply]);
  const currentReply = reply?.q === q ? reply.value : undefined;
  const groups = useMemo(
    () => (active ? rankGroups(conversations, q, currentReply) : []),
    [active, conversations, q, currentReply],
  );
  return {
    active,
    terms: currentReply?.terms ?? terms,
    groups,
    building,
    failed,
    currentReply,
  };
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
  onOpen: (href: string) => void;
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
        onNavigate={onOpen}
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
  onOpen: (id: string, href: string) => void;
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
  const firstLine = agent?.last_reply?.first_line;
  const gist = question ? (
    question
  ) : current?.next ? (
    <>
      <b>{t.page.next}</b> {current.next}
    </>
  ) : firstLine ? (
    firstLine
  ) : undefined;
  const mark = agentMark(row);
  return (
    <Line
      id={row.agentId}
      testid={`workspace-waiting-${row.agentId}`}
      state="yours"
      mark={<HabitatMark state={mark} size={16} ask={row.askKind as MarkAsk} />}
      title={row.title}
      said={row.activityLabel || t.page.waitingSection}
      gist={gist}
      ws={row.workspaceName}
      when={row.changedAt ? relativeRecapAge(row.changedAt, nowMs) : undefined}
      href={row.href}
      onOpen={(href) => onOpen(row.agentId, href)}
      fresh
    />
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
  view: Text["page"];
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
      onOpen={(href) => onOpen(row.id, href, row)}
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

/* ---------- Hidden workspaces ---------- */

function HiddenWorkspaces({
  workspaces,
  onRestore,
  restoreProblem,
}: {
  workspaces: readonly Workspace[];
  onRestore?: (workspace: Workspace) => void;
  restoreProblem?: (id: string) => string | undefined;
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
            const problem = restoreProblem?.(w.workspace_id);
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
                {problem ? <p role="alert">{problem}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------- The page ---------- */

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
  const location = useLocation();
  const navigate = useNavigate();
  const nowMs = useMinuteNow();
  const archiveParam = new URLSearchParams(location.search).get("archive");

  const initial = useRef<{ view: WorkspacesView; jump: boolean } | undefined>(
    undefined,
  );
  if (!initial.current) {
    if (archiveParam) {
      resetWorkspacesView();
      initial.current = {
        view: { ...initialWorkspacesView(), ws: archiveParam },
        jump: true,
      };
    } else {
      initial.current = {
        view: readWorkspacesView(binding) ?? initialWorkspacesView(),
        jump: false,
      };
    }
  }
  const [view, setView] = useState<WorkspacesView>(initial.current.view);
  const viewRef = useRef(view);
  viewRef.current = view;
  const archiveRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    writeWorkspacesView(binding, view);
  }, [binding, view]);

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

  // An archived conversation opened from here and restored in the conversation
  // keeps its place in the archive on this visit, marked.
  useEffect(() => {
    const row = view.lastRow;
    if (!row || view.restored.some((r) => r.id === row.id)) return;
    const agent = agentsById.get(row.id);
    if (agent && agent.archive === "active" && workspacesById.has(row.wsId)) {
      setView((old) => ({ ...old, restored: [...old.restored, row] }));
    }
  }, [agentsById, view.lastRow, view.restored, workspacesById]);

  // Scrolling stays in main; the page's own archive and return use it.
  const scrollToArchive = () => {
    const main = document.getElementById("main");
    const el = archiveRef.current;
    if (!main || !el) return;
    const room = 0;
    main.scrollTop +=
      el.getBoundingClientRect().top - main.getBoundingClientRect().top - room;
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: restore once on mount, from the saved view.
  useLayoutEffect(() => {
    const main = document.getElementById("main");
    mainRef.current = main;
    if (!main) return;
    if (initial.current?.jump) {
      scrollToArchive();
      return;
    }
    if (view.last) {
      const target = document.querySelector<HTMLElement>(
        `[data-matter="${CSS.escape(view.last)}"] .ws-line-open`,
      );
      target?.focus({ preventScroll: true });
      main.scrollTop = view.top;
    }
  }, []);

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
      ) as (SavedArchiveRow & {
        revision: string;
        restored?: boolean;
      })[],
    [archivedRows, restoredRows],
  );

  const archiveIncomplete =
    snapshot.sources.find((f) => f.source === "annotation")?.state !==
      "confirmed" ||
    snapshot.sources.find((f) => f.source === "pi_history")?.state !==
      "confirmed";

  const search = useArchiveSearch({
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

  // The archive filter's workspaces, each with its count and hidden note.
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

  // Waiting list: taken when the page opens, so what arrives later is offered
  // above instead of moving the rows under the hand.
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

  const openRow = (id: string, href: string, row?: SavedArchiveRow) => {
    const main = mainRef.current ?? document.getElementById("main");
    const next: WorkspacesView = {
      ...viewRef.current,
      last: id,
      top: main?.scrollTop ?? 0,
      lastRow: row ? { ...row } : undefined,
    };
    setView(next);
    writeWorkspacesView(binding, next);
    navigate(href);
  };

  const updateView = (partial: Partial<WorkspacesView>) =>
    setView((old) => ({ ...old, ...partial }));
  const setQuery = (q: string) =>
    updateView({ q, more: PAGE_STEP, last: null, top: 0 });
  const chooseWorkspace = (ws: string | null) =>
    updateView({ ws, more: PAGE_STEP, last: null, top: 0 });

  const shownArchive = useMemo(() => {
    const filtered = view.ws
      ? allArchived.filter((row) => row.wsId === view.ws)
      : allArchived;
    return filtered;
  }, [allArchived, view.ws]);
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

  const lineKeys = (event: KeyboardEvent<HTMLElement>) => {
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

  const countText = archiveIncomplete
    ? allArchived.length
      ? t.page.over(Math.max(10, Math.floor(allArchived.length / 10) * 10))
      : undefined
    : formatNumber(allArchived.length);
  const waitingCount = now.yours.length;
  const runningCount = now.running.length;
  const showArchiveEmpty = !archiveIncomplete && !allArchived.length;
  const emptyArchiveMessage = view.ws
    ? t.page.archiveEmptyWorkspace(
        workspacesById.get(view.ws)?.display_name ??
          workspacesById.get(view.ws)?.name ??
          view.ws,
      )
    : t.page.archiveEmpty;

  const noWorkspaces = !sortedVisible.length && !sortedHidden.length;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/noNoninteractiveElementInteractions: Arrow keys move between the page's conversation rows, as in the rail.
    <div
      className="ah-ws-page"
      data-testid="workspaces-page"
      onKeyDown={lineKeys}
    >
      <header className="ah-ws-head">
        <div>
          <h1 data-testid="workspaces-title">{t.page.title}</h1>
          {!noWorkspaces ? (
            <p data-testid="workspaces-summary">
              {t.page.summary(waitingCount, runningCount)}
            </p>
          ) : null}
        </div>
        {allArchived.length ? (
          <ControlButton
            size="row"
            variant="quiet"
            data-testid="workspaces-archive-jump"
            onPress={scrollToArchive}
          >
            <Icon name="down" />
            {t.page.archive}
          </ControlButton>
        ) : null}
        {onCreateWorkspace ? (
          <ControlButton
            size="row"
            variant="secondary"
            data-testid="workspace-create"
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
                    onOpen={(id, href) => openRow(id, href)}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          <section className="ws-spaces" aria-label={t.page.allWorkspaces}>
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
              restoreProblem={restoreProblem}
            />
          </section>
        </>
      )}

      <section
        className="ws-archive"
        ref={archiveRef}
        aria-label={t.page.archiveHeading}
        data-testid="workspaces-archive"
        data-weekly={view.ws ?? ""}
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
                        onOpen={(href) =>
                          openRow(group.conversation.agentId, href)
                        }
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
    </div>
  );
}

/** The link on a workspace's own page leading to the shared archive with
 * that workspace chosen, in place of its old archive. */
export function WorkspaceArchiveLink({
  workspaceId,
  count,
  partial,
}: {
  workspaceId: string;
  count: string | number;
  partial?: boolean;
}) {
  const t = useText(newShellText);
  return (
    <LinkRow
      href={`/workspaces?archive=${encodeURIComponent(workspaceId)}`}
      kind="inline"
      className="ws-archive-link"
      data-testid="workspace-archive-link"
    >
      <Icon name="archive" />
      <span>{t.page.archive}</span>
      <small>{partial ? "?" : count}</small>
      <Icon name="forward" />
    </LinkRow>
  );
}

```
