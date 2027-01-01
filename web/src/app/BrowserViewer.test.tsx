import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BrowserViewer from "./BrowserViewer";
import {
  type BrowserStatus,
  closeBrowserView,
  openBrowserView,
  suspendBrowserView,
} from "./serverBrowser";

const mocks = vi.hoisted(() => ({
  clients: [] as Array<{
    viewOnly: boolean;
    sendKey: ReturnType<typeof vi.fn>;
    focus: ReturnType<typeof vi.fn>;
    clipboardPasteFrom: ReturnType<typeof vi.fn>;
    emit: (name: string) => void;
  }>,
}));
vi.mock("@novnc/novnc", () => ({
  default: class {
    viewOnly = true;
    sendKey = vi.fn();
    focus = vi.fn();
    clipboardPasteFrom = vi.fn();
    disconnect = vi.fn();
    listeners = new Map<string, () => void>();
    constructor() {
      mocks.clients.push(this);
    }
    addEventListener(name: string, cb: () => void) {
      this.listeners.set(name, cb);
    }
    emit(name: string) {
      this.listeners.get(name)?.();
    }
  },
}));
class Socket {
  static latest: Socket;
  onopen?: () => void;
  send = vi.fn();
  close = vi.fn();
  constructor() {
    Socket.latest = this;
  }
}
const status: BrowserStatus = {
  schema_version: 1,
  state: "running",
  survives_restart: true,
  control: "agent",
  agent_connected: false,
  windows: [],
};
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  mocks.clients.length = 0;
});

const handlers = {
  statusFailed: false,
  onDone: () => {},
  onClose: () => {},
  onClosePopup: async () => true,
  onStop: () => {},
};

function connect() {
  act(() => {
    Socket.latest.onopen?.();
    mocks.clients[0].emit("connect");
  });
  return mocks.clients[0];
}

it("says where to paste when the browser gives no paste event, without taking control", () => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  const onTake = vi.fn(async () => true);
  render(
    <BrowserViewer
      csrf="first"
      status={status}
      busy={false}
      onTake={onTake}
      onGiveBack={async () => true}
      {...handlers}
    />,
  );
  connect();
  fireEvent.keyDown(screen.getByTestId("browser-viewer"), {
    key: "v",
    code: "KeyV",
    ctrlKey: true,
  });
  act(() => {
    vi.advanceTimersByTime(401);
  });
  expect(screen.getByTestId("browser-toast").textContent).toContain("Liitä");
  expect(onTake).not.toHaveBeenCalled();
  expect(mocks.clients[0].sendKey).not.toHaveBeenCalled();
});

it("Valmis empties the remote clipboard before giving the browser back, then closes", async () => {
  vi.stubGlobal("WebSocket", Socket);
  const order: string[] = [];
  const onDone = vi.fn((cleared: boolean) => order.push(`done:${cleared}`));
  render(
    <BrowserViewer
      csrf="first"
      status={{ ...status, control: "person" }}
      busy={false}
      onTake={async () => true}
      onGiveBack={async () => {
        order.push("give-back");
        return true;
      }}
      {...handlers}
      onDone={onDone}
    />,
  );
  const client = connect();
  client.clipboardPasteFrom.mockImplementation((t: string) =>
    order.push(`clipboard:${t}`),
  );
  client.viewOnly = false;
  // While the person drives there is no ×, and no Ota ohjaus button.
  expect(screen.queryByTestId("browser-close")).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByTestId("browser-done"));
  });
  expect(order).toEqual(["clipboard:", "give-back", "done:false"]);
});

it("Done from a departed pane cannot close a new sheet", async () => {
  vi.stubGlobal("WebSocket", Socket);
  let resolveBack!: (value: boolean) => void;
  const back = new Promise<boolean>((resolve) => {
    resolveBack = resolve;
  });
  const onDone = vi.fn();
  openBrowserView("control");
  render(
    <BrowserViewer
      csrf="first"
      status={{ ...status, control: "person" }}
      busy={false}
      onTake={async () => true}
      onGiveBack={() => back}
      {...handlers}
      onDone={onDone}
    />,
  );
  connect();
  fireEvent.click(screen.getByTestId("browser-done"));
  suspendBrowserView();
  openBrowserView("view");
  await act(async () => resolveBack(true));
  expect(onDone).not.toHaveBeenCalled();
  closeBrowserView();
});

it("× only closes while the agent drives", () => {
  vi.stubGlobal("WebSocket", Socket);
  const onClose = vi.fn();
  const onGiveBack = vi.fn(async () => true);
  render(
    <BrowserViewer
      csrf="first"
      status={status}
      busy={false}
      onTake={async () => true}
      onGiveBack={onGiveBack}
      {...handlers}
      onClose={onClose}
    />,
  );
  connect();
  expect(screen.queryByTestId("browser-done")).toBeNull();
  fireEvent.click(screen.getByTestId("browser-close"));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onGiveBack).not.toHaveBeenCalled();
});

it("asks before the page is left only while the person drives", () => {
  vi.stubGlobal("WebSocket", Socket);
  const props = {
    csrf: "first",
    busy: false,
    onTake: async () => true,
    onGiveBack: async () => true,
    ...handlers,
  };
  const view = render(<BrowserViewer {...props} status={status} />);
  const leave = () => {
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };
  expect(leave()).toBe(false);
  view.rerender(
    <BrowserViewer {...props} status={{ ...status, control: "person" }} />,
  );
  expect(leave()).toBe(true);
  view.rerender(<BrowserViewer {...props} status={status} />);
  expect(leave()).toBe(false);
});

it("the phone's keyboard types each character into the page as a keystroke", () => {
  vi.stubGlobal("WebSocket", Socket);
  render(
    <BrowserViewer
      csrf="first"
      status={{ ...status, control: "person" }}
      busy={false}
      onTake={async () => true}
      onGiveBack={async () => true}
      {...handlers}
    />,
  );
  const client = connect();
  client.viewOnly = false;
  expect(screen.queryByTestId("browser-ime")).toBeNull();
  fireEvent.click(screen.getByTestId("browser-keys"));
  const field = screen.getByTestId("browser-ime") as HTMLTextAreaElement;
  fireEvent.change(field, { target: { value: "aä" } });
  fireEvent.keyDown(field, { key: "Backspace" });
  fireEvent.keyDown(field, { key: "Enter" });
  expect(client.sendKey.mock.calls.map((c) => c[0])).toEqual([
    0x61, 0xe4, 0xff08, 0xff0d,
  ]);
  // Nothing stays in the field.
  expect(field.value).toBe("");
});

it("offers to close a popup only while one is in front", async () => {
  vi.stubGlobal("WebSocket", Socket);
  const popup = "C".repeat(32);
  const onClosePopup = vi.fn(async () => true);
  const props = {
    csrf: "first",
    busy: false,
    onTake: async () => true,
    onGiveBack: async () => true,
    ...handlers,
    onClosePopup,
  };
  const view = render(<BrowserViewer {...props} status={status} />);
  connect();
  fireEvent.click(screen.getByTestId("browser-more"));
  expect(await screen.findByTestId("browser-menu-cut")).toBeTruthy();
  expect(screen.queryByTestId("browser-menu-close-popup")).toBeNull();
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "Escape",
  });
  view.rerender(
    <BrowserViewer
      {...props}
      status={{
        ...status,
        windows: [
          { id: "A".repeat(32), title: "Main", origin: "", agent: false },
          {
            id: popup,
            title: "Sign in",
            origin: "https://login.example",
            agent: false,
            popup: true,
          },
        ],
      }}
    />,
  );
  fireEvent.click(screen.getByTestId("browser-more"));
  const item = await screen.findByTestId("browser-menu-close-popup");
  await act(async () => {
    fireEvent.click(item);
  });
  expect(onClosePopup).toHaveBeenCalledWith(popup);
});

it.each(["disconnect", "replacement", "unmount"])(
  "does not replay a delayed takeover after %s",
  async (loss) => {
    vi.stubGlobal("WebSocket", Socket);
    let grant!: (ok: boolean) => void;
    const onTake = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          grant = resolve;
        }),
    );
    const props = {
      csrf: "first",
      status,
      busy: false,
      onTake,
      onGiveBack: async () => true,
      ...handlers,
    };
    const view = render(<BrowserViewer {...props} />);
    act(() => {
      Socket.latest.onopen?.();
      mocks.clients[0].emit("connect");
    });
    fireEvent.keyDown(screen.getByTestId("browser-viewer"), {
      key: "a",
      code: "KeyA",
    });
    expect(onTake).toHaveBeenCalledOnce();
    const old = mocks.clients[0];
    if (loss === "unmount") view.unmount();
    else if (loss === "disconnect") act(() => old.emit("disconnect"));
    else {
      view.rerender(<BrowserViewer {...props} csrf="replacement" />);
      act(() => {
        Socket.latest.onopen?.();
        mocks.clients[1].emit("connect");
      });
    }
    await act(async () => {
      grant(true);
    });
    for (const client of mocks.clients) {
      expect(client.sendKey).not.toHaveBeenCalled();
      expect(client.viewOnly).toBe(true);
    }
  },
);

it("on a Mac, ⇧⌘ with a letter reaches the remote Linux Chrome as Ctrl+Shift with the capital", () => {
  vi.stubGlobal("WebSocket", Socket);
  const platform = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(navigator),
    "platform",
  );
  Object.defineProperty(navigator, "platform", {
    configurable: true,
    get: () => "MacIntel",
  });
  try {
    render(
      <BrowserViewer
        csrf="first"
        status={{ ...status, control: "person" }}
        busy={false}
        onTake={async () => true}
        onGiveBack={async () => true}
        {...handlers}
      />,
    );
    const client = connect();
    client.viewOnly = false;
    fireEvent.keyDown(screen.getByTestId("browser-viewer"), {
      key: "B",
      code: "KeyB",
      metaKey: true,
      shiftKey: true,
    });
    expect(
      client.sendKey.mock.calls.map((c) => [c[0], c[2] ?? "press"]),
    ).toEqual([
      [0xffe3, true],
      [0xffe1, true],
      [0x42, "press"],
      [0xffe1, false],
      [0xffe3, false],
    ]);
  } finally {
    delete (navigator as { platform?: string }).platform;
    if (platform)
      Object.defineProperty(
        Object.getPrototypeOf(navigator),
        "platform",
        platform,
      );
  }
});
