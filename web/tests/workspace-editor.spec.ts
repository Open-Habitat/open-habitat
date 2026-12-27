import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { openHeaderPanel } from "./conversation-view";
import {
  editorEntry,
  editorFile,
  editorSegment,
  openEditorEntry,
} from "./editor-path";
import { capturePane, paneWidths } from "./narrow-panes";
import { createHostTest, expect, type Page } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

// The workspace editor (Rinnakkain) against the real gateway and daemon
// handlers, with the app and the editor on two same-site host names and a
// stand-in code-server (test/browser-host/editor.go) behind the daemon relay.
// Real code-server and the other engines are exercised separately; see the
// issue's result.
const test = createHostTest(false, {
  BROWSER_HOST_EDITOR: "1",
  // The operator's editor extension mode for a native code-server, which only
  // the native-editor-extensions case reads.
  ...(process.env.BROWSER_HOST_CODE_SERVER_EXTENSIONS
    ? {
        BROWSER_HOST_CODE_SERVER_EXTENSIONS:
          process.env.BROWSER_HOST_CODE_SERVER_EXTENSIONS,
      }
    : {}),
});
const app = `https://app.oh.localhost:${workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0))}`;
test.use({
  baseURL: app,
  // Keep production editor origins portless; Chromium maps their TLS traffic
  // to this worker's isolated listener without changing the browser's Host.
  launchOptions: {
    args: [
      // Chromium's service-worker fetch ignores ignoreHTTPSErrors. This
      // synthetic host uses an ephemeral certificate, including its webviews.
      "--ignore-certificate-errors",
      `--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0))}`,
    ],
  },
  ignoreHTTPSErrors: true,
  viewport: { width: 1366, height: 768 },
});

const editorFrame = (page: Page) =>
  page
    .frameLocator('iframe[data-testid="workspace-editor"]')
    .frameLocator("#editor");

async function conversationWithFileLink(
  page: Page,
  prompt = "Missä tiedosto on?",
  _phone = false,
) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  // These cases retain coverage of the separate-origin VS Code adapter.
  const session = await (await page.request.get("/auth/session")).json();
  const preference = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { engine: "vscode" },
  });
  expect(preference.status()).toBe(200);
  await page.reload();
  await openWorkspacePage(page, "git-project");
  await page
    .getByRole("button")
    .and(page.getByTestId("conversation-start"))
    .click();
  await page
    .getByRole("textbox")
    .and(page.getByTestId("message-input"))
    .fill(prompt);
  await page.getByRole("button").and(page.getByTestId("send")).click();
  await expect(
    page.getByRole("link").and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]')),
  ).toBeVisible({
    timeout: 20_000,
  });
}

test("@site-tool-rules the editor closes for the site rule and keeps the disconnected frame until restart", async ({
  page,
}) => {
  await conversationWithFileLink(page);
  await openHeaderPanel(page, "toggle-editor");
  const workbench = page.getByTestId("workspace-editor");
  await expect(workbench).toBeVisible();
  const original = await workbench.elementHandle();
  const settings = await page.context().newPage();
  await settings.goto(new URL("/settings/rules", page.url()).href);
  const editor = settings.getByTestId("rule-vscode");
  await editor.getByTestId("segment-false").click();
  await editor.getByTestId("rule-save").click();
  await expect(editor.getByTestId("segment-false")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.bringToFront();
  await expect(workbench).toBeHidden();
  expect(await original?.evaluate((el) => el.isConnected)).toBe(true);
  await openHeaderPanel(page, "toggle-editor");
  await expect(page.getByTestId("editor-rule-fallback")).toBeVisible();
  await expect(workbench).toBeHidden();
  expect(await original?.evaluate((el) => el.isConnected)).toBe(true);
  await expect(page.getByTestId("editor-file-picker")).toBeVisible();
  await page.keyboard.press("Escape");
  await editor.getByTestId("rule-reset").click();
  await editor.getByTestId("rule-save").click();
  await expect(editor.getByTestId("segment-true")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.bringToFront();
  await expect(page.getByTestId("editor-rule-fallback")).toHaveCount(0, {
    timeout: 15_000,
  });
  await page.getByTestId("close-editor").click();
  await openHeaderPanel(page, "toggle-editor");
  await expect(page.getByTestId("editor-restart-disconnected")).toBeVisible();
  expect(
    await original?.evaluate(
      (el) => el === document.querySelector('[data-testid="workspace-editor"]'),
    ),
  ).toBe(true);
  await page.getByTestId("editor-restart-disconnected").click();
  await expect(workbench).toBeVisible();
  await expect
    .poll(async () => original?.evaluate((el) => el.isConnected))
    .toBe(false);
  await settings.close();
});

for (const width of [1440, 390]) {
  test(`@editor-paused the text editor remains available with a saved VS Code choice (${width}px)`, async ({
    page,
  }) => {
    await conversationWithFileLink(page);
    await page.setViewportSize({ width, height: 900 });
    const settings = await page.context().newPage();
    await settings.goto(new URL("/settings/rules", page.url()).href);
    await settings
      .getByTestId("rule-vscode")
      .getByTestId("segment-false")
      .click();
    await settings.getByTestId("rule-vscode").getByTestId("rule-save").click();
    await expect(
      settings.getByTestId("rule-vscode").getByTestId("segment-false"),
    ).toHaveAttribute("aria-pressed", "true");
    const rulesURL = settings.url();
    await settings.goto(new URL("/settings/editor", page.url()).href);
    const paused = settings.getByTestId("editor-vscode-paused");
    await expect(paused).toBeVisible();
    await expect(paused).toContainText("VS Code");
    const choice = settings.getByTestId("segment-vscode");
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(choice).toBeDisabled();
    await page.bringToFront();
    await page.reload();
    await openHeaderPanel(page, "toggle-editor");
    const reason = page.getByTestId("editor-rule-fallback");
    await expect(reason).toBeVisible();
    await expect(page.getByTestId("workspace-editor")).toBeHidden();
    await editorEntry(page, "cmd").click();
    await editorEntry(page, "cmd/main.go").click();
    await expect(page.getByTestId("codemirror-editor")).toBeVisible();

    await settings.goto(rulesURL);
    await settings.getByTestId("rule-vscode").getByTestId("rule-reset").click();
    await settings.getByTestId("rule-vscode").getByTestId("rule-save").click();
    await expect(
      settings.getByTestId("rule-vscode").getByTestId("segment-true"),
    ).toHaveAttribute("aria-pressed", "true");
    await settings.goto(new URL("/settings/editor", page.url()).href);
    await expect(settings.getByTestId("segment-vscode")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.bringToFront();
    await expect(reason).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByTestId("codemirror-editor")).toBeVisible();
    if (width > 800) {
      await page.getByTestId("close-editor").click();
      await openHeaderPanel(page, "toggle-editor");
      await expect(page.getByTestId("workspace-editor")).toBeVisible();
    }
    await settings.close();
  });
}

for (const phone of [false, true]) {
  test(`@file-view a read-only link uses the editor pane on ${phone ? "phone" : "desktop with VS Code"}`, async ({
    page,
  }) => {
    if (phone) await page.setViewportSize({ width: 390, height: 844 });
    const path = "~/attachments/note.txt";
    await conversationWithFileLink(
      page,
      `Katso tiedosto \`${path}:2\`.`,
      phone,
    );
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    const workspace = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "git-project",
    );
    const attachments = join(dirname(dirname(workspace.path)), "attachments");
    await mkdir(attachments, { recursive: true });
    await writeFile(join(attachments, "note.txt"), "first\nlinked line\n");

    const link = page
      .getByTestId("agent-turn")
      .getByRole("link")
      .and(page.locator(`a[href="#${encodeURIComponent(`${path}:2`)}"]`));
    const viewer = page.getByTestId("editor-pane").getByTestId("file-viewer");
    const editor = page.getByTestId(
      phone ? "editor-document" : "workspace-editor",
    );
    const back = viewer.getByTestId("file-viewer-back");
    const composer = page.getByTestId("message-input");
    await link.click();
    await expect(viewer.locator("[data-marked]")).toHaveText("linked line");
    await expect(viewer.locator("[data-marked]")).toHaveAttribute(
      "data-line",
      "2",
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(editor).toHaveCount(0);
    await expect(back).toHaveCount(0);
    if (phone) {
      await expect(composer).toBeHidden();
    } else {
      await expect(composer).toBeVisible();
    }
    await viewer.getByTestId("close-editor").click();
    await expect(composer).toBeVisible();
    await expect(viewer).toBeHidden();

    if (phone) return;
    const workspaceLink = page.locator('a[href="#cmd%2Fmain.go%3A3-4"]');
    await workspaceLink.click();
    await expect(editorFile(page)).toHaveAttribute("data-path", "cmd/main.go", {
      timeout: 30000,
    });
    const frame = editorFrame(page);
    const stub = !process.env.BROWSER_HOST_CODE_SERVER;
    if (stub) {
      await expect(frame.locator("main")).toContainText("main.go:3-4");
      await frame.getByRole("textbox").fill("unsaved editor text");
    }
    await link.click();
    await expect(viewer).toBeVisible();
    await expect(editor).toBeHidden();
    await expect(editor).toHaveCount(1);
    const audit = await new AxeBuilder({ page })
      .include('[data-testid="file-viewer"]')
      .analyze();
    expect(audit.violations).toEqual([]);
    await back.click();
    await expect(viewer).toBeHidden();
    await expect(editor).toBeVisible();
    if (stub) {
      await expect(frame.locator("main")).toContainText("main.go:3-4");
      await expect(frame.getByRole("textbox")).toHaveValue(
        "unsaved editor text",
      );
    }
  });
}

for (const mode of ["desktop VS Code", "phone CodeMirror", "phone VS Code"]) {
  test(`@polku open, browse up, switch and create in ${mode}`, async ({
    page,
  }) => {
    const codeMirror = mode === "phone CodeMirror";
    await page.setViewportSize({ width: codeMirror ? 390 : 1366, height: 844 });
    await conversationWithFileLink(page, "Missä tiedosto on?", codeMirror);
    await page.locator('a[href="#cmd%2Fmain.go%3A3-4"]').click();
    await expect(editorFile(page)).toHaveAttribute("data-path", "cmd/main.go", {
      timeout: 30000,
    });
    if (mode === "phone VS Code") {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByTestId("editor-phone-stay").click();
      await expect(page.getByTestId("editor-phone-ask")).toBeHidden();
      await expect(page.getByTestId("workspace-editor")).toBeVisible();
    }
    await expect(page.getByTestId("editor-file-picker")).toBeHidden();
    await editorSegment(page, "cmd/main.go").click();
    await expect(editorEntry(page, "cmd/main.go")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.getByTestId("editor-path-up").click();
    await expect(editorEntry(page, "cmd")).toBeVisible();
    await editorEntry(page, "cmd").click();
    if (mode === "phone VS Code") {
      // VS Code can acknowledge the file open after the person has already
      // reopened Path and moved up to the parent folder.
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        "**/api/v1/editor/open",
        async (route) => {
          const response = await route.fetch();
          await held;
          await route.fulfill({ response });
        },
        { times: 1 },
      );
      try {
        await editorEntry(page, "cmd/notes.md").click();
        await editorSegment(page, "cmd/main.go").click();
        await page.getByTestId("editor-path-up").click();
      } finally {
        release();
      }
      await expect(editorFile(page)).toHaveAttribute(
        "data-path",
        "cmd/notes.md",
      );
      await expect(editorEntry(page, "cmd")).toBeVisible();
      await editorEntry(page, "cmd").click();
    } else {
      await editorEntry(page, "cmd/notes.md").click();
      await expect(editorFile(page)).toHaveAttribute(
        "data-path",
        "cmd/notes.md",
      );
      await editorSegment(page, "cmd").click();
    }
    await page.getByTestId("editor-path-new").click();
    await page.getByTestId("editor-path-name").fill("../escape.txt");
    await page.getByTestId("editor-path-create").click();
    await expect(page.getByTestId("editor-path-name")).toBeVisible();
    await page.getByTestId("editor-path-name").fill("polku-new.txt");
    await page.getByTestId("editor-path-create").click();
    await expect(editorFile(page)).toHaveAttribute(
      "data-path",
      "cmd/polku-new.txt",
    );
    await expect(page.getByTestId("editor-file-picker")).toBeHidden();
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    const workspace = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "git-project",
    );
    expect(
      await readFile(join(workspace.path, "cmd/polku-new.txt"), "utf8"),
    ).toBe("");
    if (codeMirror)
      await expect(page.getByTestId("editor-document")).toBeVisible();
    else if (!process.env.BROWSER_HOST_CODE_SERVER)
      await expect(editorFrame(page).locator("#opened")).toHaveText(
        "polku-new.txt:0",
      );
  });
}

test("@polku a cold folder link lists files before VS Code starts and can retry a file open", async ({
  page,
}) => {
  await conversationWithFileLink(page, "tiedosto kansiolinkki");
  const reply = page.locator('li[data-kind="assistant"]').last();
  await reply.getByRole("link", { name: "Directory" }).click();
  const file = editorEntry(page, "cmd/main.go");
  await expect(file).toBeVisible();
  await expect(page.getByTestId("workspace-editor")).toHaveCount(0);
  await page.route("**/auth/editor", (route) => route.abort(), { times: 1 });
  await file.click();
  await page.getByTestId("editor-retry").click();
  await expect(editorFile(page)).toHaveAttribute("data-path", "cmd/main.go", {
    timeout: 30000,
  });
});

test("@polku a cold folder link keeps its destination when switching to the phone editor", async ({
  page,
}) => {
  await conversationWithFileLink(page, "tiedosto kansiolinkki");
  await page
    .locator('li[data-kind="assistant"]')
    .last()
    .getByRole("link", { name: "Directory" })
    .click();
  const file = editorEntry(page, "cmd/main.go");
  await expect(file).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("browser-editor")).toBeVisible();
  await expect(file).toBeVisible();
  await file.click();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );
});

test("@native-editor-tree pinned code-server starts without its Explorer beside Polku", async ({
  page,
}) => {
  test.skip(
    !process.env.BROWSER_HOST_CODE_SERVER,
    "Requires an explicitly selected native code-server",
  );
  await conversationWithFileLink(page);
  await page.locator('a[href="#cmd%2Fmain.go%3A3-4"]').click();
  await expect(editorFile(page)).toHaveAttribute("data-path", "cmd/main.go", {
    timeout: 30000,
  });
  const frame = editorFrame(page);
  await expect(frame.locator(".monaco-editor").first()).toBeVisible();
  await expect(frame.locator(".part.sidebar")).toBeHidden();
  await expect(
    frame.getByRole("treeitem", { name: "cmd", exact: true }),
  ).toBeHidden();
});

// Run it under each mode (BROWSER_HOST_CODE_SERVER_EXTENSIONS unset or
// "builtin"): the workbench's own configuration says whether it has a gallery.
test("@native-editor-extensions the pinned code-server has a gallery exactly when the operator allows it", async ({
  page,
}) => {
  test.setTimeout(90000);
  test.skip(
    !process.env.BROWSER_HOST_CODE_SERVER,
    "Requires native code-server",
  );
  await conversationWithFileLink(page);
  await page.locator('a[href="#cmd%2Fmain.go%3A3-4"]').click();
  await expect(editorFile(page)).toHaveAttribute("data-path", "cmd/main.go", {
    timeout: 30000,
  });
  const settings = await editorFrame(page)
    .locator("#vscode-workbench-web-configuration")
    .getAttribute("data-settings", { timeout: 30000 });
  const gallery = JSON.parse(settings ?? "{}").productConfiguration
    ?.extensionsGallery;
  const builtin = process.env.BROWSER_HOST_CODE_SERVER_EXTENSIONS === "builtin";
  expect(Boolean(gallery?.serviceUrl)).toBe(!builtin);
});

test("@native-editor-cache workspace resources stay fresh and outside webview storage", async ({
  page,
}) => {
  test.setTimeout(90000);
  test.skip(
    !process.env.BROWSER_HOST_CODE_SERVER,
    "Requires native code-server",
  );
  await conversationWithFileLink(page);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "git-project",
  ).path;
  const image = join(root, "cache-probe.svg");
  await writeFile(
    image,
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>',
  );
  await writeFile(join(root, "cache-probe.md"), "![probe](cache-probe.svg)\n");
  await page.getByTestId("toggle-editor").click();
  const frame = editorFrame(page);
  await openEditorEntry(page, "cache-probe.md");
  await expect(editorFile(page)).toHaveAttribute(
    "data-path",
    "cache-probe.md",
    { timeout: 30000 },
  );
  await frame.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+Shift+v");
  const preview = frame
    .frameLocator("iframe.webview")
    .frameLocator("#active-frame")
    .locator("img");
  await expect(preview).toBeVisible({ timeout: 30000 });
  await expect
    .poll(() =>
      preview.evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBe(10);
  const resource = async () =>
    frame.locator("body").evaluate(async (_, path) => {
      const response = await fetch(
        `/vscode-remote-resource?path=${encodeURIComponent(path)}`,
      );
      return {
        status: response.status,
        cache: response.headers.get("cache-control"),
        text: await response.text(),
      };
    }, image);
  const before = await resource();
  expect(before.status).toBe(200);
  expect(before.cache).toBe("no-store");
  expect(before.text).toContain('fill="red"');
  await writeFile(
    image,
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="blue"/></svg>',
  );
  expect((await resource()).text).toContain('fill="blue"');
  // Cache Storage is shared by frames on this person's editor origin.
  const cached = await frame.locator("body").evaluate(async () => {
    const keys: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys())
        keys.push(request.url);
    }
    return keys;
  });
  expect(cached.some((key) => key.includes("cache-probe.svg"))).toBe(false);
  const editorURL = await frame.locator("body").evaluate(() => location.href);
  // Reload restores the open editor; toggling would close it.
  await page.reload();
  await expect(editorFrame(page).locator(".monaco-workbench")).toBeVisible({
    timeout: 30000,
  });
  expect((await resource()).text).toContain('fill="blue"');
  const session = await (await page.request.get("/auth/session")).json();
  const logout = await page.request.post("/auth/logout", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
  });
  expect(logout.ok()).toBe(true);
  const denied = await page.request.get(editorURL);
  expect(denied.status()).not.toBe(200);
});

const columnWidth = (page: Page) =>
  page
    .locator(".ah-view-conversation")
    .evaluate((el) => Math.round(el.getBoundingClientRect().width));

test("@workspace-editor @a11y opens beside the conversation with a remembered divider and a strip", async ({
  page,
}) => {
  await conversationWithFileLink(page);
  const header = page.locator(".ah-agent-header");
  await header
    .getByRole("button")
    .and(page.getByTestId("toggle-editor"))
    .click();
  // The editor runs behind the gateway and daemon relays, WebSocket included.
  await expect(
    editorFrame(page).getByRole("heading", { level: 1 }),
  ).toBeVisible();
  await expect(editorFrame(page).locator("#socket")).toContainText(
    "yhteys: pong",
  );
  await expect(editorFrame(page).locator("body")).toContainText("git-project");
  // The app rail narrows to its compact strip, keeping the account menu in
  // reach. The editor takes more than half of the available split.
  const rail = page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"));
  await expect(rail).toBeVisible();
  await expect(rail).toHaveClass(/\bah-rail-collapsed\b/);
  const initialColumn = await columnWidth(page);
  expect(
    await page.locator(".ah-editor-pane").evaluate((el) => el.clientWidth),
  ).toBeGreaterThan(initialColumn);
  // Compact-rail controls keep their square hit area and centred contents:
  // the server name is text, while the other controls use icons or avatars.
  const targets = [
    rail.getByTestId("navigation-open"),
    rail.getByTestId("server-home"),
    rail.locator("[data-account-controls] button").first(),
  ];
  for (const target of targets) {
    const geometry = await target.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const content = element.querySelector(".ah-account-avatar, svg");
      const text = document.createRange();
      text.selectNodeContents(element);
      const inner =
        content?.getBoundingClientRect() ?? text.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        dx: inner.x + inner.width / 2 - (box.x + box.width / 2),
        dy: inner.y + inner.height / 2 - (box.y + box.height / 2),
        fits: inner.width <= box.width && inner.height <= box.height,
      };
    });
    expect(geometry.width).toBe(geometry.height);
    expect(Math.abs(geometry.dx)).toBeLessThanOrEqual(1);
    expect(Math.abs(geometry.dy)).toBeLessThanOrEqual(1);
    expect(geometry.fits).toBe(true);
  }
  // The app's own controls around the editor; VS Code's frame is its own.
  expect(
    (await new AxeBuilder({ page }).exclude("iframe").analyze()).violations,
  ).toEqual([]);
  const divider = page
    .getByRole("separator")
    .and(page.getByTestId("resize-view"));
  await divider.focus();
  await page.keyboard.press("ArrowRight");
  expect(await columnWidth(page)).toBe(initialColumn + 32);
  // A drag over the frame still reaches the divider.
  const box = await divider.boundingBox();
  if (!box) throw new Error("divider not laid out");
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(x - 40, box.y + 200, { steps: 4 });
  await page.mouse.move(x - 80, box.y + 220, { steps: 4 });
  await page.mouse.up();
  const adjustedColumn = initialColumn + 32 - 80;
  expect(await columnWidth(page)).toBe(adjustedColumn);
  // Expand hides the conversation into a strip; the strip brings it back.
  await page.getByTestId("hide-conversation").click();
  await expect(page.locator(".ah-view-conversation")).toBeHidden();
  const strip = page
    .getByRole("button")
    .and(page.getByTestId("view-show-conversation"));
  await expect(strip).toBeVisible();
  await strip.click();
  await expect(
    page.getByRole("textbox").and(page.getByTestId("message-input")),
  ).toBeFocused();
  // Reload restores this conversation's editor and its divider.
  await page.reload();
  await expect(page.getByTestId("workspace-editor")).toBeVisible();
  await expect.poll(() => columnWidth(page)).toBe(adjustedColumn);
  const conversation = page.url();
  await page.goto("/workspaces");
  await expect(page.getByTestId("workspace-editor")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(conversation);
  await expect(page.getByTestId("workspace-editor")).toBeVisible();
  await page.getByTestId("editor-header").getByTestId("close-editor").click();
  // Closing the editor returns the rail to the person's own, wide choice.
  await expect(rail).toBeVisible();
  await expect(rail).not.toHaveClass(/\bah-rail-collapsed\b/);
});

test("@narrow-panes Finnish place names fit beside a conversation with a file open", async ({
  page,
}) => {
  await conversationWithFileLink(page);
  await page.locator('a[href="#cmd%2Fmain.go%3A3-4"]').click();
  await expect(editorFrame(page).locator("main")).toContainText("main.go:3-4");
  const rail = page.getByTestId("workspace-navigation");
  await expect(rail).toHaveClass(/ah-rail-collapsed/);
  await page.evaluate(() => document.fonts.ready);
  for (const expanded of [false, true]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (expanded) {
      await rail.getByTestId("navigation-open").click();
      await expect(rail).not.toHaveClass(/ah-rail-collapsed/);
    }
    for (const width of paneWidths) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByTestId("workspace-editor")).toBeVisible();
      // Below the shell's drawer boundary there is no desktop strip.
      if (width <= 800) continue;
      for (const [id, word] of [
        ["place-spaces", "Työtilat"],
        ["place-shares", "Tuotokset"],
        ["place-schedules", "Ajastukset"],
      ]) {
        const name = rail.getByTestId(id).locator(".ah-nsp-name");
        await expect(name).toHaveText(word);
        const fits = await name.evaluate((label) => {
          const box = label.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(label);
          const lines = range.getClientRects();
          return (
            lines.length === 1 &&
            lines[0].left >= box.left - 1 &&
            lines[0].right <= box.right + 1 &&
            label.scrollHeight <= label.clientHeight + 1
          );
        });
        expect(
          fits,
          `${word} at ${width}px, rail ${expanded ? "open" : "folded"}`,
        ).toBe(true);
      }
      await capturePane(page, `file-${expanded ? "open" : "folded"}`, width);
    }
  }
  // The automatic fold never replaced the user's original open rail choice.
  await page.setViewportSize({ width: 900, height: 900 });
  await page.getByTestId("editor-header").getByTestId("close-editor").click();
  await expect(rail).not.toHaveClass(/ah-rail-collapsed/);
});

test("@workspace-editor file links open path:line and Ctrl+Alt+K moves between editor and conversation", async ({
  page,
}) => {
  // Synthetic Pi echoes the prompt in its reply, exercising native history.
  await conversationWithFileLink(
    page,
    "Missä tiedosto on? cmd/main.go:3 ja [Entry point](cmd/main.go#L4). Toinen: `~/src/ordinary-dir/notes/plan.md:2`.",
  );
  const link = page
    .getByRole("link")
    .and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]'));
  await link.click();
  await expect(editorFrame(page).locator("main")).toContainText("main.go:3-4");
  await expect(link).toHaveClass(/ah-file-link-opened/);
  const reply = page.locator(".ah-markdown").filter({ has: link });
  await reply
    .getByRole("link")
    .and(page.locator('a[href$="cmd%2Fmain.go%3A3"]'))
    .click();
  await expect(editorFrame(page).locator("#opened")).toHaveText("main.go:3");
  await reply
    .getByRole("link")
    .and(page.locator('a[href$="cmd%2Fmain.go%23L4"]'))
    .click();
  await expect(editorFrame(page).locator("#opened")).toHaveText("main.go:4");
  // The same window opens a file of another of the person's workspaces.
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const other = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).path;
  await mkdir(join(other, "notes"), { recursive: true });
  await writeFile(join(other, "notes/plan.md"), "one\ntwo\n");
  await reply
    .getByRole("link")
    .and(
      page.locator(
        `a[href="#${encodeURIComponent("~/src/ordinary-dir/notes/plan.md:2")}"]`,
      ),
    )
    .click();
  await expect(editorFrame(page).locator("#opened")).toHaveText("plan.md:2");
  await link.click();
  // A name that is not a file in the workspace says so, and opens nothing.
  await page
    .getByRole("link")
    .and(page.locator('a[href="#cmd%2Fold.go"]'))
    .click();
  await expect(page.getByTestId("editor-problem")).toBeVisible();
  await expect(editorFrame(page).locator("main")).toContainText("main.go:3-4");

  const composer = page
    .getByRole("textbox")
    .and(page.getByTestId("message-input"));
  // Inside the editor the frame keeps its keys; the app still hears this one.
  const text = editorFrame(page).getByRole("textbox");
  await text.fill("one two three");
  await text.evaluate((node: HTMLTextAreaElement) => {
    node.focus();
    node.setSelectionRange(4, 7);
    node.scrollTop = 10;
  });
  await page.keyboard.press("Control+Alt+KeyK");
  await expect(composer).toBeFocused();
  await page.keyboard.press("Control+Alt+KeyK");
  await expect(
    page.locator('iframe[data-testid="workspace-editor"]'),
  ).toBeFocused();
  await expect(text).toBeFocused();
  await expect(text).toHaveJSProperty("selectionStart", 4);
  await expect(text).toHaveJSProperty("selectionEnd", 7);
  await page.keyboard.type("TWO");
  await expect(text).toHaveValue("one TWO three");
  // A hidden conversation comes back first.
  await page
    .getByRole("button")
    .and(page.getByTestId("hide-conversation"))
    .click();
  await editorFrame(page).getByRole("textbox").click();
  await page.keyboard.press("Control+Alt+KeyK");
  await expect(composer).toBeFocused();
});

test("@workspace-editor a reply that ends while the conversation is hidden marks the strip", async ({
  page,
}) => {
  await conversationWithFileLink(page);
  await page
    .locator(".ah-agent-header")
    .getByRole("button")
    .and(page.getByTestId("toggle-editor"))
    .click();
  await expect(editorFrame(page).locator("#socket")).toContainText(
    "yhteys: pong",
  );
  await page
    .getByRole("textbox")
    .and(page.getByTestId("message-input"))
    .fill("Toinen tiedosto");
  await page.getByRole("button").and(page.getByTestId("send")).click();
  await page
    .getByRole("button")
    .and(page.getByTestId("hide-conversation"))
    .click();
  await expect(
    page.getByRole("button").and(page.getByTestId("view-show-conversation")),
  ).toBeVisible({ timeout: 20_000 });
});

for (const width of [1366, 390]) {
  for (const theme of ["light", "dark"]) {
    test(`@workspace-editor @a11y local header, both return paths and draft retention at ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await conversationWithFileLink(page, "Missä tiedosto on?", width === 390);
      await page.locator("html").evaluate((el, value) => {
        el.dataset.theme = value;
      }, theme);
      const composer = page
        .getByRole("textbox")
        .and(page.getByTestId("message-input"));
      const draft = "Säilytä tämä luonnos.";
      await composer.fill(draft);
      await openHeaderPanel(page, "toggle-editor", "keyboard");
      if (width === 390)
        await expect(page.getByTestId("browser-editor")).toBeVisible();
      else
        await expect(
          editorFrame(page).getByRole("heading", { level: 1 }),
        ).toBeVisible();
      const local = page.getByTestId("editor-header");
      await expect(local).toBeVisible();
      await expect(
        page.locator(".ah-agent-header").getByTestId("hide-conversation"),
      ).toHaveCount(0);
      const editor = await page.locator(".ah-editor-pane").boundingBox();
      const conversation = page.locator(".ah-view-conversation");
      if (!editor) throw new Error("Editor pane missing");
      const size = local.getByTestId("hide-conversation");
      if (width === 390) {
        await expect(conversation).toBeHidden();
        expect(editor.width).toBe(width);
        await page.getByTestId("slot-conversation").click();
        await expect(composer).toBeFocused();
        await expect(composer).toHaveValue(draft);
        await openHeaderPanel(page, "toggle-editor");
      } else {
        const box = await conversation.boundingBox();
        if (!box) throw new Error("Conversation pane missing");
        expect(box.x + box.width).toBeLessThanOrEqual(editor.x + 1);
        await size.press("Enter");
        await expect(conversation).toBeHidden();
        await expect(size).toHaveAttribute("aria-pressed", "true");
        await size.press("Enter");
        await expect(composer).toBeFocused();
        await expect(composer).toHaveValue(draft);
        await size.click();
        await page.getByTestId("view-show-conversation").click();
        await expect(composer).toBeFocused();
        await size.click();
      }
      const frame =
        width === 390
          ? null
          : await page.getByTestId("workspace-editor").elementHandle();
      await local.getByTestId("close-editor").click();
      await expect(composer).toBeFocused();
      await expect(composer).toHaveValue(draft);
      await composer.scrollIntoViewIfNeeded();
      await expect(page.getByTestId("send")).toBeInViewport();
      await openHeaderPanel(page, "toggle-editor");
      if (frame)
        expect(
          await frame.evaluate(
            (el) =>
              el === document.querySelector('[data-testid="workspace-editor"]'),
          ),
        ).toBe(true);
      if (width === 390) {
        const save = page.getByTestId("editor-save");
        await expect(save).toBeDisabled();
        // The pointer may still rest where the ⋯ menu's editor row was; enter
        // the button afresh, as a person moving to it would.
        await page.mouse.move(0, 0);
        await save.hover();
        const tip = page.getByRole("tooltip");
        await expect(tip).toBeVisible();
        const helpTrigger = save.locator("..");
        const tipId = await tip.getAttribute("id");
        expect(tipId).toBeTruthy();
        expect(
          (await helpTrigger.getAttribute("aria-describedby"))?.split(/\s+/),
        ).toContain(tipId);
        expect(
          (await new AxeBuilder({ page }).exclude("iframe").analyze())
            .violations,
        ).toEqual([]);
        await page.keyboard.press("Escape");
        await expect(tip).toHaveCount(0);
        await page.mouse.move(0, 0);
        await local.getByTestId("close-editor").focus();
        await page.keyboard.press("Shift+Tab");
        await expect(helpTrigger).toBeFocused();
        await expect(tip).toBeVisible();
        expect(
          (await new AxeBuilder({ page }).exclude("iframe").analyze())
            .violations,
        ).toEqual([]);
        await page.keyboard.press("Enter");
        await page.keyboard.press("Space");
        await expect(save).toBeDisabled();
        await page.keyboard.press("Escape");
      } else {
        await page.mouse.move(0, 0);
      }
      await expect(page.getByRole("tooltip")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        (await new AxeBuilder({ page }).exclude("iframe").analyze()).violations,
      ).toEqual([]);
    });
  }
}

test("@workspace-editor leftover editor document cannot inherit the next person's session", async ({
  page,
  context,
}) => {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect
    .poll(async () => (await page.request.get("/auth/session")).status())
    .toBe(200);
  const mint = async () => {
    const { csrf } = await (await page.request.get("/auth/session")).json();
    const res = await page.request.post("/auth/editor", {
      headers: { Origin: app, "X-Agent-Host-CSRF": csrf },
    });
    expect(res.status()).toBe(200);
    return res.json() as Promise<{ token: string; origin: string }>;
  };
  const alice = await mint();
  const leftover = await context.newPage();
  await leftover.goto(`${alice.origin}/_open-habitat/frame`);
  const redeem = async (tab: Page, token: string) =>
    tab.evaluate(
      async (token) =>
        (
          await fetch("/_open-habitat/handoff", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          })
        ).status,
      token,
    );
  expect(await redeem(leftover, alice.token)).toBe(204);
  // A daemon response has no bridge connect-src policy: test the origin
  // boundary itself, not a restriction that only our bridge page carries.
  await leftover.goto(`${alice.origin}/fake-opened`);
  const { csrf } = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.post("/auth/logout", {
        headers: { Origin: app, "X-Agent-Host-CSRF": csrf },
      })
    ).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=43"]')).click();
  const bob = await mint();
  expect(bob.origin).not.toBe(alice.origin);
  const editor = await context.newPage();
  await editor.goto(`${bob.origin}/_open-habitat/frame`);
  expect(await redeem(editor, bob.token)).toBe(204);
  expect(
    await editor.evaluate(
      async () => (await fetch("/_open-habitat/session")).status,
    ),
  ).toBe(204);
  expect(
    await leftover.evaluate(
      async () => (await fetch("/_open-habitat/session")).status,
    ),
  ).toBe(401);
  // Same-site cookies may accompany this cross-origin request, but A's
  // document cannot read B's authenticated response (browser SOP/CORS).
  expect(
    await leftover.evaluate(async (origin) => {
      try {
        await fetch(`${origin}/_open-habitat/session`, {
          credentials: "include",
        });
        return "readable";
      } catch {
        return "blocked";
      }
    }, bob.origin),
  ).toBe("blocked");
});

test("@workspace-editor narrowing VS Code asks on Habitat's own row once per breakpoint crossing", async ({
  page,
}) => {
  await conversationWithFileLink(page);
  await page.getByTestId("toggle-editor").click();
  await expect(
    editorFrame(page).getByRole("heading", { level: 1 }),
  ).toBeVisible();
  let dialogs = 0;
  page.on("dialog", async (dialog) => {
    dialogs++;
    await dialog.dismiss();
  });
  const row = page.getByTestId("editor-phone-ask");
  await page.setViewportSize({ width: 799, height: 844 });
  await expect(row).toContainText("Tallenna VS Codessa ensin");
  // Habitat does not save for VS Code: it stays usable until the switch.
  await expect(page.getByTestId("workspace-editor")).toBeVisible();
  await row.getByTestId("editor-phone-stay").click();
  await expect(row).toHaveCount(0);
  await page.setViewportSize({ width: 780, height: 844 });
  await page.setViewportSize({ width: 770, height: 844 });
  await expect(page.getByTestId("workspace-editor")).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.setViewportSize({ width: 1000, height: 844 });
  // Resize events can coalesce if both sizes happen before a rendering step.
  // A wide frame is the actual breakpoint crossing, not merely a CDP setting.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
  );
  await page.setViewportSize({ width: 790, height: 844 });
  await expect(row).toBeVisible();
  if (process.env.OH_VISUAL_CAPTURE === "1") {
    const base = fileURLToPath(
      new URL(
        "../../issues/own-unsaved-changes-dialog/evidence/vscode-phone-row-790",
        import.meta.url,
      ),
    );
    await mkdir(join(base, ".."), { recursive: true });
    await page.screenshot({ path: `${base}.png` });
    await writeFile(`${base}.html`, await page.content());
  }
  await row.getByTestId("editor-phone-switch").click();
  await expect(page.getByTestId("workspace-editor")).toHaveCount(0);
  await expect(page.getByTestId("browser-editor")).toBeVisible();
  expect(dialogs).toBe(0);
});
