import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ViewHost } from "./ViewHost";
import {
  WorkspaceEditor as Editor,
  EditorHeaderControls,
} from "./WorkspaceEditor";

function WorkspaceEditor(props: React.ComponentProps<typeof Editor>) {
  return (
    <ViewHost csrf={props.csrf} identity={props.identity}>
      <Editor {...props} />
    </ViewHost>
  );
}

vi.mock("./editor", async (original) => ({
  ...(await original<typeof import("./editor")>()),
  editorStatus: vi.fn().mockResolvedValue("running"),
  mintEditorHandoff: vi.fn().mockResolvedValue({
    token: "synthetic-handoff",
    origin: "https://editor.example.test",
  }),
}));

const preference = vi.hoisted(() => ({
  engine: "vscode" as "vscode" | "codemirror6",
  busy: false,
  error: false,
}));
vi.mock("./accountPreferences", () => ({
  useEditorChoice: () => preference,
}));
beforeEach(() => {
  preference.engine = "vscode";
  preference.busy = false;
  preference.error = false;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("focuses the conversation after expanding it, without racing an animation frame", async () => {
  // A browser animation frame is not evidence that React committed expansion.
  // Keep frames pending: focus must follow the commit that unhides the field.
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
  render(
    <WorkspaceEditor
      identity="wid-test-vscode"
      workspaceId="ws_synthetic"
      csrf="synthetic-csrf"
    >
      <EditorHeaderControls />
      <textarea data-testid="message-input" />
    </WorkspaceEditor>,
  );
  fireEvent.click(await screen.findByTestId("toggle-editor"));
  const frame = await screen.findByTestId("workspace-editor");
  fireEvent.click(screen.getByTestId("hide-conversation"));
  const column = document.querySelector(".ah-view-conversation");
  const input = screen.getByTestId("message-input");
  const inertAtFocus: boolean[] = [];
  // jsdom does not enforce inert on focus. Record the browser's focusability
  // boundary so moving focus before the expansion commit also fails here.
  vi.spyOn(input, "focus").mockImplementation(function (this: HTMLElement) {
    inertAtFocus.push(column?.hasAttribute("inert") ?? true);
    HTMLElement.prototype.focus.call(this);
  });
  expect(column?.parentElement?.classList.contains("ah-view-expanded")).toBe(
    true,
  );
  (frame as HTMLIFrameElement).focus();
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "https://editor.example.test",
        source: (frame as HTMLIFrameElement).contentWindow,
        data: { source: "open-habitat-editor", type: "toggle" },
      }),
    );
  });
  expect(column?.parentElement?.classList.contains("ah-view-expanded")).toBe(
    false,
  );
  expect(inertAtFocus).toEqual([false]);
  expect(document.activeElement).toBe(input);
});

it("keeps the disconnected workbench readable after the rule is restored, until an explicit restart", async () => {
  const { editorStatus } = await import("./editor");
  const status = vi.mocked(editorStatus);
  try {
    render(
      <WorkspaceEditor
        identity="wid-site-editor"
        workspaceId="ws_synthetic"
        csrf="rule-csrf"
      >
        <EditorHeaderControls />
        <textarea data-testid="message-input" />
      </WorkspaceEditor>,
    );
    fireEvent.click(await screen.findByTestId("toggle-editor"));
    const frame = await screen.findByTestId("workspace-editor");
    status.mockResolvedValue("site_off");
    await waitFor(
      () =>
        expect(
          screen.getByTestId("toggle-editor").getAttribute("aria-pressed"),
        ).toBe("false"),
      { timeout: 3500 },
    );
    expect(frame.isConnected).toBe(true);
    const readsWhilePaused = status.mock.calls.length;
    status.mockResolvedValue("stopped");
    await waitFor(
      () => expect(status.mock.calls.length).toBeGreaterThan(readsWhilePaused),
      { timeout: 3500 },
    );
    fireEvent.click(screen.getByTestId("toggle-editor"));
    const restart = await screen.findByTestId("editor-restart-disconnected");
    expect(screen.getByTestId("workspace-editor")).toBe(frame);
    fireEvent.click(restart);
    await waitFor(() =>
      expect(screen.getByTestId("workspace-editor")).not.toBe(frame),
    );
  } finally {
    status.mockResolvedValue("running");
  }
}, 15000);

it("keeps local close and size controls reachable while editor startup fails", async () => {
  const { mintEditorHandoff } = await import("./editor");
  vi.mocked(mintEditorHandoff).mockRejectedValueOnce(
    new Error("synthetic failure"),
  );
  render(
    <WorkspaceEditor
      identity="wid-test-vscode"
      workspaceId="ws_synthetic"
      csrf="synthetic-failure-csrf"
    >
      <EditorHeaderControls />
      <textarea data-testid="message-input" defaultValue="Luonnos" />
    </WorkspaceEditor>,
  );
  fireEvent.click(await screen.findByTestId("toggle-editor"));
  await screen.findByRole("status");
  fireEvent.click(screen.getByTestId("hide-conversation"));
  expect(
    screen.getByTestId("hide-conversation").getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(screen.getByTestId("close-editor"));
  expect(document.activeElement).toBe(screen.getByTestId("message-input"));
  expect(
    (screen.getByTestId("message-input") as HTMLTextAreaElement).value,
  ).toBe("Luonnos");
  fireEvent.click(screen.getByTestId("toggle-editor"));
  expect(
    screen.getByTestId("hide-conversation").getAttribute("aria-pressed"),
  ).toBe("false");
});

it("waits for the stored choice before offering an editor or handling its shortcut", async () => {
  preference.engine = "codemirror6";
  preference.busy = true;
  const view = () => (
    <WorkspaceEditor
      identity="wid-delayed"
      workspaceId="ws_synthetic"
      csrf="delayed-choice"
    >
      <EditorHeaderControls />
      <textarea data-testid="message-input" />
    </WorkspaceEditor>
  );
  const { rerender } = render(view());
  expect(screen.queryByTestId("toggle-editor")).toBeNull();
  fireEvent.keyDown(window, { code: "KeyK", ctrlKey: true, altKey: true });
  expect(screen.queryByTestId("browser-editor")).toBeNull();
  preference.engine = "vscode";
  preference.busy = false;
  rerender(view());
  fireEvent.click(await screen.findByTestId("toggle-editor"));
  expect(await screen.findByTestId("workspace-editor")).toBeTruthy();
});

it("retains a live VS Code frame when a background choice changes", async () => {
  const view = () => (
    <WorkspaceEditor
      identity="wid-frame"
      workspaceId="ws_synthetic"
      csrf="frame-choice"
    >
      <EditorHeaderControls />
      <textarea data-testid="message-input" />
    </WorkspaceEditor>
  );
  const { rerender } = render(view());
  fireEvent.click(await screen.findByTestId("toggle-editor"));
  const frame = await screen.findByTestId("workspace-editor");
  preference.engine = "codemirror6";
  rerender(view());
  expect(screen.queryByTestId("workspace-editor")).toBe(frame);
  expect(screen.queryByTestId("browser-editor")).toBeNull();
});

it("asks on Habitat's own row to save in VS Code before the phone editor, once per crossing", async () => {
  const confirm = vi.spyOn(window, "confirm");
  render(
    <WorkspaceEditor
      identity="wid-narrow"
      workspaceId="ws_synthetic"
      csrf="narrow-choice"
    >
      <EditorHeaderControls />
      <textarea data-testid="message-input" />
    </WorkspaceEditor>,
  );
  const toggle = await screen.findByTestId("toggle-editor");
  // The handoff promise mounts the frame, then an effect installs the resize
  // listener that knows about it. Flush both before crossing the breakpoint.
  await act(async () => {
    fireEvent.click(toggle);
  });
  const frame = await screen.findByTestId("workspace-editor");
  const resize = (width: number) =>
    act(async () => {
      window.innerWidth = width;
      window.dispatchEvent(new Event("resize"));
    });
  const wide = window.innerWidth;
  try {
    await resize(780);
    expect(await screen.findByTestId("editor-phone-ask")).toBeTruthy();
    // VS Code stays usable behind the row until the person switches.
    expect(screen.getByTestId("workspace-editor")).toBe(frame);
    fireEvent.click(screen.getByTestId("editor-phone-stay"));
    expect(screen.queryByTestId("editor-phone-ask")).toBeNull();
    await resize(770);
    expect(screen.queryByTestId("editor-phone-ask")).toBeNull();
    await resize(1000);
    await resize(790);
    expect(await screen.findByTestId("editor-phone-ask")).toBeTruthy();
    fireEvent.click(screen.getByTestId("editor-phone-switch"));
    expect(screen.queryByTestId("workspace-editor")).toBeNull();
    expect(screen.queryByTestId("editor-phone-ask")).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  } finally {
    await resize(wide);
  }
});
