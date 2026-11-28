import { useEffect, useState, useSyncExternalStore } from "react";
import schema from "../../../contracts/v1/browser.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, mutationFetch, writeOutcome } from "./mutations";

/** The person's server browser as their daemon reads it (experimental). The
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
export type BrowserRequest = { window: string; text: string; age_ms: number };
export type BrowserStatus = {
  schema_version: 1;
  state: "unavailable" | "stopped" | "running";
  survives_restart: boolean;
  control?: "agent" | "person";
  agent_connected: boolean;
  windows: BrowserWindow[];
  pointer?: BrowserPointer;
  request?: BrowserRequest;
};

const valid = new LazyAjv({ strict: false }).compile<BrowserStatus>({
  ...schema,
  $ref: `${schema.$id}#/$defs/status`,
});

export const browserPath = "/api/v1/browser";

/** The viewer's address: the gateway relays it to the person's daemon. */
export function browserViewURL(origin = window.location.origin) {
  return `${origin.replace(/^http/, "ws")}/api/v1/browser/view`;
}

/** How the panel shows the browser: looking never takes control. */
export type SheetMode = "view" | "control";

/** What Habitat says once the view has closed, in the app rather than the
 * panel that is gone. */
export type BrowserNotice =
  | "back"
  | "backCleared"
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
  error?: "start" | "stop" | "control" | "closeWindow";
  /** The live view is open in the right-hand panel. */
  sheet?: SheetMode;
  notice?: { kind: BrowserNotice; n: number };
};

const empty: State = {
  key: undefined,
  csrf: undefined,
  status: undefined,
  failed: false,
  busy: undefined,
  error: undefined,
  sheet: undefined,
  notice: undefined,
};
let state: State = { ...empty };
const listeners = new Set<() => void>();
let subscribers = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let reading = false;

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
 * keeps it read while the experiment is on, so a turn's card or a rail row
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

async function read() {
  if (reading || !state.key) return;
  reading = true;
  const key = state.key;
  try {
    const response = await fetch(browserPath, {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) throw new Error("browser unavailable");
    const data: unknown = await response.json();
    if (!valid(data)) throw new Error("contract");
    if (state.key === key) observe(data);
  } catch {
    if (state.key === key) set({ failed: true });
  } finally {
    reading = false;
  }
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

/** Keeps the browser read while a view shows it. `on` is the experiment's
 * switch: off, nothing is read. A new session starts from nothing, so one
 * person's browser never shows to another. */
export function useServerBrowser(
  identity: string | undefined,
  csrf: string | undefined,
  on: boolean,
): State {
  const key = on && identity && csrf ? `${identity}\u0000${csrf}` : undefined;
  useEffect(() => {
    if (!key) return;
    if (state.key !== key) {
      clearTimeout(timer);
      state = { failed: false, key, csrf };
      set({});
    }
    subscribers++;
    void read().then(schedule);
    return () => {
      subscribers--;
      if (subscribers > 0) return;
      clearTimeout(timer);
      // Nobody keeps it read any more (signed out, or the experiment is
      // off): what was read stops showing anywhere.
      queueMicrotask(() => {
        if (subscribers === 0 && state.key === key) set({ ...empty });
      });
    };
  }, [key, csrf]);
  const s = useSyncExternalStore(subscribe, () => state);
  return key && s.key === key ? s : { failed: false };
}

/** Whether this server can run the browser at all, read once for the
 * experiment's card whatever the switch says: a server without TigerVNC and
 * Chrome answers "unavailable". Undefined until known or when the read
 * fails, so a failed read never hides the switch. */
export function useBrowserInstalled(
  identity: string | undefined,
  csrf: string | undefined,
): boolean | undefined {
  const key = identity && csrf ? `${identity}\u0000${csrf}` : undefined;
  const [known, setKnown] = useState<{ key: string; installed: boolean }>();
  useEffect(() => {
    if (!key) return;
    let current = true;
    void (async () => {
      try {
        const response = await fetch(browserPath, {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (current && valid(data))
          setKnown({ key, installed: data.state !== "unavailable" });
      } catch {
        /* Unknown: the card stays as it is. */
      }
    })();
    return () => {
      current = false;
    };
  }, [key]);
  return known && known.key === key ? known.installed : undefined;
}

/** The browser stopped while its view was open and nobody here stopped it:
 * Chrome exits when its last tab closes, so the view closes and says why.
 * Only the person closes the last tab (the agent's close keeps one), so a
 * stop while they drove, or with one tab left, is that; anything else is
 * said without a reason. A stop asked from this tab says so itself. */
function observe(status: BrowserStatus) {
  const before = state.status;
  const exited =
    !!state.sheet &&
    before?.state === "running" &&
    status.state === "stopped" &&
    state.busy !== "stop" &&
    !stopping;
  set({
    status,
    failed: false,
    ...(exited
      ? {
          sheet: undefined,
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

export function openBrowserView(mode: SheetMode) {
  set({ sheet: mode, notice: undefined });
  void read().then(schedule);
}

/** Closes the panel. Use leaveBrowserView for the person's own close, which
 * gives the browser back first when they drive. */
export function closeBrowserView(notice?: BrowserNotice) {
  set({
    sheet: undefined,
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

/** Closing the view while the person drives gives the browser back (Jari,
 * round 1): the agent would otherwise wait for someone who left. The panel
 * stays open when the give-back fails, so the person still sees who
 * drives. */
export async function leaveBrowserView() {
  if (!state.sheet) return true;
  if (state.status?.control === "person") {
    const ok = release ? await release() : await setBrowserControl("agent");
    if (!ok) return false;
  }
  closeBrowserView();
  return true;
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
  set({
    busy: undefined,
    error: outcome.kind === "ok" ? undefined : kind,
    ...(status ? { status } : {}),
  });
  if (!status) void read();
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
  | { kind: "stopped" }
  | { kind: "ask"; window?: BrowserWindow; text: string }
  | { kind: "person" }
  | { kind: "agent" }
  | { kind: "idle" };

export function summarize(status?: BrowserStatus): BrowserSummary {
  if (!status || status.state === "unavailable") return { kind: "off" };
  if (status.state === "stopped") return { kind: "stopped" };
  if (status.control === "person") return { kind: "person" };
  if (status.request) {
    const request = status.request;
    return {
      kind: "ask",
      window: status.windows.find((w) => w.id === request.window),
      text: request.text,
    };
  }
  return status.agent_connected ? { kind: "agent" } : { kind: "idle" };
}
