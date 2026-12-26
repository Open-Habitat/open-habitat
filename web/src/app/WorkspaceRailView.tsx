import { type ReactNode, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  AccountShelf,
  ArchivedWorkspaces,
  NowSections,
  type RailArchive,
  type RailRename,
  type RailTurn,
  WorkspaceNavRow,
  WorkspaceRail,
} from "../components";
import type { RailPlace } from "../components/AdaptiveRail";
import { altKey } from "../components/altKey";
import { RailClones } from "../components/ClonePage";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { type NewShellPlace, placeIcon } from "../components/NewShellPlaces";
import {
  type QuietChoice,
  QuietSection,
  quietView,
} from "../components/QuietSection";
import type { SectionChoice } from "../components/SectionFilter";
import { SearchDoor } from "../components/Switcher";
import type { Tone } from "../components/types";
import { WorkspaceActions } from "../components/WorkspaceActions";
import type { WorkspaceIconModel } from "../components/WorkspaceIcon";
import { liveText, useText } from "../i18n";
import { agentResourcesText } from "../text/agentResources";
import { navigationText } from "../text/navigation";
import { newConversationText } from "../text/newConversation";
import { newShellText } from "../text/newShell";
import { statusText } from "../text/status";
import { switcherText } from "../text/switcher";
import { type CloneJobs, cloneLabel, useCloneView } from "./cloneJobs";
import {
  type ConversationStore,
  useConversationMetadata,
} from "./conversationStore";
import type { AccountProfile } from "./pi";
import {
  quietFolded as foldedBy,
  setQuietFolded,
  useQuietFoldChoice,
} from "./quietFold";
import { railKeyboardOrder, useRailKeyboard } from "./railKeyboard";
import { type RailNow, type RailProjection, railNow } from "./railNow";
import { openSwitcher } from "./SwitcherHost";
import { switcherKey } from "./searchJump";
import { serverInfo, serverInformationChanges } from "./serverAdministration";
import { isListedWorkspace, type Snapshot, type Workspace } from "./snapshot";
import type { RootState } from "./store";
import { resetWorkspacesView } from "./workspacesPageState";

const txt = liveText(statusText);
/** Past this many workspaces the adaptive rail shows Työtilat's filter. */
const FILTER_FROM = 12;

export function sourceLabel(state: string) {
  return txt.sources[state] ?? txt.sources.unknown;
}
/** The server's name and the person's role on it, read again on navigation. */
export function useServer(pathname: string) {
  const [server, setServer] = useState<{
    name: string;
    administrator: boolean;
    version?: string;
  }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: Re-read the current role on navigation, including after a role removal.
  useEffect(() => {
    let controller: AbortController;
    const refresh = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      void serverInfo(signal)
        .then((next) => {
          if (!signal.aborted) setServer(next);
        })
        .catch(() => {});
    };
    serverInformationChanges.addEventListener("change", refresh);
    refresh();
    return () => {
      controller.abort();
      serverInformationChanges.removeEventListener("change", refresh);
    };
  }, [pathname]);
  return server;
}
export function serverLabel(server?: { name: string }) {
  return server?.name || window.location.hostname.split(".")[0] || txt.server;
}
export function connectionStatus(
  phase: RootState["connection"]["phase"],
  source: string,
): { label: string; tone: Tone } {
  return phase === "stale"
    ? { label: txt.operation.disconnected, tone: "danger" }
    : source === "confirmed"
      ? { label: txt.connected, tone: "success" }
      : { label: txt.incomplete, tone: "warning" };
}
/** The rail's Sinun vuorosi, Käynnissä and Hiljaiset; the app also badges
 * the phone's menu button with the first. */
export function useRailNow({
  store,
  snapshot,
  workspaces,
  names,
  ...rest
}: Omit<Parameters<typeof railNow>[0], "agents" | "metadata" | "snapshot"> & {
  store?: ConversationStore;
  snapshot?: Snapshot;
  names?: ReadonlyMap<string, string>;
}): RailProjection {
  const metadata = useConversationMetadata(store);
  if (!snapshot)
    return {
      yours: [],
      running: [],
      quiet: [],
      hints: new Map(),
      statuses: new Map(),
      counts: new Map(),
    };
  return railNow({
    ...rest,
    snapshot,
    workspaces,
    metadata,
    agents: (metadata.agents.size
      ? [...metadata.agents.values()]
      : snapshot.agents
    ).map((agent) => {
      const name = names?.get(agent.agent_id);
      return name === undefined
        ? agent
        : {
            ...agent,
            title: { display: name, source: "native_session" as const },
          };
    }),
  });
}
const alphabetical = (a: Workspace, b: Workspace) =>
  (a.display_name ?? a.name).localeCompare(b.display_name ?? b.name, "fi");
// Navigation and catalog presentation live here; the loader and route switch stay in App.
export function WorkspaceRailView({
  only,
  phase,
  snapshot,
  profile,
  source,
  collapsed,
  now,
  matches,
  archived = [],
  onRestoreWorkspace,
  visibilityProblem,
  filter,
  railState,
  selectedId,
  onNewConversation,
  newReason,
  onCreateWorkspace,
  onFilter,
  onToggle,
  onRefresh,
  onSettings,
  onLogout,
  onAdministration,
  pathname,
  clones,
  bell,
  archiveConversation,
  renameConversation,
  turnConversation,
  icons,
  quietChoice,
  sectionChoices,
  shares,
  browser,
  places,
  phoneLayout,
  onPlaceNavigate,
  settingsOpen,
  newShell,
  onNewConversationQuick,
  unsentDraft = false,
}: {
  /** The shell's one switch: places, the plus and the empty new conversation. */
  newShell?: boolean;
  onNewConversationQuick?: () => void;
  unsentDraft?: boolean;
  settingsOpen?: boolean;
  onPlaceNavigate?: (href: string) => void;
  phoneLayout: boolean;
  /** Desktop places; the phone drawer and collapsed rail use their own rows. */
  places?: readonly RailPlace[];
  shares?: ReactNode;
  /** The person's server browser's row (remote-browser). */
  browser?: ReactNode;
  /** The rows' raise and lower (raise-to-your-turn). */
  turnConversation?: RailTurn;
  /** Hiljaiset's order and workspace from the account preferences. */
  quietChoice: QuietChoice;
  /** Sinun vuorosi's and Käynnissä's own workspaces from the account
   * preferences; absent where the sections offer no filter. */
  sectionChoices?: { yours: SectionChoice; running: SectionChoice };
  /** The conversation rows' rename; absent where none is offered. */
  renameConversation?: RailRename;
  /** Workspace icons by workspace_id while the experimental feature is on. */
  icons?: ReadonlyMap<string, WorkspaceIconModel>;
  /** The conversation rows' archive button; absent where none is offered. */
  archiveConversation?: RailArchive;
  /** The status bell, where no top bar carries it. */
  bell?: ReactNode;
  /** The only visible workspace in a confirmed listing: named, not listed. */
  only?: Workspace;
  phase: RootState["connection"]["phase"];
  snapshot: Snapshot;
  profile?: AccountProfile;
  source: string;
  collapsed: boolean;
  /** From useRailNow, over every visible workspace whatever the filter. */
  now: RailNow;
  matches: Workspace[];
  archived?: Workspace[];
  onRestoreWorkspace?: (workspace: Workspace) => void;
  visibilityProblem?: string;
  filter: string;
  railState:
    | "loading"
    | "error"
    | "source-absent"
    | "unknown"
    | "empty"
    | "filtered-empty"
    | "ready";
  selectedId: string | undefined;
  onNewConversation?: (workspaceId: string) => void;
  newReason?: (id: string) => string;
  onCreateWorkspace?: () => void;
  onFilter: (value: string) => void;
  onToggle: () => void;
  onRefresh: () => void;
  onSettings: (path?: string) => void;
  onLogout: () => void;
  onAdministration: () => void;
  pathname: string;
  clones?: CloneJobs;
}) {
  const resourcesText = useText(agentResourcesText);
  const searchText = useText(switcherText);
  const navText = useText(navigationText);
  const shellText = liveText(newShellText);
  const navigate = useNavigate();
  const newT = useText(newConversationText);
  const adaptive = !phoneLayout && !collapsed;
  const cloneView = useCloneView(clones);
  const queued = cloneView.queue.filter((q) => q.state !== "present");
  const server = useServer(pathname);
  // The phone drawer still folds Hiljaiset when crowded, unless the person
  // chose otherwise on this device. Desktop allocates room instead and
  // folds only by the person's hand.
  const [crowded, setCrowded] = useState(false);
  const quietFolded = foldedBy(useQuietFoldChoice(), !adaptive && crowded);
  const { search } = useLocation();
  const listed = snapshot.workspaces
    .filter((w) => isListedWorkspace(w) && w.visibility === "visible")
    .map((w) => ({
      id: w.workspace_id,
      name: w.display_name ?? w.name,
      icon: icons?.get(w.workspace_id),
    }));
  const keyboard = railKeyboardOrder(
    now,
    quietChoice,
    listed,
    quietFolded,
    collapsed,
    {
      yours: sectionChoices?.yours.workspace ?? null,
      running: sectionChoices?.running.workspace ?? null,
    },
  );
  useRailKeyboard(keyboard.rows, keyboard.yours);
  // With one workspace there is no filter field, so nothing filters.
  const term = only ? "" : filter.toLocaleLowerCase();
  const card = icons
    ? { onNew: onNewConversation, newReason: (id: string) => newReason?.(id) }
    : undefined;
  const archivedMatches = archived
    .filter((w) =>
      (w.display_name ?? w.name).toLocaleLowerCase().includes(term),
    )
    .sort(alphabetical);
  const newShellPlaces: NewShellPlace[] = newShell
    ? [
        {
          id: "spaces",
          testId: "place-spaces",
          label: navText.workspaces,
          shortLabel: shellText.places.spaces,
          icon: placeIcon("spaces"),
          href: "/workspaces",
          current:
            pathname === "/workspaces" ||
            pathname === "/workspaces/new" ||
            (/^\/workspaces\/ws_/.test(pathname) &&
              !new URLSearchParams(search).has("conversation")),
          onNavigate: (href) => {
            resetWorkspacesView();
            if (onPlaceNavigate) onPlaceNavigate(href);
            else void navigate(href);
          },
        },
        ...(places ?? []).map((p) => ({
          id: p.id,
          testId:
            p.id === "shares"
              ? "place-shares"
              : p.id === "schedules"
                ? "place-schedules"
                : p.id === "browser"
                  ? "place-browser"
                  : p.testId,
          label: p.label,
          shortLabel:
            p.id === "shares"
              ? shellText.places.shares
              : p.id === "schedules"
                ? shellText.places.schedules
                : p.id === "browser"
                  ? shellText.places.browser
                  : p.label,
          icon: placeIcon(p.id),
          href: p.href,
          onNavigate: p.onNavigate,
          onOpen: p.onOpen,
          current: p.current,
          count: p.count,
          state: p.state,
          stateText: p.stateText,
          said: p.said,
        })),
        {
          id: "resources",
          testId: "place-resources",
          label: resourcesText.railLabel,
          shortLabel: shellText.places.resources,
          icon: placeIcon("resources"),
          href: "/resources",
          onNavigate: onPlaceNavigate,
          current: pathname === "/resources",
        },
        {
          id: "search",
          testId: "place-search",
          label: shellText.places.search,
          shortLabel: shellText.places.search,
          icon: placeIcon("search"),
          onOpen: openSwitcher,
          said: shellText.places.searchSaid,
        },
      ]
    : [];
  const plus =
    newShell && onNewConversationQuick ? (
      <div className="ncp-rail-plus-row">
        <ControlButton
          data-testid="new-conversation-plus"
          data-unsent={unsentDraft || undefined}
          size="row"
          variant="primary"
          className="ncp-rail-plus"
          aria-label={unsentDraft ? newT.unsentAria : newT.plus}
          aria-keyshortcuts="Alt+N"
          title={`${unsentDraft ? newT.unsentAria : newT.plus} · ${altKey("N")}`}
          onPress={onNewConversationQuick}
        >
          <Icon name="plus" />
          {collapsed && !phoneLayout ? null : (
            <>
              <span className="ncp-rail-plus-label">{newT.plus}</span>
              {unsentDraft ? (
                <small className="ncp-rail-unsent">{newT.unsent}</small>
              ) : null}
              {!phoneLayout ? (
                <kbd className="ncp-rail-kbd">{altKey("N")}</kbd>
              ) : null}
            </>
          )}
        </ControlButton>
      </div>
    ) : undefined;
  return (
    <WorkspaceRail
      newShell={newShell}
      newShellPlaces={newShellPlaces}
      topAction={plus}
      motion={{
        enabled: true,
        rows: now,
        baseline:
          phase === "authenticated" && source === "confirmed"
            ? `${snapshot.identity.web_identity_id}:${snapshot.server_instance_id}`
            : undefined,
      }}
      bell={bell}
      phoneLayout={phoneLayout}
      collapsed={collapsed}
      serverLabel={serverLabel(server)}
      connectionLabel={connectionStatus(phase, source).label}
      connectionTone={connectionStatus(phase, source).tone}
      sessionActions={
        <AccountShelf
          integrationSession={
            phase === "authenticated" && source === "confirmed"
              ? `${snapshot.identity.web_identity_id}:${snapshot.server_instance_id}`
              : undefined
          }
          settingsOpen={settingsOpen}
          profile={
            profile ?? {
              name: snapshot.identity.display_name,
              email: "",
              avatar_url: "",
            }
          }
          onSettings={onSettings}
          onAdministration={
            server?.administrator ? onAdministration : undefined
          }
          onLogout={onLogout}
        />
      }
      homeCurrent={pathname === "/workspaces"}
      adaptive={{
        places: [
          {
            id: "home",
            testId: "home-link",
            label: navText.home,
            href: "/workspaces",
            current: pathname === "/workspaces",
          },
          ...(places ?? []),
          {
            id: "resources",
            testId: "rail-resources",
            label: resourcesText.railLabel,
            href: "/resources",
            onNavigate: onPlaceNavigate,
            current: pathname === "/resources",
          },
        ],
        search: {
          label: searchText.door,
          keyHint: switcherKey,
          onOpen: openSwitcher,
        },
        // Round 1's A: the filter shows past a dozen workspaces, and
        // while it holds a word.
        filter: listed.length > FILTER_FROM || !!filter,
      }}
      pages={
        adaptive || newShell ? (
          shares
        ) : (
          <>
            {shares}
            {browser}
            <div className="ah-rail-home-row">
              <LinkRow
                href="/resources"
                onNavigate={onPlaceNavigate}
                data-testid="rail-resources"
                kind="home"
                current={pathname === "/resources"}
                className="ah-rail-home ar-rail-link"
                aria-label={collapsed ? resourcesText.railLabel : undefined}
                tooltip={collapsed ? resourcesText.railLabel : undefined}
              >
                <Icon name="access" />
                <span className="ah-rail-home-label">
                  {resourcesText.railLabel}
                </span>
              </LinkRow>
            </div>
          </>
        )
      }
      search={
        collapsed || adaptive ? null : (
          <SearchDoor
            label={searchText.door}
            keyHint={switcherKey}
            onOpen={openSwitcher}
          />
        )
      }
      crowding={
        adaptive
          ? undefined
          : {
              quietRows: quietView(now.quiet, quietChoice, listed).shown.length,
              onChange: setCrowded,
            }
      }
      now={
        <NowSections
          newShell={newShell}
          yours={now.yours}
          running={now.running}
          quiet={
            <QuietSection
              newShell={newShell}
              rows={now.quiet}
              workspaces={listed}
              choice={quietChoice}
              folded={quietFolded}
              onFold={setQuietFolded}
              archive={archiveConversation}
              rename={renameConversation}
              turn={turnConversation}
              card={card}
            />
          }
          collapsed={collapsed}
          yoursChoice={sectionChoices?.yours}
          runningChoice={sectionChoices?.running}
          workspaces={listed}
          archive={archiveConversation}
          rename={renameConversation}
          turn={turnConversation}
          card={card}
        />
      }
      filterValue={filter}
      resultSummary={
        source === "confirmed" ? `${matches.length}` : txt.found(matches.length)
      }
      onCreateWorkspace={onCreateWorkspace}
      only={
        newShell
          ? undefined
          : only && {
              name: only.display_name ?? only.name,
              href: `/workspaces/${only.workspace_id}`,
              current:
                pathname === `/workspaces/${only.workspace_id}` &&
                !new URLSearchParams(search).has("conversation"),
              adding: pathname === "/workspaces/new",
            }
      }
      listState={railState}
      onToggle={onToggle}
      onFilter={onFilter}
      onRefresh={onRefresh}
      clones={
        newShell ? null : (
          <RailClones
            current={pathname === "/workspaces/new"}
            items={[
              ...cloneView.jobs
                .filter(
                  (j, i, all) =>
                    all.findIndex((k) => k.full_name === j.full_name) === i &&
                    (j.state === "running" || j.state === "failed") &&
                    !cloneView.interrupted.some(
                      (i) => i.full_name === j.full_name,
                    ) &&
                    !(
                      j.state === "failed" &&
                      queued.some((q) => q.full_name === j.full_name)
                    ),
                )
                .map((j) => ({
                  name: j.full_name.split("/")[1],
                  label: cloneLabel(j),
                  live: j.state === "running",
                })),
              ...cloneView.interrupted.map((i) => ({
                name: i.full_name.split("/")[1],
                label: cloneLabel("interrupted"),
                live: false,
              })),
              ...queued
                .filter(
                  (q) =>
                    !cloneView.jobs.some(
                      (j) =>
                        j.state === "running" && j.full_name === q.full_name,
                    ),
                )
                .map((q) => ({
                  name: q.full_name.split("/")[1],
                  label: cloneLabel(
                    q.state === "refused" ? "refused" : "queued",
                  ),
                  live: q.state !== "refused",
                })),
            ]}
          />
        )
      }
      archived={
        newShell ? null : (
          <ArchivedWorkspaces
            forceOpen={!!term}
            workspaces={archivedMatches.map((w) => ({
              id: w.workspace_id,
              name: w.display_name ?? w.name,
              href: `/workspaces/${w.workspace_id}`,
              selected: selectedId === w.workspace_id,
            }))}
            onRestore={
              onRestoreWorkspace
                ? (id) => {
                    const w = archived.find((a) => a.workspace_id === id);
                    if (w) onRestoreWorkspace(w);
                  }
                : undefined
            }
            restoreReason={
              phase === "stale"
                ? txt.disconnectedReason
                : snapshot.write_state === "read_only"
                  ? txt.readOnlyReason
                  : undefined
            }
            problem={visibilityProblem}
          />
        )
      }
    >
      {[...matches].sort(alphabetical).map((w) => (
        <WorkspaceNavRow
          key={w.workspace_id}
          name={w.display_name ?? w.name}
          href={`/workspaces/${w.workspace_id}`}
          selected={selectedId === w.workspace_id}
          icon={icons?.get(w.workspace_id)}
          hint={now.hints.get(w.workspace_id)}
          summary={`${w.kind === "git_main_worktree" ? "Git" : txt.directory} · ${sourceLabel(w.facts.find((f) => f.source === "filesystem")?.state ?? "unknown")}`}
          mutationState={
            snapshot.write_state === "read_only"
              ? undefined
              : w.mutation_state === "read_only"
                ? txt.readOnly
                : undefined
          }
          workspaceMenu={
            <WorkspaceActions
              workspace={w}
              onNew={onNewConversation}
              newReason={newReason?.(w.workspace_id)}
              rail
            />
          }
        />
      ))}
    </WorkspaceRail>
  );
}
