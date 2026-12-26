import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { type AddressInfo, connect, createServer } from "node:net";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Route } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { workerHostPort } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import { editorFile, openEditorEntry } from "./editor-path";
import { createHostTest, expect, type Page } from "./worker-host";

// Agent HTML views (ADR 0032) against the real gateway and daemon handlers:
// the app and the per-view hosts are same-site sibling names on this worker's
// TLS listener, and the fixture exports a synthetic site through the real
// plan, export and export-read route. Same-UID synthetic evidence; it says
// nothing about separate Unix users.
const test = createHostTest(false, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_LAB:
    process.env.OH_VIEW_CAPTURE ||
    process.env.OH_VIEW_PAINT_CAPTURE ||
    process.env.OH_SLOT_CAPTURE_DIR
      ? "1"
      : "0",
});
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.oh.localhost:${port}`;
test.use({
  baseURL: app,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  viewport: { width: 1366, height: 800 },
  locale: process.env.OH_VIEW_CAPTURE_LANGUAGE || "fi-FI",
});

async function conversation(
  page: Page,
  workspace = "ordinary-dir",
  phone = false,
): Promise<string> {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  if (
    process.env.OH_VIEW_CAPTURE ||
    process.env.OH_VIEW_PAINT_CAPTURE ||
    process.env.OH_SLOT_CAPTURE_DIR
  ) {
    const state = await (await page.request.get("/api/v1/snapshot")).json();
    const workspace = state.workspaces.find(
      (w: { name: string }) => w.name === "aurinkokello",
    );
    if (process.env.OH_SLOT_CAPTURE_DIR) {
      const files = join(workspace.path, "cmd");
      await mkdir(files, { recursive: true });
      await writeFile(
        join(files, "main.go"),
        'package main\n\nfunc main() {\n\tprintln("hei")\n}\n',
      );
      await writeFile(join(files, "notes.md"), "# Notes\n");
    }
    await page.goto(`/workspaces/${workspace.workspace_id}`);
  } else {
    await page
      .getByRole(phone ? "region" : "navigation")
      .getByTestId(`workspace-${workspace}`)
      .click();
  }
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  return new URL(page.url()).searchParams.get("conversation") ?? "";
}

async function offer(
  page: Page,
  target: string,
  kind: "site" | "large" = "site",
): Promise<string> {
  const res = await page.request.get(
    `/fixture/view?target=${encodeURIComponent(target)}${kind === "large" ? "&page=large" : ""}`,
  );
  expect(res.status()).toBe(200);
  return (await res.json()).view_id;
}

for (const width of [1366, 390]) {
  test(`@panel-memory each conversation restores its own panel (${width})`, async ({
    page,
  }) => {
    const phone = width === 390;
    await page.setViewportSize({ width, height: 844 });
    const a = await conversation(page, "ordinary-dir", phone);
    const workspace = new URL(page.url()).pathname;
    await page.goto(workspace);
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(page).toHaveURL(/conversation=pi:/);
    const b = new URL(page.url()).searchParams.get("conversation") ?? "";
    expect(b).not.toBe(a);
    const viewId = await offer(page, a);
    const files = await (
      await page.request.get(
        `/fixture/files?target=${encodeURIComponent(b)}&set=types`,
      )
    ).json();
    const csv = files.offer_ids[3];
    const csvCard = page.locator(
      `[data-testid="file-offer"][data-offer-id="${csv}"]`,
    );
    const view = page.getByTestId("view-panel");
    const file = page.getByTestId("offer-panel");
    const frame = page
      .frameLocator('[data-testid="view-frame"]')
      .locator("body");
    const readView = () => expect(frame).toHaveAttribute("data-script", "yes");
    const go = async (id: string) => {
      if (phone) {
        const drawer = page.getByTestId("navigation-open");
        await drawer.click();
        await expect(drawer).toHaveAttribute("aria-expanded", "true");
      }
      await page
        .getByRole("navigation")
        .getByTestId(`agent-item-${id}`)
        .getByRole("link")
        .click();
      await expect(page).toHaveURL(new RegExp(id));
    };
    // The file card proves B rendered, not that the rail has replaced B's
    // provisional creation row. That refresh can move A under the pointer.
    // Wait for B's real row (it can be attached in the closed phone drawer).
    await expect(csvCard).toBeVisible();
    await expect(
      page
        .getByTestId(`agent-item-${b}`)
        .getByTestId("rail-not-now-conversation"),
    ).toBeAttached();
    await go(a);
    await page
      .locator(`[data-testid="view-offer"][data-view-id="${viewId}"]`)
      .getByTestId("offer-open")
      .click();
    await readView();
    if (!phone) await page.getByTestId("resize-view").press("ArrowLeft");
    const viewWidth = (await view.boundingBox())?.width;
    if (phone) await expect(page.locator(".ah-view-conversation")).toBeHidden();

    // The full-screen phone panel covers the navigation button; Back closes
    // it, and the drawer then reaches the next conversation.
    const switchTo = async (id: string) => {
      if (phone) {
        if ((await view.count()) || (await file.count())) await page.goBack();
        await expect(view).toHaveCount(0);
        await expect(file).toHaveCount(0);
        await go(id);
      } else await go(id);
      await expect(page).toHaveURL(new RegExp(id));
    };
    await switchTo(b);
    await expect(view).toHaveCount(0);
    await expect(file).toHaveCount(0);
    await csvCard.getByTestId("offer-open").click();
    await expect(file).toHaveAttribute("data-offer-id", csv);

    await switchTo(a);
    await expect(file).toHaveCount(0);
    await readView();
    expect((await view.boundingBox())?.width).toBe(viewWidth);
    await page.reload();
    await readView();
    await expect
      .poll(async () => (await view.boundingBox())?.width)
      .toBe(viewWidth);
    await switchTo(b);
    await expect(file).toHaveAttribute("data-offer-id", csv);

    // The host no longer lists the saved view, as when it has been deleted.
    // Wait for that reply before asserting the return did not open a frame.
    await page.route(
      (url) =>
        url.pathname === "/api/v1/views" &&
        url.searchParams.get("conversation_id") === a,
      (route) => route.fulfill({ json: { schema_version: 1, views: [] } }),
    );
    const read = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/views" &&
        url.searchParams.get("conversation_id") === a
      );
    });
    await switchTo(a);
    expect((await read).ok()).toBe(true);
    await expect(view).toHaveCount(0);
    await expect(file).toHaveCount(0);
    await expect(page.getByTestId("message-input")).toBeVisible();
  });

  test(`@editor-slot a conversation file replaces a view and Back restores either resident (${width})`, async ({
    page,
  }) => {
    const phone = width === 390;
    const capture = process.env.OH_SLOT_CAPTURE_DIR;
    const viewport = capture && !phone ? 1440 : width;
    await page.setViewportSize({ width: viewport, height: 844 });
    const id = await conversation(page, "git-project", phone);
    if (capture) {
      test.setTimeout(60_000);
      const session = await (await page.request.get("/auth/session")).json();
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers: {
              Origin: new URL(page.url()).origin,
              "X-Agent-Host-CSRF": session.csrf,
            },
            data: { experimental: { "explain-mode": true } },
          })
        ).ok(),
      ).toBe(true);
      await page.reload();
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    const composer = page.getByTestId("message-input");
    await composer.fill("Näytä tiedosto");
    await page.getByTestId("send").click();
    const link = page
      .getByRole("link")
      .and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]'));
    await expect(link).toBeVisible({ timeout: 20000 });
    const viewId = await offer(page, id);
    const open = page
      .getByTestId("view-offer")
      .and(page.locator(`[data-view-id="${viewId}"]`))
      .getByTestId("offer-open");
    const view = page.getByTestId("view-panel");
    const readView = () =>
      expect(
        page.frameLocator('[data-testid="view-frame"]').locator("body"),
      ).toHaveAttribute("data-script", "yes");
    const conversationLayer = page.locator(".ah-view-conversation");
    const back = page.getByTestId("slot-back");
    if (capture) {
      await pressHeaderRow(page, "explain");
      await open.press("Enter");
    } else await open.click();
    await readView();
    const viewWidth = (await view.boundingBox())?.width ?? 0;
    if (phone) {
      await expect(conversationLayer).toBeHidden();
      const showConversation = page.getByTestId("slot-conversation");
      if (capture) await showConversation.press("Enter");
      else await showConversation.click();
    }
    if (capture) await link.press("Enter");
    else await link.click();
    const editor = page.locator(".ah-editor-pane");
    const doc = page.getByTestId("editor-document");
    await expect(doc).toContainText('println("hei")');
    await expect(view).toBeHidden();
    const box = await editor.boundingBox();
    if (!box) throw new Error("Missing editor slot");
    if (phone) {
      await expect(conversationLayer).toBeHidden();
      expect(box.width).toBe(viewWidth);
    } else {
      const left = await conversationLayer.boundingBox();
      if (!left) throw new Error("Missing conversation");
      expect(left.x + left.width).toBeLessThanOrEqual(box.x + 1);
      expect(box.width).toBeGreaterThan(viewWidth);
    }
    if (capture) {
      const card = page.getByTestId("explain-card");
      const language = process.env.OH_VIEW_CAPTURE_LANGUAGE ?? "fi-FI";
      const controls = [["P19", back]] as const;
      for (const [part, control] of [
        ...controls,
        [
          "P20",
          page.getByTestId(
            phone ? "slot-conversation" : "view-show-conversation",
          ),
        ] as const,
      ]) {
        if (part === "P20" && !phone)
          await page.getByTestId("hide-conversation").press("Enter");
        await control.hover();
        await expect(card).toHaveAttribute("data-card", part);
        await snapshot(page, join(capture, `${language}-${viewport}-${part}`), {
          labOrigin: app,
        });
      }
      if (!phone)
        await page.getByTestId("view-show-conversation").press("Enter");
      await page.keyboard.press("Escape");
    }
    await doc.fill("// unsaved in the slot\n");
    await back.click();
    await readView();
    await expect(editor).toBeHidden();
    await back.click();
    await expect(doc).toContainText("unsaved in the slot");
    await expect(page.getByTestId("editor-dirty")).not.toBeEmpty();

    // Opening the card normally also replaces the editor. Returning leaves
    // the same document, ready for a file switch through the existing picker.
    if (phone) await page.getByTestId("slot-conversation").click();
    await open.click();
    await readView();
    await back.click();
    await expect(doc).toContainText("unsaved in the slot");
    await openEditorEntry(page, "cmd/notes.md");
    await expect(editorFile(page)).toHaveAttribute("data-path", "cmd/notes.md");
    await expect(doc).not.toContainText("unsaved in the slot");
  });
}

test("a conversation offer opens sandboxed in the panel, isolated from the app session", async ({
  page,
  context,
}, info) => {
  const id = await conversation(page);
  const viewId = await offer(page, id);
  const card = page.getByTestId("view-offer");
  await expect(card).toHaveAttribute("data-view-id", viewId);

  // Record every request the browser sends to a view host.
  const viewRequests: { url: string; cookie: string }[] = [];
  page.on("request", async (request) => {
    if (new URL(request.url()).hostname.startsWith("oh-view-"))
      viewRequests.push({
        url: request.url(),
        cookie: (await request.allHeaders()).cookie ?? "",
      });
  });

  const open = card.getByTestId("offer-open");
  await open.click();
  const panel = page.getByTestId("view-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading")).toBeFocused();
  const frame = page.frameLocator('[data-testid="view-frame"]');
  const body = frame.locator("body");
  // Scripts run, the export's own stylesheet and script load through the
  // view cookie, and nothing of the app is reachable from the content.
  await expect(body).toHaveAttribute("data-script", "yes");
  await expect(body).toHaveAttribute("data-style", "rgb(1, 2, 3)");
  await expect(body).toHaveAttribute("data-cookie", "denied");
  await expect(body).toHaveAttribute("data-parent", "denied");
  await expect(body).toHaveAttribute("data-storage", "denied");
  await expect(body).toHaveAttribute("data-fetch", "denied");
  await expect(body).toHaveAttribute("data-image", "loaded");

  const cookies = await context.cookies();
  const viewCookie = cookies.find((c) => c.name === "__Host-oh-view");
  const appCookie = cookies.find((c) => c.name === "__Host-agent-host");
  expect(viewCookie?.domain).toMatch(/^oh-view-[a-z2-7]{52}\.oh\.localhost$/);
  expect(viewCookie?.httpOnly && viewCookie.secure).toBe(true);
  expect(appCookie?.domain).toBe("app.oh.localhost");
  expect(viewRequests.length).toBeGreaterThan(2);
  for (const request of viewRequests) {
    expect(request.cookie).not.toContain("__Host-agent-host");
    expect(request.cookie).not.toContain("__Host-oh-editor");
  }

  await expect(
    // The agent's own content is not Habitat's markup.
    (
      await new AxeBuilder({ page })
        .include('[data-testid="view-panel"]')
        .exclude('[data-testid="view-frame"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("panel.png") });

  // A relative link goes to a sibling file inside the frame. That page is a
  // bundle that builds its code from a string at load, as production bundles
  // compiling schema validators do: without eval it would stay blank. Eval
  // adds no reach: workers stay off as before.
  await frame.locator("#bundle").click();
  await expect(body).toHaveAttribute("data-rendered", "yes");
  await expect(frame.locator("#bundle-heading")).toBeVisible();
  await expect(body).toHaveAttribute("data-wasm", "yes");
  await expect(body).toHaveAttribute("data-worker", "denied");

  // A direct open of the view's URL, and its errors, carry the sandbox too.
  const viewOrigin = new URL(viewRequests[0].url).origin;
  const direct = await context.newPage();
  for (const [path, status] of [
    ["/", 200],
    ["/missing.html", 404],
    ["/../../etc/passwd", 404],
  ] as const) {
    const response = await direct.goto(viewOrigin + path);
    expect(response?.status()).toBe(status);
    expect(response?.headers()["content-security-policy"]).toMatch(
      /^sandbox allow-scripts;/,
    );
  }
  await direct.close();

  await page.getByTestId("close-view").click();
  await expect(panel).toHaveCount(0);
  await expect(open).toBeFocused();
});

test("a view downloads as one zip and is listed with the conversation's files", async ({
  page,
}) => {
  const id = await conversation(page);
  const viewId = await offer(page, id);
  const card = page.getByTestId("view-offer");
  await expect(card).toHaveAttribute("data-view-id", viewId);
  if (!process.env.OH_VIEW_CAPTURE_LANGUAGE) {
    await expect(card).toHaveAttribute("aria-label", /^Näkymätuotos: /);
  }

  // The zip holds the export's files, read through the app's own route.
  const res = await page.request.get(`/api/v1/views/${viewId}/zip`);
  expect(res.status(), await res.text()).toBe(200);
  await card.hover();
  const download = page.waitForEvent("download");
  await card.getByTestId("offer-download").click();
  const zip = await download;
  expect(zip.suggestedFilename()).toMatch(/\.zip$/);
  const bytes = readFileSync((await zip.path()) ?? "");
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("PK\x03\x04");
  expect(bytes.includes(Buffer.from("index.html"))).toBe(true);
  expect(res.headers()["content-disposition"]).toBe("attachment");
  expect(res.headers()["content-security-policy"]).toMatch(/^sandbox;/);
  expect(
    (
      await page.request.get("/api/v1/views/vzzzzzzzzzzzzzzzzzzzzzzzzzz/zip")
    ).status(),
  ).toBe(404);

  // The conversation's chip lists the view; its row opens it beside and
  // closes it again.
  const chip = page.getByTestId("assets-chip");
  await expect(chip).toHaveAttribute("data-views", "1");
  await chip.click();
  const row = page
    .getByTestId("assets-list")
    .locator(`[data-testid="asset-entry"][data-id="${viewId}"]`);
  await row.getByTestId("asset-open").click();
  await expect(page.getByTestId("view-panel")).toBeVisible();
  await expect(card).toHaveAttribute("data-open", "true");
  await row.getByTestId("asset-open").click();
  await expect(page.getByTestId("view-panel")).toHaveCount(0);

  if (process.env.OH_VISUAL_CAPTURE) {
    // The view open beside its highlighted card, the card's corner icons
    // under the pointer, in both themes.
    const evidence = "../issues/offer-cards-and-assets-list/evidence";
    await page.setViewportSize({ width: 1440, height: 900 });
    await card.getByTestId("offer-open").click();
    await expect(page.getByTestId("view-frame")).toBeVisible();
    await card.hover();
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${evidence}/nakyma-1440-${theme}.png` });
    }
  }
});

test("a view offered again from the same folder is a newer version of one row", async ({
  page,
}) => {
  const id = await conversation(page);
  const first = await offer(page, id);
  const chip = page.getByTestId("assets-chip");
  await expect(chip).toHaveAttribute("data-views", "1");
  const second = await offer(page, id);
  await expect(
    page.locator(`[data-testid="view-offer"][data-view-id="${second}"]`),
  ).toBeVisible();

  // The conversation's own read names where each was offered from; the
  // view host's summary never does.
  const res = await page.request.get(
    `/api/v1/views?conversation_id=${encodeURIComponent(id)}`,
  );
  expect(res.status(), await res.text()).toBe(200);
  const listed = (await res.json()).views as {
    view_id: string;
    source?: string;
  }[];
  expect(listed.map((v) => v.view_id)).toEqual([second, first]);
  expect(listed[0].source).toMatch(/^\/.*\/view-fixture\/site$/);
  expect(listed[1].source).toBe(listed[0].source);
  expect(
    (await page.request.get("/api/v1/views?conversation_id=x")).status(),
  ).toBe(400);

  await chip.click();
  await expect(chip).toHaveAttribute("data-views", "1");
  const row = page
    .getByTestId("assets-list")
    .locator(`[data-testid="asset-entry"][data-id="${second}"]`);
  await expect(row.getByTestId("asset-versions")).toBeVisible();
});

test("a refused frame navigation offers recovery of the frozen view", async ({
  page,
}) => {
  const id = await conversation(page);
  await offer(page, id);
  // Anything the foreign site would serve is recorded, never shown.
  const foreign: string[] = [];
  await page.route("https://foreign.example/**", (route) => {
    foreign.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<p>foreign</p>" });
  });
  await page.getByTestId("view-offer").getByTestId("offer-open").click();
  const body = page.frameLocator('[data-testid="view-frame"]').locator("body");
  await expect(body).toHaveAttribute("data-script", "yes");
  await expect(body).toHaveAttribute("data-style", "rgb(1, 2, 3)");

  // The view's own script steers its frame away; the app page's frame-src
  // admits only the view and editor namespaces, so the browser refuses.
  const view = page.frames().find((f) => f.url().includes("oh-view-"));
  expect(view).toBeDefined();
  const refused = page.waitForEvent("console", (m) =>
    /frame-src/.test(m.text()),
  );
  await view?.evaluate(() =>
    setTimeout(() => {
      location.href = "https://foreign.example/phish";
    }),
  );
  // Chrome names only the refused origin, not the path.
  expect((await refused).text()).toContain("https://foreign.example/");
  expect(foreign).toEqual([]);
  expect(page.frames().some((f) => f.url().includes("foreign.example"))).toBe(
    false,
  );
  await expect(page.getByTestId("view-blocked")).toBeVisible();
  await expect(page.getByTestId("view-frame")).toHaveCount(0);
  await expect(page.getByTestId("reopen-view")).toBeFocused();
  if (process.env.OH_VIEW_CAPTURE) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await pressHeaderRow(page, "explain");
      await page.setViewportSize({ width, height: 900 });
      await page.mouse.move(0, 0);
      await page.getByTestId("reopen-view").hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "V44",
      );
      await expect(page.getByTestId("explain-card")).toBeInViewport();
      await snapshot(
        page,
        join(
          process.env.OH_VIEW_CAPTURE,
          `${process.env.OH_VIEW_CAPTURE_LANGUAGE || "fi-FI"}-${width}`,
        ),
        { labOrigin: new URL(page.url()).origin },
      );
      await page.getByTestId("explain-stop").click();
    }
  }
  // Recovery also works after the gateway loses its in-memory view session.
  await page.context().clearCookies({ name: "__Host-oh-view" });
  await page.getByTestId("reopen-view").click();
  await expect(body).toHaveAttribute("data-script", "yes");
  await expect(body).toHaveAttribute("data-style", "rgb(1, 2, 3)");
  expect(foreign).toEqual([]);
});

// Frames by URL are view-frames.spec.ts, which also runs in other engines.
test("srcdoc frames work inside a view", async ({ page }) => {
  const id = await conversation(page);
  await offer(page, id);
  await page.getByTestId("view-offer").getByTestId("offer-open").click();
  const body = page.frameLocator('[data-testid="view-frame"]').locator("body");
  await expect(body).toHaveAttribute("data-script", "yes");
  const view = page.frames().find((f) => f.url().includes("oh-view-"));
  // A srcdoc frame is not a fetch, keeps its own width for media queries and
  // leaves the view standing.
  await view?.evaluate(() => {
    location.href = "srcdoc.html";
  });
  await expect(body).toHaveAttribute("data-inner", "rgb(4, 5, 6)");
  // Past the panel's 3 s answer window, so a refusal would have shown.
  await page.waitForTimeout(3500);
  await expect(page.getByTestId("view-frame")).toBeVisible();
});

test("the own tab frames the view on the app's page, with no opener", async ({
  page,
  context,
}) => {
  const id = await conversation(page);
  await offer(page, id);
  const card = page.getByTestId("view-offer");
  await expect(card).toBeVisible();

  const opened = context.waitForEvent("page");
  await card.hover();
  await card.getByTestId("offer-open-tab").click();
  const tab = await opened;
  // The tab's top-level page stays the app's: a sandboxed view as the
  // top-level document loses its view cookie in browsers that block
  // third-party cookies, so its stylesheet and script would not load.
  // The launcher reserved the view's one address and replaced itself with
  // it: the tab is at the stable address even though sharing is off here.
  await expect(tab).toHaveURL(
    new RegExp(`^${app.replaceAll(".", "\\.")}/n/[A-Za-z0-9_-]{43}$`),
  );
  const frame = tab.getByTestId("view-frame");
  await expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  const body = tab.frameLocator('[data-testid="view-frame"]').locator("body");
  await expect(body).toHaveAttribute("data-script", "yes");
  await expect(body).toHaveAttribute("data-style", "rgb(1, 2, 3)");
  await expect(body).toHaveAttribute("data-image", "loaded");
  await expect(body).toHaveAttribute("data-parent", "denied");
  expect(
    tab
      .frames()
      .some((f) =>
        /^https:\/\/oh-view-[a-z2-7]{52}\.oh\.localhost\/index\.html#ah-theme=light$/.test(
          f.url(),
        ),
      ),
  ).toBe(true);
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await expect(tab).toHaveTitle("Synteettinen näkymä");
  await expect(card).toHaveAttribute("data-state", "tab_requested");

  // A reload mints a fresh hand-off rather than replaying a spent one.
  await tab.reload();
  await expect(body).toHaveAttribute("data-style", "rgb(1, 2, 3)");
  await tab.close();
});

// The device stays light without media emulation, which would also force
// the frame's media query and hide what Habitat passes on: Yö shows that the
// view follows Habitat rather than the device, and Järjestelmä that it
// follows the device when Habitat does.
test.describe("view theme", () => {
  test.use({ colorScheme: null });
  for (const [choice, theme] of [
    ["dark", "dark"],
    ["system", "light"],
  ] as const) {
    test(`a view opens in Habitat's theme (${choice}) in the panel and its own tab`, async ({
      page,
      context,
    }) => {
      await context.addInitScript((choice) => {
        if (!location.hostname.startsWith("app.")) return;
        if (choice === "system") localStorage.removeItem("nah:theme");
        else localStorage.setItem("nah:theme", choice);
      }, choice);
      const id = await conversation(page);
      await offer(page, id);
      const card = page.getByTestId("view-offer");
      await card.getByTestId("offer-open").click();
      const body = page
        .frameLocator('[data-testid="view-frame"]')
        .locator("body");
      await expect(body).toHaveAttribute("data-script", "yes");
      await expect(body).toHaveAttribute("data-scheme", theme);
      await expect(body).toHaveAttribute(
        "data-theme-hint",
        `#ah-theme=${theme}`,
      );

      const opened = context.waitForEvent("page");
      await card.hover();
      await card.getByTestId("offer-open-tab").click();
      const tab = await opened;
      const tabBody = tab
        .frameLocator('[data-testid="view-frame"]')
        .locator("body");
      await expect(tabBody).toHaveAttribute("data-script", "yes");
      await expect(tabBody).toHaveAttribute("data-scheme", theme);
      await expect(tabBody).toHaveAttribute(
        "data-theme-hint",
        `#ah-theme=${theme}`,
      );
      await tab.close();
    });
  }
});

test.describe("view opening paint", () => {
  // Keep the OS light; the dark case must follow the app preference instead.
  test.use({ colorScheme: null });
  for (const theme of ["dark", "light"] as const) {
    test(`a delayed large view paints ${theme} in the panel and new tab`, async ({
      page,
      context,
    }) => {
      await context.addInitScript((theme) => {
        if (location.hostname.startsWith("app."))
          localStorage.setItem("nah:theme", theme);
      }, theme);
      const id = await conversation(page);
      test.setTimeout(60_000);
      await offer(page, id, "large");
      const card = page.getByTestId("view-offer");
      const handoff = /https:\/\/oh-view-.*\/_open-habitat\/handoff/;
      const checkFrame = async (
        surface: "panel" | "tab",
        open: () => Promise<Page>,
      ) => {
        let release = () => {};
        let pending = false;
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        // Leave interception registered while Chromium hands the navigation
        // to the cross-origin frame; removing it on the first hit can stall it.
        const hold = async (route: Route) => {
          pending = true;
          await gate;
          await route.continue();
        };
        await context.route(handoff, hold);
        const target = await open();
        const frame = target.getByTestId("view-frame");
        try {
          await expect(frame).toBeVisible();
          await expect
            .poll(() => pending, { message: `${surface} handoff held` })
            .toBe(true);
          await expect(target.locator("html")).toHaveAttribute(
            "data-theme",
            theme,
          );
          // Sample the composited pixels, not just the iframe element's CSS:
          // the browser can paint the empty child canvas over that element.
          const box = await frame.boundingBox();
          if (!box) throw new Error("view frame has no bounds");
          const png = await target.screenshot({
            clip: {
              x: Math.floor(box.x + box.width / 2),
              y: Math.floor(box.y + box.height / 2),
              width: 1,
              height: 1,
            },
          });
          const pixel = await target.evaluate(async (png) => {
            const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
            const image = await createImageBitmap(
              new Blob([bytes], { type: "image/png" }),
            );
            const canvas = new OffscreenCanvas(1, 1);
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("no canvas context");
            ctx.drawImage(image, 0, 0);
            return [...ctx.getImageData(0, 0, 1, 1).data];
          }, png.toString("base64"));
          // The underlying surface should be the app canvas, not browser white.
          const background = await target
            .locator("body")
            .evaluate((body) =>
              getComputedStyle(body).backgroundColor.match(/\d+/g)?.map(Number),
            );
          expect(pixel).toEqual([...(background ?? []), 255]);
          const capture = process.env.OH_VIEW_PAINT_CAPTURE;
          if (capture) {
            await snapshot(target, join(capture, `${theme}-${surface}`), {
              labOrigin: app,
            });
          }
        } finally {
          release();
        }
        await target.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === "/offline.html" &&
            response.ok(),
        );
        const child = frame.contentFrame();
        await expect(child.locator("#large-heading")).toBeVisible();
        await expect(child.locator("html")).toHaveCSS(
          "color-scheme",
          /^(light dark|dark|light)$/,
        );
        await context.unroute(handoff, hold);
        return target;
      };
      await checkFrame("panel", async () => {
        await card.getByTestId("offer-open").click();
        return page;
      });
      const tab = await checkFrame("tab", async () => {
        const opened = context.waitForEvent("page");
        await card.hover();
        await card.getByTestId("offer-open-tab").click();
        return opened;
      });
      await tab.close();
    });
  }
});

test("a several-megabyte single-file view renders over a connection that stalls", async ({
  playwright,
}) => {
  test.setTimeout(120_000);
  // A real network does not take a large view as fast as loopback does: the
  // browser's reading pauses, and the relay from the daemon waits with it.
  // This relay stands between the browser and the view hosts and stops
  // passing the view host's bytes for longer than the daemon socket's
  // per-response deadline once in each burst, after its first quarter
  // megabyte. Loopback's buffers would otherwise absorb the whole file.
  const proxy = createServer((client) => {
    const upstream = connect(port, "127.0.0.1");
    client.pipe(upstream);
    let burst = 0;
    let stalled = false;
    let last = 0;
    upstream.on("data", (chunk) => {
      if (Date.now() - last > 1000) {
        burst = 0;
        stalled = false;
      }
      burst += chunk.length;
      client.write(chunk);
      if (!stalled && burst > 256_000) {
        stalled = true;
        upstream.pause();
        setTimeout(() => {
          last = Date.now();
          upstream.resume();
        }, 7000);
      }
      last = Date.now();
    });
    upstream.on("end", () => client.end());
    upstream.on("error", () => client.destroy());
    client.on("error", () => upstream.destroy());
  });
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const relay = (proxy.address() as AddressInfo).port;
  const browser = await playwright.chromium.launch({
    args: [
      `--host-resolver-rules=MAP app.oh.localhost:443 127.0.0.1:${port}, MAP *.oh.localhost:443 127.0.0.1:${relay}`,
    ],
  });
  try {
    const context = await browser.newContext({
      baseURL: app,
      ignoreHTTPSErrors: true,
      viewport: { width: 1366, height: 800 },
      locale: "fi-FI",
    });
    const page = await context.newPage();
    const id = await conversation(page);
    await offer(page, id, "large");
    const card = page.getByTestId("view-offer");
    await card.getByTestId("offer-open").click();
    // The page's one script renders it only once the whole document has
    // arrived; a document cut short would leave the frame blank.
    const body = page
      .frameLocator('[data-testid="view-frame"]')
      .locator("body");
    await expect(body).toHaveAttribute("data-rendered", "6291456", {
      timeout: 30_000,
    });
    await expect(
      page.frameLocator('[data-testid="view-frame"]').locator("#large-heading"),
    ).toBeVisible();
    await page.getByTestId("close-view").click();

    const opened = context.waitForEvent("page");
    await card.hover();
    await card.getByTestId("offer-open-tab").click();
    const tab = await opened;
    await expect(
      tab.frameLocator('[data-testid="view-frame"]').locator("body"),
    ).toHaveAttribute("data-rendered", "6291456", { timeout: 30_000 });
  } finally {
    await browser.close();
    proxy.close();
  }
});

test("an offered HTML file of several megabytes opens as its page in the view sandbox", async ({
  page,
  context,
}) => {
  const id = await conversation(page);
  const files = await page.request.get(
    `/fixture/files?target=${encodeURIComponent(id)}&set=page`,
  );
  expect(files.status()).toBe(200);
  const [html] = (await files.json()).offer_ids as string[];
  const card = (page: Page, offerId: string) =>
    page.locator(`[data-testid="file-offer"][data-offer-id="${offerId}"]`);
  await expect(card(page, html)).toHaveAttribute("data-state", "ready");
  const viewRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname.startsWith("oh-view-"))
      viewRequests.push(request.url());
  });
  const pageDocument = page
    .waitForResponse((r) =>
      /^https:\/\/oh-view-.*\/prototyyppi\.html$/.test(r.url()),
    )
    .then((r) => r.headers()["content-security-policy"]);
  await card(page, html).getByTestId("offer-open").click();
  const panel = page.getByTestId("offer-panel");
  await expect(panel).toHaveAttribute("data-offer-id", html);
  await expect(
    panel.getByText("Sisältö on erillään Habitatista eikä pääse verkkoon.", {
      exact: true,
    }),
  ).toHaveCount(0);
  // The page, not its facts: the whole multi-megabyte document arrived and
  // its one module script ran, in the view's sandboxed frame.
  const frame = panel.frameLocator('[data-testid="view-frame"]');
  await expect(frame.locator("#page-heading")).toHaveText("Prototyyppi", {
    timeout: 30_000,
  });
  const body = frame.locator("body");
  await expect(body).toHaveAttribute("data-rendered", String((16 * 384) << 10));
  // The view host's policy: no reach into the app, no cookie, no network.
  await expect(body).toHaveAttribute("data-top", "blocked");
  await expect(body).toHaveAttribute("data-cookie", "blocked");
  await expect(body).toHaveAttribute("data-network", "blocked");
  await expect(panel.getByTestId("view-frame")).toHaveAttribute(
    "sandbox",
    "allow-scripts",
  );
  // It is served from the offer's own view host, never the app's origin.
  expect(viewRequests.length).toBeGreaterThan(0);
  const pageFrame = page.frames().find((f) => f.url().includes("oh-view-"));
  expect(pageFrame?.url()).toMatch(
    /^https:\/\/oh-view-[a-z2-7]{52}\.[^/]+\/prototyyppi\.html#ah-theme=light$/,
  );
  const csp = await pageDocument;
  expect(csp).toMatch(/^sandbox allow-scripts;.*connect-src 'none'/);

  // The source and the file's facts are one press away; the download is
  // the frozen file under its own name, as before.
  await panel.getByTestId("segment-source").click();
  const source = panel.getByTestId("offer-page-source");
  await expect(source.getByTestId("attachment-size")).toHaveAttribute(
    "data-bytes",
    /^[0-9]{7}$/,
  );
  await expect(panel.getByTestId("view-frame")).toHaveCount(0);
  await expect(panel.getByTestId("offer-download")).toHaveAttribute(
    "download",
    "prototyyppi.html",
  );
  const download = await page.request.get(
    `/api/v1/file-offers/${html}/download/prototyyppi.html`,
  );
  expect(download.headers()["content-type"]).toBe("application/octet-stream");
  expect(download.headers()["content-disposition"]).toMatch(/^attachment;/);
  await panel.getByTestId("segment-page").click();
  await expect(frame.locator("#page-heading")).toHaveText("Prototyyppi", {
    timeout: 30_000,
  });
  const axe = await new AxeBuilder({ page })
    .include('[data-testid="offer-panel"]')
    .exclude('[data-testid="view-frame"]')
    .analyze();
  expect(axe.violations).toEqual([]);

  // Its own tab shows the page the same way.
  const opened = context.waitForEvent("page");
  await panel.getByTestId("offer-open-tab").click();
  const tab = await opened;
  await expect(
    tab.frameLocator('[data-testid="view-frame"]').locator("#page-heading"),
  ).toHaveText("Prototyyppi", { timeout: 30_000 });
  await tab.close();
});
