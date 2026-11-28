import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  type BrowserStatus,
  leaveBrowserView,
  openBrowserView,
  readServerBrowser,
  setBrowserRelease,
  useServerBrowser,
} from "./serverBrowser";

const tab = (n: number) => ({
  id: n.toString(16).toUpperCase().padStart(32, "0"),
  title: `Sivu ${n}`,
  origin: "https://example.invalid",
  agent: false,
});
const running = (
  windows: number,
  control: "agent" | "person" = "agent",
): BrowserStatus => ({
  schema_version: 1,
  state: "running",
  survives_restart: true,
  control,
  agent_connected: false,
  windows: Array.from({ length: windows }, (_, i) => tab(i + 1)),
});
const stopped: BrowserStatus = {
  schema_version: 1,
  state: "stopped",
  survives_restart: true,
  agent_connected: false,
  windows: [],
};

let answer: BrowserStatus = running(1);
function serve() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(answer), { status: 200 })),
  );
}

afterEach(() => {
  setBrowserRelease(undefined);
  vi.unstubAllGlobals();
});

async function mounted(key: string) {
  serve();
  const hook = renderHook(() => useServerBrowser(key, "csrf", true));
  await waitFor(() => expect(readServerBrowser().status).toEqual(answer));
  return hook;
}

it.each([
  [1, "lastTab"],
  [3, "exited"],
])(
  "closes the view and says why when the browser stops by itself (%i window(s) before)",
  async (windows, notice) => {
    answer = running(windows);
    const hook = await mounted(`exit-${windows}`);
    act(() => openBrowserView("view"));
    await waitFor(() => expect(readServerBrowser().sheet).toBe("view"));
    answer = stopped;
    act(() => openBrowserView("view"));
    await waitFor(() => expect(readServerBrowser().sheet).toBeUndefined());
    expect(readServerBrowser().notice?.kind).toBe(notice);
    hook.unmount();
  },
);

it("closing the view while the person drives gives the browser back first, and stays open when that fails", async () => {
  answer = running(2, "person");
  const hook = await mounted("leave");
  act(() => openBrowserView("control"));
  await waitFor(() => expect(readServerBrowser().sheet).toBe("control"));
  const release = vi.fn(async () => false);
  setBrowserRelease(release);
  await act(async () => {
    expect(await leaveBrowserView()).toBe(false);
  });
  expect(release).toHaveBeenCalledOnce();
  expect(readServerBrowser().sheet).toBe("control");
  release.mockResolvedValue(true);
  await act(async () => {
    expect(await leaveBrowserView()).toBe(true);
  });
  expect(release).toHaveBeenCalledTimes(2);
  expect(readServerBrowser().sheet).toBeUndefined();
  hook.unmount();
});

it("closing the view while the agent drives gives nothing back", async () => {
  answer = running(2);
  const hook = await mounted("leave-agent");
  act(() => openBrowserView("view"));
  await waitFor(() => expect(readServerBrowser().sheet).toBe("view"));
  const release = vi.fn(async () => true);
  setBrowserRelease(release);
  await act(async () => {
    await leaveBrowserView();
  });
  expect(release).not.toHaveBeenCalled();
  expect(readServerBrowser().sheet).toBeUndefined();
  hook.unmount();
});
