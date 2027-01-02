import { useEffect, useSyncExternalStore } from "react";
import schema from "../../../contracts/v1/browser.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, mutationFetch, writeOutcome } from "./mutations";

/** The person's server browser as their daemon reads it. The
 * browser is a viewer here: the host owns the windows, who drives, the
 * agent's pointer and its request. Titles and the request text are the
 * page's and the agent's own words, shown only as text. */
export type BrowserWindow = {
  id: string;
  title: string;
  origin: string;
  agent: boolean;
  /** A popup a page opened in front of its own: it has no close control. */
  popup?: true;
};
export type BrowserPointer = {
  window: string;
  x: number;
  y: number;
  age_ms: number;
  clicks: { x: number; y: number; age_ms: number }[];
};
export type BrowserRequest = {
  window: string;
  text: string;
  age_ms: number;
  id?: string;
  conversation_id?: string;
};
export type BrowserStatus = {
  schema_version: 1;
  state: "unavailable" | "stopped" | "running";
  survives_restart: boolean;
  rule?:
    | "nosave"
    | "browser_site_off"
    | "site_rules_unavailable"
    | "browser_nosave_unavailable";
  control?: "agent" | "person";
  agent_connected: boolean;
  windows: BrowserWindow[];
  pointer?: BrowserPointer;
  request?: BrowserRequest;
};

const valid = new LazyAjv({
  strict: false,
  addFormats: true,
}).compile<BrowserStatus>({
  ...schema,
  $ref: `${schema.$id}#/$defs/status`,
});

export const browserPath = "/api/v1/browser";

/** The viewer's address: the gateway relays it to the person's daemon. */
export function browserViewURL(
  waiting?: string,
  origin = window.location.origin,
) {
  const query = waiting ? `?waiting=${encodeURIComponent(waiting)}` : "";
  return `${origin.replace(/^http/, "ws")}/api/v1/browser/view${query}`;
}

/** How the panel shows the browser: looking never takes control. */
export type SheetMode = "view" | "control" | "preview";

/** What Habitat says once the view has closed, in the app rather than the
 * panel that is gone. */
export type BrowserNotice =
  | "back"
  | "backCleared"
  | "backFailed"
  | "stopped"
  | "lastTab"
  | "exited";

type State = {
  key?: string;
  csrf?: string;
  status?: BrowserStatus;
  /** The last read failed; the previous status stays shown. */
  failed: boolean;
  busy?: "start" | "stop" | "control" | "closeWindow";
  error?: {
    operation: "start" | "stop" | "control" | "closeWindow";
    uncertain: boolean;
    browserUnavailable?: true;
  };
  /** The live view is open in the right-hand panel. */
  sheet?: SheetMode;
  waitingTarget?: { window: string };
  notice?: { kind: BrowserNotice; n: number };
  /** This wait was already present in the page's first browser read. */
  waitRestored?: boolean;
};

const empty: State = {
  key: undefined,
  csrf: undefined,
  status: undefined,
  failed: false,
  busy: undefined,
  error: undefined,
  sheet: undefined,
  waitingTarget: undefined,
  notice: undefined,
  waitRestored: undefined,
};
let state: State = { ...empty };
const listeners = new Set<() => void>();
let subscribers = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let reading: Promise<void> | undefined;
let revision = 0;
let hydratedKey: string | undefined;
let seenWaits = new Set<string>();
const requestKey = (status?: BrowserStatus) => {
  const request = waitingBrowserRequest(status);
  return request
    ? (request.id ??
        `${request.window}:${request.conversation_id ?? ""}:${request.text}`)
    : undefined;
};

function forgetRequest() {
  const status = state.status;
  set({
    failed: true,
    waitRestored: undefined,
    ...(status?.request ? { status: { ...status, request: undefined } } : {}),
  });
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

/** Called on every change of the browser's state. */
export function subscribeServerBrowser(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
const subscribe = subscribeServerBrowser;

/** The browser as last read, for whoever only shows it: the sheet host
 * keeps it read while signed in, so a turn's card or a rail row
 * adds no reads of its own. `key` names the session it belongs to. */
export function readServerBrowser(): State {
  return state;
}
export function useServerBrowserState(): State {
  return useSyncExternalStore(subscribe, readServerBrowser);
}

/** Running: often enough that the pointer and a request feel live. */
const runningEvery = 1500;
const idleEvery = 8000;

function read(): Promise<void> {
  if (reading) return reading;
  if (!state.key) return Promise.resolve();
  const key = state.key;
  const at = revision;
  const current = (async () => {
    try {
      const response = await fetch(browserPath, {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error("browser unavailable");
      const data: unknown = await response.json();
      if (!valid(data)) throw new Error("contract");
      if (state.key === key && revision === at) observe(data);
    } catch {
      if (state.key === key && revision === at) forgetRequest();
    }
  })();
  reading = current;
  void current.then(() => {
    if (reading === current) reading = undefined;
  });
  return current;
}

function schedule() {
  clearTimeout(timer);
  if (subscribers === 0 || !state.key) return;
  const every =
    state.status?.state === "running" || state.sheet ? runningEvery : idleEvery;
  timer = setTimeout(async () => {
    if (typeof document === "undefined" || !document.hidden) await read();
    schedule();
  }, every);
}

/** Keeps the browser read while a view shows it. A new session starts
 * from nothing, so one person's browser never shows to another. */
export function useServerBrowser(
  identity: string | undefined,
  csrf: string | undefined,
): State {
  const key = identity && csrf ? `${identity}\u0000${csrf}` : undefined;
  useEffect(() => {
    if (!key) return;
    if (state.key !== key) {
      clearTimeout(timer);
      state = { failed: false, key, csrf };
      hydratedKey = undefined;
      seenWaits = new Set();
      set({});
    }
    const lost = () => {
      if (state.key !== key) return;
      revision++;
      forgetRequest();
    };
    const refresh = async () => {
      if (document.hidden || state.key !== key) return;
      await reading;
      if (state.key === key) await read().then(schedule);
    };
    const visibility = () => {
      if (document.hidden) lost();
      else void refresh();
    };
    subscribers++;
    window.addEventListener("offline", lost);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", visibility);
    void read().then(schedule);
    return () => {
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", visibility);
      subscribers--;
      if (subscribers > 0) return;
      clearTimeout(timer);
      // Nobody keeps it read any more: what was read stops showing anywhere.
      queueMicrotask(() => {
        if (subscribers === 0 && state.key === key) set({ ...empty });
      });
    };
  }, [key, csrf]);
  const s = useSyncExternalStore(subscribe, () => state);
  return key && s.key === key ? s : { failed: false };
}

/** The browser stopped while its view was open and nobody here stopped it:
 * Chrome exits when its last tab closes, so the view closes and says why.
 * Only the person closes the last tab (the agent's close keeps one), so a
 * stop while they drove, or with one tab left, is that; anything else is
 * said without a reason. A stop asked from this tab says so itself. */
function observe(status: BrowserStatus) {
  const before = state.status;
  const first = hydratedKey !== state.key;
  if (first) hydratedKey = state.key;
  const waitKey = requestKey(status);
  const prevWaitKey = requestKey(before);
  let waitRestored = state.waitRestored;
  if (!waitKey) waitRestored = undefined;
  else if (prevWaitKey !== waitKey) {
    const fresh = !seenWaits.has(waitKey);
    seenWaits.add(waitKey);
    waitRestored = first || !fresh;
  }
  const exited =
    !!state.sheet &&
    before?.state === "running" &&
    status.state === "stopped" &&
    status.rule === before.rule &&
    state.busy !== "stop" &&
    !stopping;
  set({
    status,
    failed: false,
    waitRestored,
    ...(status.rule && status.state === "unavailable"
      ? { error: undefined }
      : {}),
    ...(state.error?.browserUnavailable &&
    (status.state === "running" ||
      (before?.state === "unavailable" && status.state === "stopped"))
      ? { error: undefined }
      : {}),
    ...(exited
      ? {
          sheet: undefined,
          waitingTarget: undefined,
          notice: {
            kind:
              before.control === "person" || before.windows.length <= 1
                ? "lastTab"
                : "exited",
            n: (state.notice?.n ?? 0) + 1,
          },
        }
      : {}),
  });
}
let stopping = false;

let sheetVersion = 0;
let panelScopeVersion = 0;

// A start or take-control that answers after navigation must not open the
// viewer in the destination conversation.
export function browserViewIntent() {
  const at = panelScopeVersion;
  const key = state.key;
  return () => at === panelScopeVersion && key === state.key;
}

export function browserSheetIntent() {
  const at = sheetVersion;
  const key = state.key;
  const sheet = state.sheet;
  return () =>
    at === sheetVersion && key === state.key && sheet === state.sheet;
}

export function openBrowserView(
  mode: SheetMode,
  waitingTarget?: { window: string },
) {
  sheetVersion++;
  set({ sheet: mode, waitingTarget, notice: undefined });
  void read().then(schedule);
}

/** Opens the browser view for a finished turn's card, reading the browser's
 * state again at the press. A stopped browser is started first; an
 * unavailable one is left to its reason. Looking never takes control,
 * interrupts an agent or loads an old address. */
export async function openBrowserFromCard(): Promise<boolean> {
  const stillHere = browserViewIntent();
  // A read already in flight began before the press; let it finish, then read
  // again so the press acts on the state as it is now.
  if (reading) await reading;
  await read();
  if (!stillHere()) return false;
  const status = state.status;
  if (!status || status.state === "unavailable") return false;
  if (status.state === "stopped") {
    if (!(await startBrowser())) {
      if (state.status?.rule) return false;
      if (!state.error?.browserUnavailable) return false;
    }
  }
  if (!stillHere()) return false;
  openBrowserView(state.status?.control === "person" ? "control" : "view");
  return true;
}

/** Closes the panel. Use leaveBrowserView for the person's own close, which
 * gives the browser back first when they drive. */
export function closeBrowserView(notice?: BrowserNotice) {
  sheetVersion++;
  set({
    sheet: undefined,
    waitingTarget: undefined,
    ...(notice
      ? { notice: { kind: notice, n: (state.notice?.n ?? 0) + 1 } }
      : {}),
  });
}

export function clearBrowserNotice() {
  set({ notice: undefined });
}

/** The open viewer's give-back: it empties the remote clipboard before
 * control goes back. Absent while no viewer is connected. */
let release: (() => Promise<boolean>) | undefined;
export function setBrowserRelease(f: (() => Promise<boolean>) | undefined) {
  release = f;
}

let givingBack: { key?: string; done: Promise<boolean> } | undefined;

export function giveBrowserBack() {
  const key = state.key;
  if (givingBack && givingBack.key === key) return givingBack.done;
  const done = setBrowserControl("agent").finally(() => {
    if (givingBack?.done === done) givingBack = undefined;
  });
  givingBack = { key, done };
  return done;
}

function releaseControl() {
  // Preview never owns browser control, even if a different tab does.
  if (state.sheet === "preview" || state.status?.control !== "person")
    return Promise.resolve(true);
  return release ? release() : giveBrowserBack();
}

/** An explicit close stays open if give-back fails, so the person can retry. */
export async function leaveBrowserView() {
  if (!state.sheet) return true;
  const stillOpen = browserSheetIntent();
  if (!(await releaseControl()) || !stillOpen()) return false;
  closeBrowserView();
  return true;
}

function reportFailedReturn(key: string | undefined) {
  if (state.key === key && state.status?.control === "person")
    set({ notice: { kind: "backFailed", n: (state.notice?.n ?? 0) + 1 } });
}

export async function takeBrowserControl(
  window?: string,
  stillShown = browserViewIntent(),
) {
  const key = state.key;
  const preview = state.sheet === "preview";
  const alreadyPerson = state.status?.control === "person";
  if (!(await setBrowserControl("person", window)) || state.key !== key)
    return false;
  if (stillShown()) {
    if (preview && state.sheet === "preview") openBrowserView("control");
    return true;
  }
  // The host can grant control after the initiating viewer has gone away.
  // A preview did not own any control that was already held elsewhere.
  if (preview && alreadyPerson) return false;
  if (!(await giveBrowserBack())) reportFailedReturn(key);
  return false;
}

/** Navigation hides the sheet, not the underlying browser. Release before
 * disconnecting the viewer so it can clear the remote clipboard as usual. */
export function suspendBrowserView() {
  panelScopeVersion++;
  if (!state.sheet) return;
  const key = state.key;
  void releaseControl().then((ok) => {
    if (!ok) reportFailedReturn(key);
  });
  closeBrowserView();
}

async function write(
  kind: "start" | "stop" | "control" | "closeWindow",
  send: (csrf: string) => Promise<Response>,
): Promise<boolean> {
  const { csrf, key } = state;
  if (!csrf || state.busy) return false;
  set({ busy: kind, error: undefined });
  let response: Response | undefined;
  try {
    response = await send(csrf);
  } catch {
    response = undefined;
  }
  const outcome = await writeOutcome(response);
  let status: BrowserStatus | undefined;
  if (outcome.kind === "ok" && response) {
    try {
      const data: unknown = await response.json();
      if (valid(data)) status = data;
    } catch {
      /* The next read says how it went. */
    }
  }
  if (state.key !== key) return false;
  const paused =
    outcome.kind === "refused" && outcome.code === "capability_off";
  if (paused) {
    status = {
      schema_version: 1,
      state: "unavailable",
      rule: "browser_site_off",
      survives_restart: false,
      agent_connected: false,
      windows: [],
    };
  }
  if (status) revision++;
  set({
    busy: undefined,
    error:
      outcome.kind === "ok" || paused
        ? undefined
        : {
            operation: kind,
            uncertain: outcome.kind === "uncertain",
            ...(kind === "start" &&
            outcome.kind === "refused" &&
            outcome.code === "browser_unavailable"
              ? { browserUnavailable: true }
              : {}),
          },
    ...(status ? { status, failed: false } : {}),
  });
  if (!status || paused) void read();
  schedule();
  return outcome.kind === "ok";
}

export function startBrowser() {
  return write("start", (csrf) =>
    mutationFetch("browser.start", "/api/v1/browser/start", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Agent-Host-CSRF": csrf },
    }),
  );
}

export async function stopBrowser() {
  stopping = true;
  try {
    return await write("stop", (csrf) =>
      mutationFetch("browser.stop", "/api/v1/browser/stop", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "X-Agent-Host-CSRF": csrf },
      }),
    );
  } finally {
    stopping = false;
  }
}

/** Take control of the whole browser (the agent waits), for one window when
 * a request named it, or give it back. */
export function setBrowserControl(
  control: "person" | "agent",
  window?: string,
) {
  return write("control", (csrf) =>
    jsonWrite(
      "browser.control",
      "/api/v1/browser/control",
      control === "person" && window ? { control, window } : { control },
      csrf,
    ),
  );
}

export function closeBrowserWindow(window: string) {
  return write("closeWindow", (csrf) =>
    jsonWrite(
      "browser.closeWindow",
      "/api/v1/browser/window",
      { window },
      csrf,
    ),
  );
}

/** What the browser is doing, for the chip, the rail and the strip. */
export type BrowserSummary =
  | { kind: "off" }
  | { kind: "unavailable" }
  | { kind: "stopped" }
  | { kind: "ask" }
  | { kind: "person" }
  | { kind: "agent" }
  | { kind: "idle" };

export function waitingBrowserRequest(status?: BrowserStatus) {
  const request = status?.request;
  return status?.state === "running" &&
    status.control === "agent" &&
    request &&
    status.windows.some((window) => window.id === request.window)
    ? request
    : undefined;
}

/** An explicit flag press reads the live request again. No stale flag starts
 * a browser or takes control, and navigation cancels a late answer. */
export async function openWaitingBrowser(conversation?: string) {
  const here = browserViewIntent();
  await reading;
  await read();
  const request = waitingBrowserRequest(state.status);
  if (
    here() &&
    request &&
    (!conversation || request.conversation_id === conversation)
  ) {
    openBrowserView("view", { window: request.window });
  }
}

export function summarize(status?: BrowserStatus): BrowserSummary {
  if (!status) return { kind: "off" };
  if (status.state === "unavailable") return { kind: "unavailable" };
  if (status.state === "stopped") return { kind: "stopped" };
  if (status.control === "person") return { kind: "person" };
  if (waitingBrowserRequest(status)) return { kind: "ask" };
  return status.agent_connected ? { kind: "agent" } : { kind: "idle" };
}
