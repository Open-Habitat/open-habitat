import { type ReactNode, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  AccountShelf,
  NowSections,
  type RailArchive,
  type RailRename,
  type RailTurn,
  WorkspaceRail,
} from "../components";
import type { RailPlace } from "../components/AdaptiveRail";
import { altKey } from "../components/altKey";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { type NewShellPlace, placeIcon } from "../components/NewShellPlaces";
import {
  type QuietChoice,
  QuietSection,
  quietView,
} from "../components/QuietSection";
import type { SectionChoice } from "../components/SectionFilter";
import type { Tone } from "../components/types";
import type { WorkspaceIconModel } from "../components/WorkspaceIcon";
import { liveText, useText } from "../i18n";
import { agentResourcesText } from "../text/agentResources";
import { navigationText } from "../text/navigation";
import { newConversationText } from "../text/newConversation";
import { newShellText } from "../text/newShell";
import { statusText } from "../text/status";
import { switcherText } from "../text/switcher";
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
import { isListedWorkspace, type Snapshot } from "./snapshot";
import type { RootState } from "./store";
import { resetWorkspacesView } from "./workspacesPageState";

const txt = liveText(statusText);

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
// Navigation and catalog presentation live here; the loader and route switch stay in App.
export function WorkspaceRailView({
  phase,
  snapshot,
  profile,
  source,
  collapsed,
  now,
  onNewConversation,
  newReason,
  onToggle,
  onSettings,
  onLogout,
  onAdministration,
  pathname,
  bell,
  archiveConversation,
  renameConversation,
  turnConversation,
  icons,
  quietChoice,
  sectionChoices,
  shares,
  places,
  phoneLayout,
  onPlaceNavigate,
  settingsOpen,
  onNewConversationQuick,
  unsentDraft = false,
}: {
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
  phase: RootState["connection"]["phase"];
  snapshot: Snapshot;
  profile?: AccountProfile;
  source: string;
  collapsed: boolean;
  now: RailNow;
  onNewConversation?: (workspaceId: string) => void;
  newReason?: (id: string) => string;
  onToggle: () => void;
  onSettings: (path?: string) => void;
  onLogout: () => void;
  onAdministration: () => void;
  pathname: string;
}) {
  const resourcesText = useText(agentResourcesText);
  const searchText = useText(switcherText);
  const navText = useText(navigationText);
  const shellText = liveText(newShellText);
  const navigate = useNavigate();
  const newT = useText(newConversationText);
  const adaptive = !phoneLayout && !collapsed;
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
  const card = icons
    ? { onNew: onNewConversation, newReason: (id: string) => newReason?.(id) }
    : undefined;
  const newShellPlaces: NewShellPlace[] = [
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
      ];
  const plus =
    onNewConversationQuick ? (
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
        filter: false,
      }}
      pages={shares}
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
          yours={now.yours}
          running={now.running}
          quiet={
            <QuietSection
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
      onToggle={onToggle}
    />
  );
}
