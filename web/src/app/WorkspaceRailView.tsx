import { type ReactNode, useEffect, useRef, useState } from "react";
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
import { type NewShellPlace, placeIcon } from "../components/NewShellPlaces";
import { NewWorkspaceSection } from "../components/NewWorkspaceSection";
import {
  type QuietChoice,
  QuietSection,
  quietView,
} from "../components/QuietSection";
import type { SectionChoice } from "../components/SectionFilter";
import type { WorkspaceIconModel } from "../components/WorkspaceIcon";
import { liveText, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { agentResourcesText } from "../text/agentResources";
import { navigationText } from "../text/navigation";
import { newShellText } from "../text/newShell";
import { serverResourcesText } from "../text/serverResources";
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
import { useServerResources } from "./ServerResources";
import { openSwitcher } from "./SwitcherHost";
import {
  type ServerInfo,
  serverInfo,
  serverInformationChanges,
} from "./serverAdministration";
import { readingReasons } from "./serverResources";
import { isListedWorkspace, type Snapshot } from "./snapshot";
import type { RootState } from "./store";
import { resetWorkspacesView } from "./workspacesPageState";

/** The server's name and the person's role on it, read again on navigation. */
export function useServer(pathname: string, identity?: string) {
  const [observation, setObservation] = useState<{
    identity: string;
    server: ServerInfo;
  }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: Re-read the current role on navigation, including after a role removal.
  useEffect(() => {
    if (!identity) return;
    let controller: AbortController;
    const refresh = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      void serverInfo(signal)
        .then((next) => {
          if (!signal.aborted) setObservation({ identity, server: next });
        })
        .catch(() => {});
    };
    const roleLost = () => {
      setObservation((old) =>
        old?.identity === identity
          ? { identity, server: { ...old.server, administrator: false } }
          : old,
      );
      refresh();
    };
    serverInformationChanges.addEventListener("administrator-lost", roleLost);
    serverInformationChanges.addEventListener("change", refresh);
    refresh();
    return () => {
      controller.abort();
      serverInformationChanges.removeEventListener(
        "administrator-lost",
        roleLost,
      );
      serverInformationChanges.removeEventListener("change", refresh);
    };
  }, [pathname, identity]);
  return observation?.identity === identity ? observation?.server : undefined;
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
  server,
  source,
  collapsed,
  now,
  onNewConversation,
  onOpenNewWorkspace,
  newWorkspaceIds,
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
  server?: ServerInfo;
  source: string;
  collapsed: boolean;
  now: RailNow;
  onNewConversation?: (workspaceId: string) => void;
  onOpenNewWorkspace?: (id: string) => void;
  newWorkspaceIds: readonly string[];
  newReason?: (id: string) => string;
  onToggle: () => void;
  onSettings: (path?: string) => void;
  onLogout: () => void;
  onAdministration: () => void;
  pathname: string;
}) {
  const resourcesText = useText(agentResourcesText);
  const navText = useText(navigationText);
  const shellText = liveText(newShellText);
  const serverTxt = useText(serverResourcesText);
  const serverResources = useServerResources();
  const serverReasons = readingReasons(serverResources.state.reading);
  const serverReason = serverReasons
    .map((reason) => serverTxt.warningReason[reason])
    .join(factSeparator());
  const navigate = useNavigate();
  const adaptive = !phoneLayout && !collapsed;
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
  const newRows = newWorkspaceIds.flatMap(
    (id) => listed.find((w) => w.id === id) ?? [],
  );
  const [pressedRows, holdRows] = useState<typeof newRows>();
  const releasePress = useRef<() => void>(undefined);
  useEffect(() => () => releasePress.current?.(), []);
  const currentNewWorkspace =
    new URLSearchParams(search).get("conversation") === "new"
      ? pathname.split("/")[2]
      : undefined;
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
      wait: p.wait,
      alert: p.alert,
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
    ...(serverResources.active
      ? [
          {
            id: "server",
            testId: "place-server",
            label: serverTxt.place,
            shortLabel: serverTxt.place,
            icon: placeIcon("server"),
            href: "/server",
            onNavigate: onPlaceNavigate,
            current: pathname === "/server",
            stateText: serverReasons.length ? serverTxt.warningOnly : undefined,
            alert: serverReasons.length ? serverTxt.warningOnly : undefined,
            said: serverReasons.length
              ? serverTxt.placeSaid(serverReason)
              : serverTxt.place,
          } satisfies NewShellPlace,
        ]
      : []),
  ];
  return (
    <WorkspaceRail
      newShellPlaces={newShellPlaces}
      onPointerDownCapture={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        // Inserting this section can shift Quiet. Keep the target under
        // the pointer until the press has reached its click handler.
        releasePress.current?.();
        holdRows(newRows);
        const pointer = e.pointerId;
        let timer: number | undefined;
        const release = (event: PointerEvent) => {
          if (event.pointerId !== pointer) return;
          timer = window.setTimeout(() => {
            releasePress.current?.();
            holdRows(undefined);
          }, 0);
        };
        window.addEventListener("pointerup", release, true);
        window.addEventListener("pointercancel", release, true);
        releasePress.current = () => {
          window.clearTimeout(timer);
          window.removeEventListener("pointerup", release, true);
          window.removeEventListener("pointercancel", release, true);
          releasePress.current = undefined;
        };
      }}
      onNew={onNewConversationQuick}
      showNew={
        !!onNewConversationQuick ||
        (phase === "stale" && snapshot.write_state !== "read_only")
      }
      unsentDraft={unsentDraft}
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
          onHome={() => void navigate("/")}
          serverName={server?.name}
          onSettings={onSettings}
          onAdministration={
            server?.administrator ? onAdministration : undefined
          }
          onLogout={onLogout}
        />
      }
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
          newWorkspaces={
            <NewWorkspaceSection
              workspaces={pressedRows ?? newRows}
              current={currentNewWorkspace}
              collapsed={collapsed}
              onOpen={onNewConversation ? onOpenNewWorkspace : undefined}
            />
          }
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
