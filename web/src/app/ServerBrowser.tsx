import {
  lazy,
  type ReactNode,
  type Ref,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BrowserWaitHeader } from "../components/BrowserWait";
import { ControlButton } from "../components/ControlElements";
import {
  BrowserBar,
  BrowserPanel,
  type BrowserRailRow,
  BrowserRowMarks,
} from "../components/ServerBrowser";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
import {
  browserRowStates,
  noteBrowserUse,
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
  openWaitingBrowser,
  readServerBrowser,
  startBrowser,
  stopBrowser,
  summarize,
  takeBrowserControl,
  useServerBrowser,
  useServerBrowserState,
  waitingBrowserRequest,
} from "./serverBrowser";
import { browserCallFacts } from "./turnBrowserVisits";

// noVNC is loaded only when the person opens the live view.
const BrowserViewer = lazy(() => import("./BrowserViewer"));

/** A finished tool call from the live stream of any of the person's
 * conversations: the rail can show that the current run used the browser. */
export function observeBrowserTool(report: ToolReport) {
  if (report.tool !== "bash" || !report.output) return;
  const facts = browserCallFacts(report.arguments ?? "", report.output);
  if (facts.windows.length && facts.request === undefined)
    noteBrowserUse(report.conversation);
}

/** The browser marks of the conversation rows, for the rail. `running` is
 * the conversations whose agent runs now. */
export function ServerBrowserRowMarks({
  running,
  identity,
  csrf,
  openRow,
  children,
}: {
  running: ReadonlySet<string>;
  identity?: string;
  csrf?: string;
  openRow: (href: string, conversation: string) => void;
  children: ReactNode;
}) {
  const browser = useServerBrowserState();
  const status = browserForSession(browser, identity, csrf);
  const waitRestored =
    identity && csrf && browser.key === `${identity}\u0000${csrf}`
      ? browser.waitRestored
      : undefined;
  const version = useBrowserConversations();
  useEffect(() => settleBrowserUse(running), [running]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: version is the registry's change signal.
  const marks = useMemo(
    () => browserRowStates(status, running),
    [status, running, version],
  );
  return (
    <BrowserRowMarks.Provider value={{ marks, openRow, waitRestored }}>
      {children}
    </BrowserRowMarks.Provider>
  );
}

function browserForSession(
  browser: ReturnType<typeof useServerBrowserState>,
  identity?: string,
  csrf?: string,
) {
  return identity && csrf && browser.key === `${identity}\u0000${csrf}`
    ? browser.status
    : undefined;
}

/** A press opens the live view, starting a stopped browser first. */
export function useServerBrowserRail({
  identity,
  csrf,
}: {
  identity?: string;
  csrf?: string;
}):
  | (Parameters<typeof BrowserRailRow>[0] & { waitRestored?: boolean })
  | undefined {
  const browser = useServerBrowserState();
  const status = browserForSession(browser, identity, csrf);
  const summary = summarize(status);
  if (!status || status.rule === "browser_site_off") return undefined;
  const waitRestored =
    identity && csrf && browser.key === `${identity}\u0000${csrf}`
      ? browser.waitRestored
      : undefined;
  return {
    summary,
    windows: status.windows.length,
    busy: browser.busy,
    waitRestored,
    onOpen: async () => {
      if (summary.kind === "ask") return openWaitingBrowser();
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
  const waiting = waitingBrowserRequest(browser.status);
  const waitKey = waiting && (waiting.id ?? waiting.window);
  const said = useRef<{ key?: string; wait?: string }>({});
  const [announcement, setAnnouncement] = useState<{
    key?: string;
    wait: string;
    text: string;
  }>();
  useEffect(() => {
    if (said.current.key !== browser.key) said.current = { key: browser.key };
    if (!waitKey) setAnnouncement(undefined);
    else if (said.current.wait !== waitKey) {
      said.current.wait = waitKey;
      setAnnouncement({
        key: browser.key,
        wait: waitKey,
        text: txt.rail.said.askUnknown,
      });
    }
  }, [waitKey, browser.key, txt.rail.said.askUnknown]);
  const notice = browser.notice;
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(clearBrowserNotice, 8000);
    return () => clearTimeout(id);
  }, [notice]);
  return (
    <>
      <span
        className="ah-visually-hidden"
        role="status"
        data-testid="browser-wait-announcement"
      >
        {announcement &&
        announcement.key === browser.key &&
        announcement.wait === waitKey ? (
          <span key={announcement.wait}>{announcement.text}</span>
        ) : null}
      </span>
      {notice ? (
        <p
          className="sb-toast sb-app-toast"
          role="status"
          data-testid="browser-app-toast"
          data-notice={notice.kind}
        >
          {txt.toast[notice.kind]}
        </p>
      ) : null}
    </>
  );
}

export function ServerBrowserWaitHeader({ csrf }: { csrf?: string }) {
  const browser = useServerBrowserState();
  const valid = !!csrf && !!browser.key?.endsWith(`\u0000${csrf}`);
  const waiting = valid && !!waitingBrowserRequest(browser.status);
  return (
    <BrowserWaitHeader
      open={() => void openWaitingBrowser()}
      waiting={waiting}
      restored={!!browser.waitRestored}
    />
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
          statusFailed={browser.failed}
          busy={!!browser.busy}
          preview={browser.sheet === "preview"}
          waitingTarget={browser.waitingTarget}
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
