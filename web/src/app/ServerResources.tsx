import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router";
import type { ConversationTitle } from "../components/ServerOwnWork";
import { ServerResourcesPageView } from "../components/ServerResources";
import { stopAccountResource } from "./accountResourceStop";
import {
  AccountResourcesPoller,
  type AccountResourcesState,
  initialAccountResourcesState,
} from "./accountResources";
import { agentTitle } from "./agentTitle";
import { usePlaceNavigation } from "./placeNavigation";
import { ServerProcesses } from "./ServerProcesses";
import { useStoragePressure } from "./StoragePressure";
import { serverInformationChanges } from "./serverAdministration";
import {
  initialServerHistoryState,
  ServerHistoryPoller,
  type ServerHistoryRange,
  type ServerHistoryState,
} from "./serverHistory";
import {
  initialServerResourcesState,
  ServerResourcesPoller,
  type ServerResourcesState,
} from "./serverResources";
import { settingsHref } from "./settingsRoute";
import type { Agent } from "./snapshot";

type ServerResourcesContextValue = {
  active: boolean;
  state: ServerResourcesState;
  requestNow: () => void;
  identity?: string;
  csrf?: string;
  onLogin?: () => void;
};

const fallback: ServerResourcesContextValue = {
  active: false,
  state: initialServerResourcesState,
  requestNow: () => {},
};

const ServerResourcesContext =
  createContext<ServerResourcesContextValue>(fallback);

// An administrator route’s refusal invalidates the shell’s cached role now,
// before a fresh server-information request can complete.
export function serverResourcesRoleLost() {
  serverInformationChanges.dispatchEvent(new Event("administrator-lost"));
}

export function useServerResources(): ServerResourcesContextValue {
  return useContext(ServerResourcesContext);
}

/** One poller for the signed-in administrator’s shell. */
export function ServerResourcesProvider({
  enabled,
  identity,
  csrf,
  onLogin,
  children,
}: {
  enabled: boolean;
  identity?: string;
  csrf?: string;
  /** The shell's login fence for an observed 401, so pending reads stop too. */
  onLogin?: () => void;
  children: ReactNode;
}) {
  const [sample, setSample] = useState<{
    key: string;
    state: ServerResourcesState;
  }>();
  const pollerRef = useRef<ServerResourcesPoller | undefined>(undefined);
  const sessionKey = enabled && identity && csrf ? `${identity}:${csrf}` : "";
  const state =
    sample?.key === sessionKey ? sample.state : initialServerResourcesState;
  const active =
    !!sessionKey && state.outcome !== "disabled" && state.outcome !== "login";
  useEffect(() => {
    if (!sessionKey) {
      pollerRef.current = undefined;
      setSample(undefined);
      return;
    }
    const poller = new ServerResourcesPoller({ onLogin });
    pollerRef.current = poller;
    const publish = () => {
      const next = poller.getState();
      setSample({ key: sessionKey, state: next });
      if (next.outcome === "disabled") serverResourcesRoleLost();
    };
    const unsubscribe = poller.subscribe(publish);
    const updateVisibility = () =>
      poller.setVisible(document.visibilityState === "visible");
    const updateOnPageShow = () => updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("pageshow", updateOnPageShow);
    poller.start();
    publish();
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("pageshow", updateOnPageShow);
      unsubscribe();
      poller.destroy();
      if (pollerRef.current === poller) pollerRef.current = undefined;
    };
  }, [sessionKey, onLogin]);
  const value = useMemo<ServerResourcesContextValue>(
    () => ({
      active,
      state: active ? state : initialServerResourcesState,
      requestNow: () => pollerRef.current?.requestNow(),
      identity,
      csrf,
      onLogin,
    }),
    [identity, csrf, active, state, onLogin],
  );
  return (
    <ServerResourcesContext.Provider value={value}>
      {children}
    </ServerResourcesContext.Provider>
  );
}

/** /server in the main content: the chosen round's page, with the person's
 * quota read from the storage pressure observation beside the server disk and
 * the own-work table read only while this page is open and visible. */
export function ServerResourcesPage({
  agents,
  foreground = true,
}: {
  agents?: Agent[];
  /** The page is actually in front, not hidden beneath Settings. */
  foreground?: boolean;
}) {
  const view = useServerResources();
  const csrf = view.csrf;
  const navigate = useNavigate();
  const navigatePlace = usePlaceNavigation();
  const storage = useStoragePressure();
  const [workSample, setWorkSample] = useState<{
    key: string;
    state: AccountResourcesState;
  }>();
  const foregroundRef = useRef(foreground);
  foregroundRef.current = foreground;
  const workPoller = useRef<AccountResourcesPoller | undefined>(undefined);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRange, setHistoryRange] = useState<ServerHistoryRange>("hour");
  const [historySample, setHistorySample] = useState<{
    key: string;
    state: ServerHistoryState;
  }>();
  const historyPoller = useRef<ServerHistoryPoller | undefined>(undefined);
  const historySessionKey =
    historyOpen && view.active && view.identity && csrf
      ? `${view.identity}:${csrf}:${historyRange}`
      : "";
  const historyState =
    historySample?.key === historySessionKey
      ? historySample.state
      : initialServerHistoryState;
  const workSessionKey =
    view.active && view.identity && csrf ? `${view.identity}:${csrf}` : "";
  const workState =
    workSample?.key === workSessionKey
      ? workSample.state
      : initialAccountResourcesState;
  useEffect(() => {
    if (!workSessionKey) {
      workPoller.current = undefined;
      setWorkSample(undefined);
      return;
    }
    const poller = new AccountResourcesPoller({ onLogin: view.onLogin });
    workPoller.current = poller;
    const publish = () => {
      const state = poller.getState();
      setWorkSample({ key: workSessionKey, state });
      if (state.outcome === "disabled") serverResourcesRoleLost();
    };
    const unsubscribe = poller.subscribe(publish);
    const updateVisibility = () =>
      poller.setVisible(
        document.visibilityState === "visible" && foregroundRef.current,
      );
    const updateOnPageShow = () => updateVisibility();
    poller.setVisible(
      document.visibilityState === "visible" && foregroundRef.current,
    );
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("pageshow", updateOnPageShow);
    poller.start();
    publish();
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("pageshow", updateOnPageShow);
      unsubscribe();
      poller.destroy();
      if (workPoller.current === poller) workPoller.current = undefined;
    };
  }, [workSessionKey, view.onLogin]);
  useEffect(() => {
    workPoller.current?.setVisible(
      document.visibilityState === "visible" && foreground,
    );
    historyPoller.current?.setVisible(
      document.visibilityState === "visible" && foreground,
    );
  }, [foreground]);
  useEffect(() => {
    if (!historySessionKey) {
      historyPoller.current = undefined;
      setHistorySample(undefined);
      return;
    }
    const poller = new ServerHistoryPoller(historyRange, {
      onLogin: view.onLogin,
    });
    historyPoller.current = poller;
    const publish = () => {
      const state = poller.getState();
      setHistorySample({ key: historySessionKey, state });
      if (state.outcome === "role_lost") serverResourcesRoleLost();
    };
    const unsubscribe = poller.subscribe(publish);
    const updateVisibility = () =>
      poller.setVisible(
        document.visibilityState === "visible" && foregroundRef.current,
      );
    const updateOnPageShow = () => updateVisibility();
    poller.setVisible(
      document.visibilityState === "visible" && foregroundRef.current,
    );
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("pageshow", updateOnPageShow);
    poller.start();
    publish();
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("pageshow", updateOnPageShow);
      unsubscribe();
      poller.destroy();
      if (historyPoller.current === poller) historyPoller.current = undefined;
    };
  }, [historySessionKey, historyRange, view.onLogin]);
  useEffect(() => {
    if (
      !view.active ||
      historyState.outcome === "login" ||
      historyState.outcome === "role_lost" ||
      historyState.outcome === "disabled"
    ) {
      setHistoryOpen(false);
    }
  }, [view.active, historyState.outcome]);
  const titles = useMemo<Record<string, ConversationTitle>>(() => {
    const map: Record<string, ConversationTitle> = {};
    for (const agent of agents ?? []) {
      const title = agentTitle(agent.title);
      map[agent.agent_id] = {
        title,
        href: `/workspaces/${agent.workspace_id}?conversation=${encodeURIComponent(agent.agent_id)}`,
      };
    }
    return map;
  }, [agents]);
  const quota =
    storage.quota?.limits === "enforced"
      ? {
          used: storage.quota.usage_bytes,
          limit: storage.quota.limit_bytes,
        }
      : undefined;
  // A place visit opened from a conversation closes back to it; a direct
  // address returns to the app's home, as the other places do.
  const onBack = () => navigatePlace("/server");
  const openSiteRules = () =>
    navigate(settingsHref("saannot", "rule-server-history"));
  if (
    !view.active ||
    workState.outcome === "disabled" ||
    historyState.outcome === "role_lost"
  )
    return null;
  const showWork =
    workState.outcome !== "idle" && workState.outcome !== "login";
  return (
    <ServerResourcesPageView
      key={workSessionKey}
      state={view.state}
      quota={quota}
      onBack={onBack}
      onRetry={view.requestNow}
      historyOpen={historyOpen}
      onToggleHistory={() => setHistoryOpen((open) => !open)}
      historyRange={historyRange}
      onHistoryRange={setHistoryRange}
      historyState={historyState}
      onHistoryRetry={() => historyPoller.current?.requestNow()}
      onOpenSiteRules={openSiteRules}
      census={
        foreground && view.identity && csrf ? (
          <ServerProcesses
            active
            onLogin={view.onLogin}
            onRoleLost={serverResourcesRoleLost}
          />
        ) : undefined
      }
      ownWork={
        showWork
          ? {
              state: workState,
              titles,
              onRetry: () => workPoller.current?.requestNow(),
              onStop:
                foreground && csrf
                  ? (target, signal) =>
                      stopAccountResource({
                        target,
                        csrf,
                        signal,
                        onLogin: view.onLogin,
                        onRoleLost: serverResourcesRoleLost,
                      })
                  : undefined,
            }
          : undefined
      }
    />
  );
}
