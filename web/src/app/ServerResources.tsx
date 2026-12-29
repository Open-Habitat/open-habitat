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
import {
  experimentalFeatureIds,
  useConfirmedPreferences,
  useExperimentalFeature,
} from "./accountPreferences";
import { stopAccountResource } from "./accountResourceStop";
import {
  AccountResourcesPoller,
  type AccountResourcesState,
  initialAccountResourcesState,
} from "./accountResources";
import { agentTitle } from "./agentTitle";
import { usePlaceNavigation } from "./placeNavigation";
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
  /** The preferences read has finished (or there is no session yet). */
  ready: boolean;
  /** The person turned the landed experiment on and no site rule paused it. */
  featureOn: boolean;
  /** The poller may run: signed in, experiment on and preferences loaded. */
  active: boolean;
  state: ServerResourcesState;
  requestNow: () => void;
  identity?: string;
  csrf?: string;
  onLogin?: () => void;
  /** Increments on each fresh confirmed preferences read. */
  prefsGeneration: number;
};

const fallback: ServerResourcesContextValue = {
  ready: true,
  featureOn: false,
  active: false,
  state: initialServerResourcesState,
  requestNow: () => {},
  prefsGeneration: 0,
};

const ServerResourcesContext =
  createContext<ServerResourcesContextValue>(fallback);

const supported = experimentalFeatureIds.includes("server-resources");

export function useServerResources(): ServerResourcesContextValue {
  return useContext(ServerResourcesContext);
}

/** One poller for the signed-in shell, switched on only by the person's
 * landed and unmasked experiment choice. Off means no timer and no request. */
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
  const prefs = useConfirmedPreferences(identity, csrf);
  const featureOn = useExperimentalFeature("server-resources", {
    identity,
    csrf,
  });
  const [state, setState] = useState(initialServerResourcesState);
  const pollerRef = useRef<ServerResourcesPoller | undefined>(undefined);
  const lastPrefs = useRef(prefs);
  const [permissionEpoch, setPermissionEpoch] = useState(0);
  const [prefsGeneration, setPrefsGeneration] = useState(0);
  const active = !!(
    enabled &&
    supported &&
    identity &&
    csrf &&
    prefs.loaded &&
    featureOn
  );
  // A 403 stops polling, but a fresh confirmed permission (after a transient
  // mask or another tab's off/on) may start it again; cached true never does.
  useEffect(() => {
    if (lastPrefs.current === prefs) return;
    lastPrefs.current = prefs;
    setPrefsGeneration((n) => n + 1);
    if (active && state.outcome === "disabled")
      setPermissionEpoch((n) => n + 1);
  }, [prefs, active, state.outcome]);
  const sessionKey =
    active && identity && csrf ? `${identity}:${csrf}:${permissionEpoch}` : "";
  useEffect(() => {
    if (!sessionKey) {
      pollerRef.current = undefined;
      setState(initialServerResourcesState);
      return;
    }
    const poller = new ServerResourcesPoller({ onLogin });
    pollerRef.current = poller;
    const unsubscribe = poller.subscribe(() => setState(poller.getState()));
    const updateVisibility = () =>
      poller.setVisible(document.visibilityState === "visible");
    const updateOnPageShow = () => updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("pageshow", updateOnPageShow);
    poller.start();
    setState(poller.getState());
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
      ready: !identity || !csrf || prefs.loaded,
      featureOn: supported && featureOn,
      active,
      state: active ? state : initialServerResourcesState,
      requestNow: () => pollerRef.current?.requestNow(),
      identity,
      csrf,
      onLogin,
      prefsGeneration,
    }),
    [
      identity,
      csrf,
      prefs.loaded,
      featureOn,
      active,
      state,
      onLogin,
      prefsGeneration,
    ],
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
  administrator = false,
}: {
  agents?: Agent[];
  /** The page is actually in front, not hidden beneath Settings. */
  foreground?: boolean;
  /** The host says this person is currently an administrator. */
  administrator?: boolean;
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
  const [workEpoch, setWorkEpoch] = useState(0);
  const lastWorkPrefs = useRef(view.prefsGeneration);
  const foregroundRef = useRef(foreground);
  foregroundRef.current = foreground;
  const workPoller = useRef<AccountResourcesPoller | undefined>(undefined);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRange, setHistoryRange] = useState<ServerHistoryRange>("hour");
  const [roleLost, setRoleLost] = useState(false);
  const [historySample, setHistorySample] = useState<{
    key: string;
    state: ServerHistoryState;
  }>();
  const [historyEpoch, setHistoryEpoch] = useState(0);
  const historyPoller = useRef<ServerHistoryPoller | undefined>(undefined);
  const effectiveAdmin = !!administrator && !roleLost;
  // A fresh role read decides again; an observed 403 admin_required keeps the
  // history closed until the host confirms a role afresh.
  useEffect(() => {
    setRoleLost(false);
    if (!administrator) setHistoryOpen(false);
  }, [administrator]);
  useEffect(() => {
    if (!view.active || !view.featureOn) setHistoryOpen(false);
  }, [view.active, view.featureOn]);
  const historySessionKey =
    effectiveAdmin &&
    historyOpen &&
    view.active &&
    view.ready &&
    view.identity &&
    view.csrf
      ? `${view.identity}:${view.csrf}:${historyRange}:${historyEpoch}`
      : "";
  const historyState =
    historySample?.key === historySessionKey
      ? historySample.state
      : initialServerHistoryState;
  const workSessionKey =
    view.active && view.ready && view.identity && view.csrf
      ? `${view.identity}:${view.csrf}:${workEpoch}`
      : "";
  const workState =
    workSample?.key === workSessionKey
      ? workSample.state
      : initialAccountResourcesState;
  // A fresh confirmed permission may run a worker that a transient 403
  // stopped; cached true alone never does.
  useEffect(() => {
    if (lastWorkPrefs.current === view.prefsGeneration) return;
    lastWorkPrefs.current = view.prefsGeneration;
    if (view.active && workState.outcome === "disabled") {
      setWorkSample(undefined);
      setWorkEpoch((n) => n + 1);
    }
  }, [view.prefsGeneration, view.active, workState.outcome]);
  useEffect(() => {
    if (!workSessionKey) {
      workPoller.current = undefined;
      setWorkSample(undefined);
      return;
    }
    const poller = new AccountResourcesPoller({ onLogin: view.onLogin });
    workPoller.current = poller;
    const publish = () =>
      setWorkSample({ key: workSessionKey, state: poller.getState() });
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
    const publish = () =>
      setHistorySample({ key: historySessionKey, state: poller.getState() });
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
  // Losing the administrator role clears the privileged history at once and
  // asks the shell to read the role again; an ended session closes it too.
  useEffect(() => {
    if (historyState.outcome === "role_lost") {
      setRoleLost(true);
      setHistoryOpen(false);
      setHistorySample(undefined);
      serverInformationChanges.dispatchEvent(new Event("change"));
    } else if (
      historyState.outcome === "login" ||
      historyState.outcome === "disabled"
    ) {
      setHistoryOpen(false);
    }
  }, [historyState.outcome]);
  const lastHistoryPrefs = useRef(view.prefsGeneration);
  useEffect(() => {
    if (lastHistoryPrefs.current === view.prefsGeneration) return;
    lastHistoryPrefs.current = view.prefsGeneration;
    if (historyState.outcome === "disabled") {
      setHistorySample(undefined);
      setHistoryEpoch((n) => n + 1);
    }
  }, [view.prefsGeneration, historyState.outcome]);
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
  const openSettings = () =>
    navigate(settingsHref("kokeelliset", "server-resources"));
  const openSiteRules = () =>
    navigate(settingsHref("saannot", "rule-server-history"));
  const canHistory =
    effectiveAdmin &&
    view.ready &&
    view.featureOn &&
    view.active &&
    view.state.outcome !== "disabled" &&
    view.state.outcome !== "login";
  const historyVisible = canHistory && historyOpen;
  const showWork =
    view.ready &&
    view.featureOn &&
    view.active &&
    workState.outcome !== "idle" &&
    workState.outcome !== "disabled" &&
    workState.outcome !== "login";
  return (
    <ServerResourcesPageView
      key={workSessionKey}
      state={view.state}
      ready={view.ready}
      featureOn={view.featureOn}
      quota={quota}
      onBack={onBack}
      onOpenSettings={openSettings}
      onRetry={view.requestNow}
      csrf={view.csrf}
      administrator={effectiveAdmin}
      historyOpen={historyVisible}
      onToggleHistory={
        canHistory ? () => setHistoryOpen((open) => !open) : undefined
      }
      historyRange={historyRange}
      onHistoryRange={setHistoryRange}
      historyState={historyState}
      onHistoryRetry={() => historyPoller.current?.requestNow()}
      onOpenSiteRules={openSiteRules}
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
                      })
                  : undefined,
            }
          : undefined
      }
    />
  );
}
