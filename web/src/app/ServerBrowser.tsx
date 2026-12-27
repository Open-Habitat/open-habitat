import {
  lazy,
  type ReactNode,
  type Ref,
  Suspense,
  useEffect,
  useMemo,
} from "react";
import { ControlButton } from "../components/ControlElements";
import {
  BrowserBar,
  BrowserPanel,
  BrowserRailRow,
  BrowserRowMarks,
} from "../components/ServerBrowser";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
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
  browserSheetIntent,
  browserViewIntent,
  clearBrowserNotice,
  closeBrowserView,
  closeBrowserWindow,
  giveBrowserBack,
  leaveBrowserView,
  openBrowserView,
  readServerBrowser,
  startBrowser,
  stopBrowser,
  summarize,
  takeBrowserControl,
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
 * the conversations whose agent runs now. */
export function ServerBrowserRowMarks({
  running,
  children,
}: {
  running: ReadonlySet<string>;
  children: ReactNode;
}) {
  const browser = useServerBrowserState();
  const version = useBrowserConversations();
  useEffect(() => settleBrowserUse(running), [running]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: version is the registry's change signal.
  const marks = useMemo(
    () => browserRowStates(browser.status, running),
    [browser.status, running, version],
  );
  return (
    <BrowserRowMarks.Provider value={marks}>
      {children}
    </BrowserRowMarks.Provider>
  );
}

/** What the rail's Oma selain shows and does once runtime state is known.
 * `titleOf` names the conversation an open request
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
  const browser = useServerBrowser(identity, csrf);
  useBrowserConversations();
  const summary = summarize(browser.status);
  if (!browser.status || browser.status.rule === "browser_site_off")
    return undefined;
  const asked =
    summary.kind === "ask" ? browser.status?.request?.window : undefined;
  const owner = asked ? ownerOfWindow(asked) : undefined;
  return {
    summary,
    windows: browser.status?.windows.length ?? 0,
    busy: browser.busy,
    conversation: owner ? titleOf?.(owner) : undefined,
    onOpen: async () => {
      const stillHere = browserViewIntent();
      if (
        summary.kind === "stopped" &&
        !(await startBrowser()) &&
        !readServerBrowser().error?.browserUnavailable &&
        !readServerBrowser().status?.rule
      )
        return;
      if (!stillHere()) return;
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
  collapsed?: boolean;
}) {
  const { collapsed, ...rail } = props;
  const row = useServerBrowserRail(rail);
  return row ? <BrowserRailRow {...row} collapsed={collapsed} /> : null;
}

/** Keeps the browser read for the whole app, so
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
  const browser = useServerBrowser(identity, csrf);
  const notice = browser.notice;
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(clearBrowserNotice, 8000);
    return () => clearTimeout(id);
  }, [notice]);
  if (!notice) return null;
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

export function ServerBrowserSettingsNotice() {
  const txt = useText(serverBrowserText);
  const browser = useServerBrowserState();
  if (browser.status?.rule === "nosave")
    return (
      <ServiceFailureRow
        status="info"
        data-testid="browser-settings-nosave"
        message={txt.rule.nosave}
      />
    );
  if (
    browser.status?.state !== "unavailable" &&
    !browser.error?.browserUnavailable
  )
    return null;
  return (
    <ServiceFailureRow
      status="info"
      data-testid="browser-settings-unavailable"
      message={
        browser.status?.rule
          ? txt.rule[browser.status.rule]
          : txt.runtimeMissing
      }
    />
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
  const unavailable =
    browser.status?.state === "unavailable" ||
    browser.error?.browserUnavailable;
  const error =
    browser.error && !browser.error.browserUnavailable ? (
      <ServiceFailureRow
        announce="alert"
        status={browser.error.uncertain ? "uncertain" : "info"}
        className="sb-pane-error"
        data-testid="browser-error"
        message={
          (browser.error.uncertain ? txt.uncertain : txt.errors)[
            browser.error.operation
          ]
        }
      />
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
        {browser.status.rule === "nosave" && (
          <ServiceFailureRow
            status="info"
            data-testid="browser-nosave"
            message={txt.rule.nosave}
          />
        )}
        <BrowserViewer
          ref={viewer}
          csrf={csrf}
          titleRef={titleRef}
          status={browser.status}
          busy={!!browser.busy}
          preview={browser.sheet === "preview"}
          onTake={() => takeBrowserControl(undefined, browserSheetIntent())}
          onGiveBack={giveBrowserBack}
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
      {unavailable ? (
        <ServiceFailureRow
          status="info"
          announce="status"
          className="sb-pane-error"
          data-testid="browser-panel-unavailable"
          message={
            browser.status?.rule
              ? txt.rule[browser.status.rule]
              : txt.runtimeMissing
          }
        />
      ) : (
        <div className="sb-viewer-note sb-pane-note">
          <p role="status">
            {browser.busy === "start"
              ? txt.sheet.connecting
              : browser.status?.rule === "nosave"
                ? txt.rule.nosave
                : txt.sheet.notRunning}
          </p>
          {browser.status?.state === "stopped" && (
            <ControlButton
              data-testid="browser-panel-start"
              size="row"
              variant="secondary"
              isDisabled={!!browser.busy}
              onPress={() => void startBrowser()}
            >
              {txt.sheet.start}
            </ControlButton>
          )}
        </div>
      )}
    </BrowserPanel>
  );
}

const noop = () => {};
