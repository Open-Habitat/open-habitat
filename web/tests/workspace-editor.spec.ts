import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { openHeaderPanel } from "./conversation-view";
import { createHostTest, expect, type Page } from "./worker-host";

// The workspace editor (Rinnakkain) against the real gateway and daemon
// handlers, with the app and the editor on two same-site host names and a
// stand-in code-server (test/browser-host/editor.go) behind the daemon relay.
// Real code-server and the other engines are exercised separately; see the
// issue's result.
const test = createHostTest(false, { BROWSER_HOST_EDITOR: "1" });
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
  phone = false,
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
  await page
    .getByRole(phone ? "region" : "navigation")
    .filter(phone ? { has: page.getByTestId("workspace-git-project") } : {})
    .getByRole("link")
    .and(page.getByTestId("workspace-git-project"))
    .click();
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

test("@native-editor-tree code-server Explorer observes external file changes through the editor relay", async ({
  page,
}) => {
  test.skip(
    !process.env.BROWSER_HOST_CODE_SERVER,
    "Requires an explicitly selected native code-server",
  );
  await conversationWithFileLink(page);
  await page.getByTestId("toggle-editor").click();
  const frame = editorFrame(page);
  const trust = frame.getByRole("button", { name: /Yes, I trust/ });
  // Native VS Code owns these controls, not Habitat's translated catalog.
  await expect(
    frame.getByRole("treeitem", { name: "cmd", exact: true }).or(trust).first(),
  ).toBeVisible({ timeout: 20000 });
  if (await trust.isVisible()) await trust.click();
  await expect(
    frame.getByRole("treeitem", { name: "cmd", exact: true }),
  ).toBeVisible();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "git-project",
  ).path;
  const entry = (name: string) =>
    frame.getByRole("treeitem", { name, exact: true });
  await writeFile(join(root, "agent-created.txt"), "external writer\n");
  await expect(entry("agent-created.txt")).toBeVisible({ timeout: 10000 });
  await rename(
    join(root, "agent-created.txt"),
    join(root, "agent-renamed.txt"),
  );
  await expect(entry("agent-renamed.txt")).toBeVisible();
  await expect(entry("agent-created.txt")).toHaveCount(0);
  await unlink(join(root, "agent-renamed.txt"));
  await expect(entry("agent-renamed.txt")).toHaveCount(0);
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
  const trust = frame.getByRole("button", { name: /Yes, I trust/ });
  const file = frame.getByRole("treeitem", {
    name: "cache-probe.md",
    exact: true,
  });
  await expect(file.or(trust).first()).toBeVisible({ timeout: 30000 });
  if (await trust.isVisible()) await trust.click();
  await file.dblclick();
  const input = frame.locator(".monaco-editor textarea").first();
  await expect(input).toBeVisible();
  await input.focus();
  await input.press("Control+Shift+v");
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
  await page.reload();
  await page.getByTestId("toggle-editor").click();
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
    .locator("#ah-editor-conversation")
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
  // reach; the column defaults to 440 px on a laptop.
  const rail = page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"));
  await expect(rail).toBeVisible();
  await expect(rail).toHaveClass(/\bah-rail-collapsed\b/);
  expect(await columnWidth(page)).toBe(440);
  // All compact-rail targets share a square hit area and centred contents,
  // even though Home is a link and the account content is an avatar.
  const targets = [
    rail.getByTestId("navigation-open"),
    rail.getByTestId("home-link"),
    rail.getByTestId("rail-all-workspaces"),
    rail.locator("[data-account-controls] button").first(),
  ];
  const boxes = [];
  const iconSizes = [];
  for (const target of targets) {
    const geometry = await target.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const content = element.querySelector(".ah-account-avatar, svg");
      if (!content) throw new Error("Rail target has no icon or avatar");
      const inner = content.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        dx: inner.x + inner.width / 2 - (box.x + box.width / 2),
        dy: inner.y + inner.height / 2 - (box.y + box.height / 2),
        icon: content.tagName.toLowerCase() === "svg" ? inner.width : null,
      };
    });
    expect(geometry.width).toBe(geometry.height);
    expect(Math.abs(geometry.dx)).toBeLessThanOrEqual(1);
    expect(Math.abs(geometry.dy)).toBeLessThanOrEqual(1);
    boxes.push(geometry.width);
    if (geometry.icon !== null) iconSizes.push(geometry.icon);
  }
  expect(new Set(boxes).size).toBe(1);
  expect(new Set(iconSizes).size).toBe(1);
  // The app's own controls around the editor; VS Code's frame is its own.
  expect(
    (await new AxeBuilder({ page }).exclude("iframe").analyze()).violations,
  ).toEqual([]);
  const divider = page
    .getByRole("separator")
    .and(page.getByTestId("resize-editor"));
  await divider.focus();
  await page.keyboard.press("ArrowLeft");
  expect(await columnWidth(page)).toBe(472);
  // A drag over the frame still reaches the divider.
  const box = await divider.boundingBox();
  if (!box) throw new Error("divider not laid out");
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(x - 80, box.y + 200, { steps: 4 });
  await page.mouse.move(x - 100, box.y + 220, { steps: 4 });
  await page.mouse.up();
  expect(await columnWidth(page)).toBe(572);
  // Enter hides the conversation into a strip; the strip brings it back.
  await divider.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#ah-editor-conversation")).toBeHidden();
  const strip = page
    .getByRole("button")
    .and(page.getByTestId("show-conversation"));
  await expect(strip).toBeVisible();
  await strip.click();
  await expect(
    page.getByRole("textbox").and(page.getByTestId("message-input")),
  ).toBeFocused();
  // The width is this browser's preference and survives a reload.
  await page.reload();
  await page
    .locator(".ah-agent-header")
    .getByRole("button")
    .and(page.getByTestId("toggle-editor"))
    .click();
  expect(await columnWidth(page)).toBe(572);
  await page.getByRole("button").and(page.getByTestId("toggle-editor")).click();
  // Closing the editor returns the rail to the person's own, wide choice.
  await expect(rail).toBeVisible();
  await expect(rail).not.toHaveClass(/\bah-rail-collapsed\b/);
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
    page.getByRole("button").and(page.getByTestId("show-conversation")),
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
      const conversation = await page
        .locator("#ah-editor-conversation")
        .boundingBox();
      if (!editor || !conversation) throw new Error("Panes missing");
      if (width === 390)
        expect(editor.y + editor.height).toBeLessThanOrEqual(
          conversation.y + 1,
        );
      else
        expect(editor.x + editor.width).toBeLessThanOrEqual(conversation.x + 1);
      const size = local
        .getByRole("button")
        .and(page.getByTestId("hide-conversation"));
      await size.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#ah-editor-conversation")).toBeHidden();
      await expect(size).toBeVisible();
      await expect(local.getByTestId("close-editor")).toBeVisible();
      await expect(size).toHaveAttribute("aria-pressed", "true");
      expect(
        (await new AxeBuilder({ page }).exclude("iframe").analyze()).violations,
      ).toEqual([]);
      await page.keyboard.press("Enter");
      await expect(composer).toBeFocused();
      await expect(composer).toHaveValue(draft);
      await size.click();
      await page
        .getByRole("button")
        .and(page.getByTestId("show-conversation"))
        .click();
      await expect(composer).toBeFocused();
      await expect(composer).toHaveValue(draft);
      // Close directly from full-window, then reopen the same editor frame.
      await size.click();
      const frame =
        width === 390
          ? null
          : await page.getByTestId("workspace-editor").elementHandle();
      await local.getByTestId("close-editor").click();
      await expect(composer).toBeFocused();
      await expect(composer).toHaveValue(draft);
      await openHeaderPanel(page, "toggle-editor");
      await expect(page.locator("#ah-editor-conversation")).toBeVisible();
      if (width !== 390)
        expect(
          await frame?.evaluate(
            (el) =>
              el === document.querySelector('[data-testid="workspace-editor"]'),
          ),
        ).toBe(true);
      await expect(composer).toHaveValue(draft);
      await composer.scrollIntoViewIfNeeded();
      await expect(page.getByTestId("send")).toBeInViewport();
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
        await expect(helpTrigger).toHaveAttribute(
          "aria-describedby",
          (await tip.getAttribute("id")) ?? "missing-tooltip-id",
        );
        expect(
          (await new AxeBuilder({ page }).exclude("iframe").analyze())
            .violations,
        ).toEqual([]);
        await page.keyboard.press("Escape");
        await expect(tip).toHaveCount(0);
        await page.mouse.move(0, 0);
        await local.getByTestId("hide-conversation").focus();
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
