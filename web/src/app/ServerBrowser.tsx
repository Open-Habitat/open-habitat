import {
  lazy,
  type ReactNode,
  type Ref,
  Suspense,
  useEffect,
  useMemo,
} from "react";
import {
  BrowserBar,
  BrowserPanel,
  BrowserRailRow,
  BrowserRowMarks,
} from "../components/ServerBrowser";
import { useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
import { useExperimentalFeature } from "./accountPreferences";
import {
  browserRowStates,
  noteBrowserUse,
  noteBrowserWindows,
  ownerOfWindow,
  settleBrowserUse,
  useBrowserConversations,
} from "./browserConversations";
import type { ToolReport } from "./editorChanges";
import {
  clearBrowserNotice,
  closeBrowserView,
  closeBrowserWindow,
  leaveBrowserView,
  openBrowserView,
  setBrowserControl,
  startBrowser,
  stopBrowser,
  summarize,
  useServerBrowser,
  useServerBrowserState,
} from "./serverBrowser";
import { browserCallFacts } from "./turnBrowserVisits";

// noVNC is loaded only when the person opens the live view.
const BrowserViewer = lazy(() => import("./BrowserViewer"));

/** A finished tool call from the live stream of any of the person's
 * conversations: a browser command links the windows it acted in to its
 * conversation, for the rail's row marks. */
export function observeBrowserTool(report: ToolReport) {
  if (report.tool !== "bash" || !report.output) return;
  const facts = browserCallFacts(report.arguments ?? "", report.output);
  if (!facts.windows.length && facts.request === undefined) return;
  noteBrowserWindows(report.conversation, facts.windows);
  if (facts.request === undefined) noteBrowserUse(report.conversation);
}

/** The browser marks of the conversation rows, for the rail. `running` is
 * the conversations whose agent runs now; `on` is the experiment. */
export function ServerBrowserRowMarks({
  on,
  running,
  children,
}: {
  on: boolean;
  running: ReadonlySet<string>;
  children: ReactNode;
}) {
  const browser = useServerBrowserState();
  const version = useBrowserConversations();
  useEffect(() => settleBrowserUse(running), [running]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: version is the registry's change signal.
  const marks = useMemo(
    () => (on ? browserRowStates(browser.status, running) : new Map()),
    [on, browser.status, running, version],
  );
  return (
    <BrowserRowMarks.Provider value={marks}>
      {children}
    </BrowserRowMarks.Provider>
  );
}

/** What the rail's Oma selain shows and does, or nothing while the
 * experiment is off. `titleOf` names the conversation an open request
 * belongs to, when one of the conversation's own commands named its
 * window. A press opens the live view, and starts a stopped browser first. */
export function useServerBrowserRail({
  identity,
  csrf,
  titleOf,
}: {
  identity?: string;
  csrf?: string;
  titleOf?: (agentId: string) => string | undefined;
}): Parameters<typeof BrowserRailRow>[0] | undefined {
  const on = useExperimentalFeature("remote-browser", { identity, csrf });
  const browser = useServerBrowser(identity, csrf, on);
  useBrowserConversations();
  const summary = summarize(browser.status);
  if (!on) return undefined;
  const asked =
    summary.kind === "ask" ? browser.status?.request?.window : undefined;
  const owner = asked ? ownerOfWindow(asked) : undefined;
  return {
    summary,
    windows: browser.status?.windows.length ?? 0,
    busy: browser.busy,
    conversation: owner ? titleOf?.(owner) : undefined,
    onOpen: async () => {
      if (summary.kind === "stopped" && !(await startBrowser())) return;
      openBrowserView(
        browser.status?.control === "person" ? "control" : "view",
      );
    },
  };
}

/** The rail's Oma selain row. */
export function ServerBrowserRail(props: {
  identity?: string;
  csrf?: string;
  titleOf?: (agentId: string) => string | undefined;
}) {
  const row = useServerBrowserRail(props);
  return row ? <BrowserRailRow {...row} /> : null;
}

/** Keeps the browser read for the whole app while the experiment is on, so
 * the rail row, the Selain card and the panel share one read, and says in
 * the app what happened once the view has closed (it gave the browser
 * back, or Chrome closed with its last tab). */
export function ServerBrowserKeeper({
  identity,
  csrf,
}: {
  identity?: string;
  csrf?: string;
}) {
  const txt = useText(serverBrowserText);
  const on = useExperimentalFeature("remote-browser", { identity, csrf });
  const browser = useServerBrowser(identity, csrf, on);
  const notice = browser.notice;
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(clearBrowserNotice, 8000);
    return () => clearTimeout(id);
  }, [notice]);
  if (!on || !notice) return null;
  return (
    <p
      className="sb-toast sb-app-toast"
      role="status"
      data-testid="browser-app-toast"
      data-notice={notice.kind}
    >
      {txt.toast[notice.kind]}
    </p>
  );
}

/** The live view in the right-hand panel, while it is open. The panel's
 * host (ViewHost) places it; the view gives way to nothing else's state. */
export function ServerBrowserPanel({
  csrf,
  titleRef,
  viewer,
}: {
  csrf: string;
  titleRef?: Ref<HTMLHeadingElement>;
  viewer?: Ref<{ focus: () => void }>;
}) {
  const txt = useText(serverBrowserText);
  const browser = useServerBrowserState();
  const running = browser.status?.state === "running";
  const error = browser.error ? (
    <p
      role="alert"
      className="sb-error sb-pane-error"
      data-testid="browser-error"
    >
      {browser.error === "closeWindow"
        ? txt.errors.closeWindow
        : browser.error === "control"
          ? txt.errors.control
          : browser.error === "stop"
            ? txt.errors.stop
            : txt.errors.start}
    </p>
  ) : null;
  const stop = async () => {
    if (await stopBrowser()) closeBrowserView("stopped");
  };
  if (running && browser.status) {
    return (
      <Suspense
        fallback={
          <BrowserPanel
            bar={
              <BrowserBar
                titleRef={titleRef}
                control="agent"
                agent="idle"
                waiting={false}
                running={false}
                keysOn={false}
                popup={false}
                mac={false}
                onTake={noop}
                onGiveKeep={noop}
                onClip={noop}
                onClosePopup={noop}
                onStop={noop}
                onDone={noop}
                onClose={() => void leaveBrowserView()}
                onCancelWait={noop}
                onKeys={noop}
              />
            }
          >
            <p className="sb-viewer-note sb-pane-note">
              {txt.sheet.connecting}
            </p>
          </BrowserPanel>
        }
      >
        {error}
        <BrowserViewer
          ref={viewer}
          csrf={csrf}
          titleRef={titleRef}
          status={browser.status}
          busy={!!browser.busy}
          onTake={() => setBrowserControl("person")}
          onGiveBack={() => setBrowserControl("agent")}
          onDone={(cleared) =>
            closeBrowserView(cleared ? "backCleared" : "back")
          }
          onClose={() => void leaveBrowserView()}
          onClosePopup={(id) => closeBrowserWindow(id)}
          onStop={() => void stop()}
        />
      </Suspense>
    );
  }
  return (
    <BrowserPanel
      bar={
        <BrowserBar
          titleRef={titleRef}
          control="agent"
          agent="idle"
          waiting={false}
          running={false}
          keysOn={false}
          popup={false}
          mac={false}
          onTake={noop}
          onGiveKeep={noop}
          onClip={noop}
          onClosePopup={noop}
          onStop={noop}
          onDone={noop}
          onClose={() => closeBrowserView()}
          onCancelWait={noop}
          onKeys={noop}
        />
      }
    >
      {error}
      <p className="sb-viewer-note sb-pane-note">
        {browser.busy === "start" ? txt.sheet.connecting : txt.sheet.notRunning}
      </p>
    </BrowserPanel>
  );
}

const noop = () => {};
