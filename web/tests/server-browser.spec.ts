import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { hostOrigin } from "../test-ports.mjs";
import { openHeaderPanel } from "./conversation-view";
import {
  createHostTest,
  expect,
  type Locator,
  type Page,
  test,
} from "./worker-host";
import { openFold, workspaceId } from "./workspaces";

// The person's server browser (experimental) through the real gateway and
// the real daemon routes and viewer relay. The browser host is the synthetic
// host's stand-in (test/browser-host/browser.go): its control socket answers
// from fixture state and its VNC socket is a tiny RFB server that counts the
// input it receives, so a look and control can be told apart. The real host
// with Xvnc and Chrome is proven in the Go tests and by installed-host verification.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
  reducedMotion: "reduce",
});

test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

async function signIn(page: Page, on: boolean) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  // Exercise old saved off choices without opting ordinary cases in.
  if (!on) {
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers: {
            Origin: new URL(page.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data: { experimental: { "remote-browser": false } },
        })
      ).ok(),
    ).toBe(true);
  }
  await page.reload();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  return session.csrf as string;
}

async function fixture(page: Page, query: string) {
  const res = await page.request.get(`/fixture/browser?${query}`);
  expect(res.status()).toBeLessThan(300);
  return res;
}

async function input(page: Page) {
  return (await (await fixture(page, "input=1")).json()) as {
    pointer_events: number;
    key_events: number;
    /** Key presses in order, as X keysyms. */
    keysyms: number[];
    /** Text the viewer put on the remote clipboard, in order. */
    cuts: string[];
    /** Windows the viewer asked the host to close. */
    closed: string[];
  };
}

// X keysyms (keysymdef.h), an external contract.
const XK_v = 0x76;
const XK_c = 0x63;
const XK_x = 0x78;
const XK_Control_L = 0xffe3;

/** Opens the running browser's live view from the rail, connected. */
async function openView(page: Page) {
  await button(page, "place-browser").click();
  const viewer = page.getByTestId("browser-viewer");
  await expect(viewer).toHaveAttribute("data-phase", "connected", {
    timeout: 20000,
  });
  await expect
    .poll(
      async () => (await viewer.locator("canvas").boundingBox())?.width ?? 0,
    )
    .toBeGreaterThan(0);
  return viewer;
}

const button = (page: Page, id: string) =>
  page.getByRole("button").and(page.getByTestId(id));

/** Chooses an item of the bar's ⋯ menu. */
async function menu(page: Page, id: string) {
  await button(page, "browser-more").click();
  await page.getByRole("menuitem").and(page.getByTestId(id)).click();
}

/** The person takes control from ⋯, as a keyboard user would. */
async function takeFromMenu(page: Page) {
  await menu(page, "browser-menu-take");
  await expect(page.getByTestId("browser-view")).toHaveAttribute(
    "data-mode",
    "control",
  );
}

for (const width of [1280, 390]) {
  test(`@server-browser Sana separates an unconfirmed stop from a lost viewer at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.addInitScript(() => {
      window.WebSocket = new Proxy(window.WebSocket, {
        construct(target, args: [string | URL, string | string[] | undefined]) {
          const socket = new target(...args);
          if (String(args[0]).endsWith("/api/v1/browser/view"))
            window.addEventListener(
              "test-drop-browser-view",
              () => socket.close(),
              { once: true },
            );
          return socket;
        },
      });
    });
    await signIn(page, true);
    await openView(page);
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => {
      window.dispatchEvent(new Event("test-drop-browser-view"));
    });
    const retry = button(page, "browser-viewer-retry");
    const lost = page
      .locator("[data-service-status=waiting]")
      .filter({ has: retry });
    await expect(lost).toContainText("Odottaa sinua");
    await expect(lost).toContainText(
      "Katseluyhteys palvelinselaimeen katkesi.",
    );
    await page
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(() => navigator.clipboard.writeText("example"));
    const before = await input(page);
    await menu(page, "browser-menu-paste");
    const notice = page.getByTestId("browser-toast");
    await expect(notice).toHaveAttribute("data-service-status", "info");
    await expect(notice).toContainText("Mitään ei lähetetty");
    expect((await notice.boundingBox())?.width).toBeGreaterThan(200);
    expect(await input(page)).toEqual(before);
    await retry.click();
    await expect(page.getByTestId("browser-viewer")).toHaveAttribute(
      "data-phase",
      "connected",
      { timeout: 20000 },
    );
    await expect(lost).toHaveCount(0);

    let stops = 0;
    await page.route("**/api/v1/browser/stop", (route) => {
      stops++;
      return route.abort();
    });
    await menu(page, "browser-stop");
    const error = page.getByTestId("browser-error");
    await expect(error).toHaveAttribute("data-service-status", "uncertain");
    await expect(error).toContainText(
      "Selaimen sulkemista ei voitu vahvistaa.",
    );
    await expect(error.getByRole("button")).toHaveCount(0);
    await expect(page.getByTestId("browser-viewer")).toHaveAttribute(
      "data-phase",
      "connected",
    );
    expect(stops).toBe(1);
  });
}

test("@server-browser is available despite a retired off choice", async ({
  page,
}) => {
  await signIn(page, false);
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
  await expect(page.getByTestId("place-browser")).toBeVisible();
});

test("@server-browser explains unavailable Chrome and notices it added without a reload", async ({
  page,
}) => {
  await fixture(page, "installed=off");
  await signIn(page, true);
  const row = button(page, "place-browser");
  await expect(row).toHaveAttribute("data-state", "unavailable");
  let starts = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/browser/start") starts++;
  });
  await row.click();
  const panel = page.getByTestId("browser-panel-unavailable");
  await expect(panel).toContainText(
    "Tällä palvelimella ei ole käyttövalmista selainta",
  );
  await expect(panel).toContainText(
    "Palvelimen ylläpitäjä voi asentaa tai korjata selaimen",
  );
  await expect(panel).not.toContainText("host browser install");
  expect(starts).toBe(0);
  await button(page, "browser-close").click();
  await button(page, "account-menu-trigger").click();
  await page.getByTestId("menu-settings").click();
  const setting = page.getByTestId("browser-settings-unavailable");
  await expect(setting).toContainText(
    "Palvelimen ylläpitäjä voi asentaa tai korjata selaimen",
  );
  await expect(setting).not.toContainText("host browser install");
  await fixture(page, "installed=on");
  await expect(setting).toHaveCount(0, { timeout: 15000 });
});

test("@server-browser explains a Chrome preflight refusal even when the status said stopped", async ({
  page,
}) => {
  await page.route("**/api/v1/browser", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        state: "stopped",
        survives_restart: false,
        agent_connected: false,
        windows: [],
      },
    }),
  );
  await page.route("**/api/v1/browser/start", (route) =>
    route.fulfill({
      status: 404,
      json: { error: { code: "browser_unavailable" } },
    }),
  );
  await signIn(page, true);
  const row = button(page, "place-browser");
  await expect(row).toHaveAttribute("data-state", "stopped");
  await row.click();
  await expect(page.getByTestId("browser-panel-unavailable")).toBeVisible();
  await button(page, "browser-close").click();
  await button(page, "account-menu-trigger").click();
  await page.getByTestId("menu-settings").click();
  await expect(page.getByTestId("browser-settings-unavailable")).toBeVisible();
});

test("@server-browser opens in the right panel; looking sends no input, a click takes control and widens it, Valmis gives it back and closes", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  const csrf = await signIn(page, true);
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": csrf,
        },
        data: { experimental: { "explain-mode": true } },
      })
    ).ok(),
  ).toBeTruthy();
  await page.reload();
  await page.getByTestId("account-menu-trigger").click();
  await page.getByTestId("menu-explain").click();
  const row = button(page, "place-browser");
  await expect(row).toHaveAttribute("data-state", "stopped");
  await row.click();
  const view = page.getByTestId("browser-view");
  await expect(view).toHaveAttribute("data-mode", "view");
  // The panel is ViewSplit's, beside the page; looking does not widen it.
  const split = page.locator(".ah-view-split");
  await expect(split).toHaveClass(/ah-view-open/);
  await expect(split).not.toHaveClass(/ah-view-expanded/);
  const viewer = page.getByTestId("browser-viewer");
  await expect(viewer).toHaveAttribute("data-phase", "connected", {
    timeout: 20000,
  });
  // The first picture sizes noVNC's canvas a moment after it connects.
  await expect
    .poll(
      async () => (await viewer.locator("canvas").boundingBox())?.width ?? 0,
    )
    .toBeGreaterThan(0);
  await expect(row).not.toHaveAttribute("data-state", "stopped");
  // Habitat's bar: Oma selain, the turn, ⋯ and ×. Nothing about tabs and no
  // Ota ohjaus button.
  const bar = page.getByTestId("browser-bar");
  await expect(bar.getByTestId("browser-bar-title")).toHaveText("Oma selain");
  await expect(bar.getByTestId("browser-turn")).toHaveText("Agentti ohjaa");
  await expect(bar.getByRole("button")).toHaveCount(2);
  await expect(button(page, "browser-more")).toBeVisible();
  await expect(button(page, "browser-close")).toBeVisible();
  await expect(page.getByTestId("browser-window-list")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("panel-view.png") });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-view"]')
        .analyze()
    ).violations,
  ).toEqual([]);

  // Explain mode lets the look open, but holds control changes: a click
  // on the picture is explained instead of taking control.
  await viewer.locator("canvas").click({ position: { x: 60, y: 60 } });
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "B04",
  );
  await expect(page.locator(".ah-explain-toast")).toBeVisible();
  await expect(view).toHaveAttribute("data-mode", "view");
  // Escape ends the explain mode; the view stays.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("explain-card")).toHaveCount(0);
  await expect(viewer).toHaveAttribute("data-phase", "connected");

  const canvas = viewer.locator("canvas");
  // A look is view-only: moving over the picture reaches nothing.
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + 20, box.y + 20);
  // The RFB server counts what arrives; give the relay time to deliver.
  await page.waitForTimeout(500);
  expect(await input(page)).toMatchObject({ pointer_events: 0, key_events: 0 });
  const frame = page.getByTestId("browser-frame");
  await expect(frame).toHaveAttribute("data-control", "agent");

  // The agent is idle: one click takes control, reaches the page and widens
  // the panel over the conversation, which stays one press away.
  await canvas.click({ position: { x: 40, y: 40 } });
  await expect(view).toHaveAttribute("data-mode", "control");
  await expect(frame).toHaveAttribute("data-control", "person");
  await expect(split).toHaveClass(/ah-view-expanded/);
  await expect(page.getByTestId("view-show-conversation")).toBeVisible();
  await expect(bar.getByTestId("browser-turn")).toHaveText("Sinä ohjaat");
  await expect(button(page, "browser-close")).toHaveCount(0);
  await expect
    .poll(async () => (await input(page)).pointer_events)
    .toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath("panel-control.png") });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-view"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  // The strip narrows it back beside the conversation.
  await page.getByTestId("view-show-conversation").click();
  await expect(split).not.toHaveClass(/ah-view-expanded/);

  // ⋯ › Anna agentille ja jatka katsomista: the view stays, the remote
  // clipboard is emptied on the way.
  await menu(page, "browser-menu-give-keep");
  await expect(view).toHaveAttribute("data-mode", "view");
  expect((await input(page)).cuts.at(-1)).toBe("");

  // The agent is mid-step: a click only asks, and reaches nothing.
  await fixture(page, "agent=on");
  const before = await input(page);
  await expect(frame).toHaveAttribute("data-agent", "busy");
  await expect(bar.getByTestId("browser-turn")).toHaveText("Agentti toimii");
  await canvas.click({ position: { x: 80, y: 80 } });
  await expect(page.getByTestId("browser-mid-step")).toBeVisible();
  await expect(view).toHaveAttribute("data-mode", "view");
  expect((await input(page)).pointer_events).toBe(before.pointer_events);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-view"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  // Escape answers the question, not the view.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("browser-mid-step")).toHaveCount(0);
  await expect(view).toBeVisible();
  // "Take when it's done" waits for the operation to end.
  await canvas.click({ position: { x: 80, y: 80 } });
  await button(page, "browser-take-after").click();
  await expect(frame).toHaveAttribute("data-waiting", "true");
  await expect(button(page, "browser-cancel-wait")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(view).toHaveAttribute("data-mode", "view");
  await fixture(page, "agent=off");
  await expect(view).toHaveAttribute("data-mode", "control");
  expect((await input(page)).pointer_events).toBe(before.pointer_events);
  await expect(frame).toHaveAttribute("data-agent", "idle");
  await menu(page, "browser-menu-give-keep");
  await expect(view).toHaveAttribute("data-mode", "view");

  // Mid-step again, "Take control now" takes it at once.
  await fixture(page, "agent=on");
  await expect(frame).toHaveAttribute("data-agent", "busy");
  await canvas.click({ position: { x: 80, y: 80 } });
  await button(page, "browser-take-now").click();
  await expect(view).toHaveAttribute("data-mode", "control");
  await fixture(page, "agent=off");

  // Valmis gives the browser back, empties the remote clipboard and closes
  // the view; Habitat says so where the view was.
  const cutsBefore = (await input(page)).cuts.length;
  await button(page, "browser-done").click();
  await expect(view).toHaveCount(0);
  await expect(split).not.toHaveClass(/ah-view-open/);
  expect((await input(page)).cuts.slice(cutsBefore)).toEqual([""]);
  await expect(page.getByTestId("browser-app-toast")).toHaveText(
    "Agentti jatkaa.",
  );
  await expect(row).toHaveAttribute("data-state", "idle");

  // × while the agent drives only closes.
  await row.click();
  await expect(view).toHaveAttribute("data-mode", "view");
  await button(page, "browser-close").click();
  await expect(view).toHaveCount(0);
  await expect(row).toHaveAttribute("data-state", "idle");
});

test("@server-browser the clipboard: paste by shortcut or ⋯ as keystrokes, the clipboard only on a press, copy out only when asked", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90000);
  await page.clock.install();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, true);
  const viewer = await openView(page);
  const view = page.getByTestId("browser-view");
  const canvas = viewer.locator("canvas");

  // The agent is idle, so typing on the focused picture takes control and
  // the keys reach the page.
  await canvas.click({ position: { x: 30, y: 30 } });
  await expect(view).toHaveAttribute("data-mode", "control");
  await menu(page, "browser-menu-give-keep");
  await expect(view).toHaveAttribute("data-mode", "view");
  await canvas.focus();
  const typedBefore = (await input(page)).keysyms.length;
  await page.keyboard.type("ab");
  await expect(view).toHaveAttribute("data-mode", "control");
  await expect
    .poll(async () => (await input(page)).keysyms.slice(typedBefore))
    .toEqual([0x61, 0x62]);

  // Shortcut paste types literal characters, never a clipboard write or V.
  // It also takes control from an idle agent.
  const secret = "sälasana-42";
  await page.evaluate((t) => navigator.clipboard.writeText(t), secret);
  await menu(page, "browser-menu-give-keep");
  await expect(view).toHaveAttribute("data-mode", "view");
  await canvas.focus();
  const keysBefore = (await input(page)).keysyms.length;
  const shortcutCuts = (await input(page)).cuts;
  await page.keyboard.press("Control+V");
  await expect(view).toHaveAttribute("data-mode", "control");
  await expect
    .poll(async () =>
      (await input(page)).keysyms
        .slice(keysBefore)
        .filter((k) => k !== XK_Control_L),
    )
    .toEqual([
      0x73, 0xe4, 0x6c, 0x61, 0x73, 0x61, 0x6e, 0x61, 0x2d, 0x34, 0x32,
    ]);
  expect((await input(page)).cuts).toEqual(shortcutCuts);
  const toast = page.getByTestId("browser-toast");
  await expect(toast).not.toContainText(secret);
  // No Leikepöytä menu and no password field any more.
  await expect(page.getByTestId("browser-clip-toggle")).toHaveCount(0);
  await expect(page.getByTestId("browser-password")).toHaveCount(0);

  // Every refusal must produce a new warning, not leave an earlier toast.
  // Invalid values are atomic refusals: no prefix and no clipboard fallback.
  for (const value of [
    "x".repeat(1001),
    "first\nsecond",
    "a\rb",
    "ä😀",
    "a中文",
    "a\fb",
    "a\tb",
  ]) {
    await page.clock.fastForward(16100);
    await expect(toast).toBeEmpty();
    await page.evaluate((t) => navigator.clipboard.writeText(t), value);
    const mark = (await input(page)).keysyms.length;
    await canvas.focus();
    await page.keyboard.press("Control+V");
    await expect(toast).not.toBeEmpty();
    await expect
      .poll(async () => (await input(page)).keysyms.slice(mark))
      .toEqual([XK_Control_L]);
    expect((await input(page)).cuts).toEqual(shortcutCuts);
  }
  // Plain-text paste is the same clipboard-free insertion while controlling.
  await page.clock.fastForward(16100);
  await page.evaluate(() => navigator.clipboard.writeText("abc"));
  const controllingMark = (await input(page)).keysyms.length;
  await canvas.focus();
  await page.keyboard.press("Control+Shift+V");
  await expect
    .poll(async () =>
      (await input(page)).keysyms
        .slice(controllingMark)
        .filter((k) => k !== XK_Control_L && k !== 0xffe1),
    )
    .toEqual([0x61, 0x62, 0x63]);
  expect((await input(page)).cuts).toEqual(shortcutCuts);

  // ⋯ › Liitä reads the person's own clipboard and types it the same way.
  await page.evaluate(() => navigator.clipboard.writeText("koodi 123456"));
  let mark = (await input(page)).keysyms.length;
  await menu(page, "browser-menu-paste");
  await expect
    .poll(async () => (await input(page)).keysyms.slice(mark))
    .toEqual([...("koodi 123456" as string)].map((c) => c.charCodeAt(0)));
  expect((await input(page)).cuts).toEqual(shortcutCuts);

  // A line break is refused as keystrokes; the refusal offers the remote
  // clipboard as a press, which says the agent can see it.
  await page.clock.fastForward(16100);
  await page.evaluate(() => navigator.clipboard.writeText("rivi 1\nrivi 2"));
  mark = (await input(page)).keysyms.length;
  await canvas.focus();
  await page.keyboard.press("Control+V");
  const offer = button(page, "browser-toast-action");
  await expect(offer).toHaveText("Liitä leikepöydän kautta");
  expect((await input(page)).cuts).toEqual(shortcutCuts);
  await page.screenshot({ path: testInfo.outputPath("paste-offer.png") });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-view"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await offer.click();
  await expect
    .poll(async () => (await input(page)).cuts)
    .toEqual([...shortcutCuts, "rivi 1\nrivi 2"]);
  await expect
    .poll(async () =>
      (await input(page)).keysyms.slice(mark).filter((k) => k !== XK_Control_L),
    )
    .toEqual([XK_v]);
  await expect(toast).toContainText("Agentti näkee leikepöydän");

  // A remote copy the person did not ask for is not offered.
  await page.evaluate(() => navigator.clipboard.writeText("oma"));
  await fixture(page, `cut=${encodeURIComponent("sivun oma kopio")}`);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("oma");
  // After the person's own Ctrl+C, the remote copy reaches their clipboard.
  await canvas.focus();
  await page.keyboard.press("Control+C");
  await fixture(page, `cut=${encodeURIComponent("FI-4471-2290")}`);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("FI-4471-2290");
  // ⋯ › Kopioi and Leikkaa press Ctrl+C and Ctrl+X on the page, and the
  // copy they ask for comes back the same way.
  mark = (await input(page)).keysyms.length;
  await menu(page, "browser-menu-copy");
  await fixture(page, `cut=${encodeURIComponent("IBAN FI00")}`);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("IBAN FI00");
  await menu(page, "browser-menu-cut");
  await expect
    .poll(async () =>
      (await input(page)).keysyms.slice(mark).filter((k) => k !== XK_Control_L),
    )
    .toEqual([XK_c, XK_x]);

  // Valmis empties the remote clipboard, and says so.
  await button(page, "browser-done").click();
  await expect(view).toHaveCount(0);
  expect((await input(page)).cuts.at(-1)).toBe("");
  await expect(page.getByTestId("browser-app-toast")).toHaveText(
    "Agentti jatkaa. Etäkoneen leikepöytä tyhjennettiin.",
  );
});

test("@server-browser control goes back after three idle minutes, never while the agent asks", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.clock.install();
  await signIn(page, true);
  await openView(page);
  const view = page.getByTestId("browser-view");
  await takeFromMenu(page);

  // Two and a half minutes: the countdown shows, and keeping control
  // starts the three minutes again.
  await page.clock.runFor("02:31");
  await expect(page.getByTestId("browser-idle")).toBeVisible();
  await button(page, "browser-keep").click();
  await expect(page.getByTestId("browser-idle")).toHaveCount(0);
  await page.clock.runFor("02:00");
  await expect(view).toHaveAttribute("data-mode", "control");
  await page.clock.runFor("01:05");
  await expect(view).toHaveAttribute("data-mode", "view");
  expect((await input(page)).cuts.at(-1)).toBe("");

  // With the agent's request open, control stays with the person.
  await fixture(page, `request=${encodeURIComponent("Kirjaudu")}&window=0`);
  await expect(page.getByTestId("browser-says")).toBeVisible();
  await takeFromMenu(page);
  await expect(page.getByTestId("browser-says")).toHaveCount(0);
  await page.clock.runFor("05:00");
  await expect(page.getByTestId("browser-idle")).toHaveCount(0);
  await expect(view).toHaveAttribute("data-mode", "control");

  // Missing readback must not turn a live request into permission to
  // give back control. The control route still answers.
  await page.route("**/api/v1/browser", (route) =>
    route.fulfill({ status: 503 }),
  );
  const failed = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/browser") && r.status() === 503,
  );
  await page.clock.runFor("00:05");
  await failed;
  await page.clock.runFor("03:05");
  await expect(page.getByTestId("browser-idle")).toHaveCount(0);
  await expect(view).toHaveAttribute("data-mode", "control");
});

test("@server-browser ⋯: the turn, cut, copy and paste with their shortcuts, a popup's close only while one is in front, Sulje selain", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await signIn(page, true);
  await openView(page);
  const view = page.getByTestId("browser-view");
  await button(page, "browser-more").click();
  const items = page.getByRole("menuitem");
  await expect(items).toHaveText([
    "Ota ohjaus",
    "LeikkaaCtrl+X",
    "KopioiCtrl+C",
    "LiitäCtrl+V",
    "Sulje selain",
  ]);
  await expect(page.getByTestId("browser-truth")).toHaveText(
    "Agentti saa käyttää kaikkea, mihin tämä selain on kirjautunut, sinun nimissäsi.",
  );
  await expect(page.getByTestId("browser-own-keys")).toContainText(
    "Chromen historia: Ctrl+H, kirjanmerkit: Ctrl+Shift+O, kirjanmerkkipalkki: Ctrl+Shift+B.",
  );
  await page.screenshot({ path: testInfo.outputPath("menu.png") });
  expect(
    (await new AxeBuilder({ page }).include(".sb-more").analyze()).violations,
  ).toEqual([]);
  await page.keyboard.press("Escape");

  // A popup in front: ⋯ offers to close it through the window request.
  await fixture(page, "popup=on");
  await expect(page.getByTestId("browser-frame")).toBeVisible();
  await expect
    .poll(async () => {
      await button(page, "browser-more").click();
      const n = await page.getByTestId("browser-menu-close-popup").count();
      await page.keyboard.press("Escape");
      return n;
    })
    .toBe(1);
  await menu(page, "browser-menu-close-popup");
  await expect
    .poll(async () => (await input(page)).closed)
    .toEqual(["C0FFEE00C0FFEE00C0FFEE00C0FFEE00"]);
  await expect(page.getByTestId("browser-toast")).toHaveText(
    "Ponnahdusikkuna suljettu.",
  );
  await button(page, "browser-more").click();
  await expect(page.getByTestId("browser-menu-close-popup")).toHaveCount(0);
  // While the person drives, the turn item gives it back instead.
  await expect(page.getByTestId("browser-menu-give-keep")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(view).toHaveAttribute("data-mode", "control");

  // ⌘W or Ctrl+W would close Habitat mid-task: while the person drives,
  // leaving the page asks first.
  let asked = 0;
  page.on("dialog", async (dialog) => {
    if (dialog.type() === "beforeunload") asked++;
    await dialog.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => asked).toBe(1);
  expect(page.isClosed()).toBe(false);
});

test("@server-browser Sulje selain, and Chrome exiting with its last tab, close the view and say why", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page, true);
  await openView(page);
  const view = page.getByTestId("browser-view");
  const row = button(page, "place-browser");
  await menu(page, "browser-stop");
  await expect(view).toHaveCount(0);
  await expect(page.getByTestId("browser-app-toast")).toHaveText(
    "Selain suljettu.",
  );
  await expect(row).toHaveAttribute("data-state", "stopped");

  // The person closes the last tab in the picture: Chrome exits, the host
  // stops, and Habitat closes the view and says why.
  await openView(page);
  await fixture(page, "tabs=1");
  await expect(page.getByTestId("browser-frame")).toBeVisible();
  await page.waitForTimeout(1700);
  await fixture(page, "exit=1");
  await expect(view).toHaveCount(0, { timeout: 10000 });
  await expect(page.getByTestId("browser-app-toast")).toHaveText(
    "Selain sulkeutui, koska sen viimeinen välilehti suljettiin. Agentti avaa sen uudelleen, kun tarvitsee sitä.",
  );
  await expect(row).toHaveAttribute("data-state", "stopped");
});

const browserLabTest = createHostTest(false, { BROWSER_HOST_LAB: "1" });
browserLabTest.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});
for (const width of [1440, 390]) {
  for (const language of ["fi", "en-US"]) {
    browserLabTest(
      `@server-browser the bar explains itself and Valmis waits ${width} ${language}`,
      async ({ page }) => {
        const csrf = await signIn(page, true);
        for (const data of [
          { language },
          { experimental: { "explain-mode": true } },
        ]) {
          expect(
            (
              await page.request.put("/api/v1/account/preferences", {
                headers: {
                  Origin: new URL(page.url()).origin,
                  "X-Agent-Host-CSRF": csrf,
                },
                data,
              })
            ).ok(),
          ).toBe(true);
        }
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await openView(page);
        await takeFromMenu(page);
        await page.getByTestId("account-menu-trigger").click();
        await page.getByTestId("menu-explain").click();
        await page.setViewportSize({ width, height: 900 });
        const writes: string[] = [];
        page.on("request", (request) => {
          if (
            request.method() === "POST" &&
            /\/api\/v1\/browser\/(control|window|stop)$/.test(request.url())
          )
            writes.push(request.url());
        });
        const card = page.getByTestId("explain-card");
        const parts: [string, string][] = [
          ["browser-turn", "B12"],
          ["browser-done", "B09"],
        ];
        if (width < 600) parts.push(["browser-keys", "B11"]);
        parts.push(["browser-more", "B10"]);
        for (const [id, cardId] of parts) {
          // Valmis is pressed (it must wait); the others are pointed at.
          if (cardId === "B09") await page.getByTestId(id).click();
          else await page.getByTestId(id).hover();
          await expect(card).toHaveAttribute("data-card", cardId);
          if (process.env.OH_FRAME_CAPTURE) {
            await snapshot(
              page,
              `${process.env.OH_FRAME_CAPTURE}/${cardId}-${width}-${language}`,
              { labOrigin: new URL(page.url()).origin },
            );
          }
        }
        // Valmis waited: control stayed with the person.
        expect(writes).toEqual([]);
        await expect(page.getByTestId("browser-view")).toHaveAttribute(
          "data-mode",
          "control",
        );
      },
    );
  }
}

test("@server-browser the panel fits a phone: one bar row, the keyboard button types into the page", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await signIn(page, true);
  await openView(page);
  await page.setViewportSize({ width: 320, height: 844 });
  const bar = page.getByTestId("browser-bar");
  await fixture(
    page,
    `request=${encodeURIComponent("Please sign in to the example website, then return control when finished.")}&window=0`,
  );
  await expect(page.getByTestId("browser-says")).toBeVisible();
  // The keyboard is offered only while the person drives.
  await expect(page.getByTestId("browser-keys")).toHaveCount(0);
  await takeFromMenu(page);
  const keys = button(page, "browser-keys");
  await expect(keys).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
  // Every control stays in the one bar row without wrapping or overlapping.
  const controls = [
    "browser-bar-title",
    "browser-turn",
    "browser-keys",
    "browser-more",
    "browser-done",
  ];
  const boxes = await Promise.all(
    controls.map((id) => bar.getByTestId(id).boundingBox()),
  );
  const first = boxes[1];
  if (!first) throw new Error("Missing bar control");
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box) throw new Error(`Missing bar control ${controls[i]}`);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(
      Math.abs(box.y + box.height / 2 - (first.y + first.height / 2)),
    ).toBeLessThan(2);
    const previous = boxes[i - 1];
    if (previous)
      expect(box.x).toBeGreaterThanOrEqual(previous.x + previous.width);
  }
  // The picture keeps a usable size beneath the bar.
  const canvasBox = await page
    .getByTestId("browser-viewer")
    .locator("canvas")
    .boundingBox();
  expect(canvasBox?.width ?? 0).toBeGreaterThan(200);

  // The keyboard button focuses a field whose characters go to the page as
  // keystrokes; nothing stays in it.
  await keys.click();
  await expect(keys).toHaveAttribute("aria-pressed", "true");
  const field = page.getByTestId("browser-ime");
  await expect(field).toBeFocused();
  await expect(page.getByTestId("browser-ime-note")).toBeVisible();
  const mark = (await input(page)).keysyms.length;
  await page.keyboard.type("ä1");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await input(page)).keysyms.slice(mark))
    .toEqual([0xe4, 0x31, 0xff08, 0xff0d]);
  await expect(field).toHaveValue("");
  await page.screenshot({ path: testInfo.outputPath("phone.png") });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-view"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await keys.click();
  await expect(field).toHaveCount(0);
});

async function sendInConversation(page: Page, words: string) {
  await page.getByTestId("message-input").fill(words);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByText(`Selvä. Kysyit: "${words}".`).last()).toBeVisible(
    { timeout: 20000 },
  );
}

/** A new conversation with the synthetic model. */
async function converse(page: Page, words: string, workspace = "git-project") {
  const id = await workspaceId(page, workspace);
  const workspaces = page.getByTestId("workspaces-page");
  if (!(await workspaces.isVisible()))
    await page.getByTestId("place-spaces").click();
  await openFold(page, "spaces");
  await workspaces.getByTestId(`workspace-start-${id}`).click();
  await page.getByTestId("composer-model-picker").click();
  await page.getByTestId("quick-pick-openai-codex-gpt-6-luna").click();
  await page.getByTestId("message-input").fill(words);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByText(`Selvä. Kysyit: "${words}".`).last()).toBeVisible(
    { timeout: 20000 },
  );
}

test("@panel-memory leaving a conversation gives the browser back and returning only looks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, true);
  await converse(page, "Open the browser in this conversation");
  const conversation = page.url();
  const viewer = await openView(page);
  await takeFromMenu(page);
  // The Workspaces place alone keeps its background conversation. Open a
  // workspace from it to actually leave the browser-owning conversation.
  const other = await workspaceId(page, "ordinary-dir");
  await page.getByTestId("place-spaces").click();
  await openFold(page, "spaces");
  await page.getByTestId(`workspace-row-${other}`).click();
  await expect(page).toHaveURL(new RegExp(`/workspaces/${other}$`));
  await expect(page.getByTestId("browser-view")).toHaveCount(0);
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/v1/browser")).json()).control,
    )
    .toBe("agent");
  const id = new URL(conversation).searchParams.get("conversation");
  await page.getByTestId(`agent-item-${id}`).getByRole("link").click();
  await expect(page).toHaveURL(conversation);
  await expect(viewer).toHaveAttribute("data-phase", "connected");
  await expect(page.getByTestId("browser-view")).toHaveAttribute(
    "data-mode",
    "view",
  );
  await page.reload();
  await expect(viewer).toHaveAttribute("data-phase", "connected");
  await expect(page.getByTestId("browser-view")).toHaveAttribute(
    "data-mode",
    "view",
  );

  // A direct context link must not start a hidden browser viewer on a phone.
  await page.setViewportSize({ width: 390, height: 844 });
  const context = new URL(conversation);
  context.searchParams.set("context", "1");
  await page.goto(context.toString());
  await expect(page.getByTestId("context-view")).toBeVisible();
  await page.getByTestId("navigation-open").click();
  await expect(button(page, "place-browser")).toBeVisible();
  await expect(viewer).toHaveCount(0);
  await openView(page);
  await expect(viewer).toBeVisible();
  await expect(page.getByTestId("browser-view")).toHaveAttribute(
    "data-mode",
    "view",
  );
  await expect(page.locator(".ah-shell-body")).not.toHaveClass(
    /ah-mobile-open/,
  );
});

for (const phone of [false, true]) {
  test(`@browser-split-layout keeps the page layout and conversation draft (${phone ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    const desktop = { width: 2560, height: 900 };
    await page.setViewportSize(desktop);
    await signIn(page, true);
    const home = page.getByTestId("workspaces-page");
    const column = page.locator(".ah-view-conversation");
    const panel = page.getByTestId("browser-view");
    const openBrowser = async () => {
      if (phone) {
        await page.setViewportSize({ width: 390, height: 900 });
        await button(page, "navigation-open").click();
      }
      await openView(page);
      if (phone) await page.keyboard.press("Escape");
    };
    await expect(home).toBeVisible();
    await openBrowser();
    if (phone) await expect(home).toBeHidden();
    else {
      await expect(home).toBeVisible();
      await expect(column).toHaveCSS("overflow-y", "auto");
      await expect
        .poll(async () => (await home.boundingBox())?.width)
        .toBe(720);
      const pageBox = await home.boundingBox();
      const columnBox = await column.boundingBox();
      if (!pageBox || !columnBox) throw new Error("Missing page layout");
      expect(pageBox.x + pageBox.width / 2).toBeCloseTo(
        columnBox.x + columnBox.width / 2,
        0,
      );
    }
    await button(page, "browser-close").click();
    await expect(panel).toBeHidden();
    await expect(home).toBeVisible();

    await page.setViewportSize(desktop);
    await converse(page, "Begin a conversation beside the browser");
    const draft = page.getByTestId("message-input");
    const words = "Keep this unsent draft when returning";
    await draft.fill(words);
    await openBrowser();
    if (phone) await expect(draft).toBeHidden();
    else {
      await expect(draft).toBeVisible();
      await expect(column).toHaveCSS("overflow-y", "hidden");
    }
    await button(page, "browser-close").click();
    await expect(draft).toBeVisible();
    await expect(draft).toHaveValue(words);

    await openHeaderPanel(page, "toggle-terminal");
    const terminal = page.getByTestId("terminal-panel");
    await expect(terminal).toBeVisible();
    if (!phone) {
      await expect(draft).toBeVisible();
      await button(page, "maximize-terminal").click();
    }
    await expect(draft).toBeHidden();
    if (phone) await button(page, "terminal-back").click();
    else {
      await button(page, "maximize-terminal").click();
      await expect(terminal).toBeVisible();
      await expect(draft).toHaveValue(words);
      await button(page, "toggle-terminal").click();
    }
    await expect(terminal).toBeHidden();
    await expect(draft).toBeVisible();
    await expect(draft).toHaveValue(words);
  });
}

// server-browser-entry-points round 3 (2 Kortti): the agent's request shows
// in three places at once, the Selain card under the turn that asked, the
// conversation's own row in the rail and Oma selain, and the card becomes
// the visit record when the person gives the browser back. The turn's
// commands are fake Pi's saved CLI results; the host's request is the
// fixture's.
test("@server-browser the agent's request: the Selain card, the conversation row's mark and Oma selain", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  await signIn(page, true);
  // Start the browser from the rail and leave the look.
  const rail = button(page, "place-browser");
  await rail.click();
  await expect(page.getByTestId("browser-view")).toBeVisible();
  await button(page, "browser-close").click();
  await expect(rail).toHaveAttribute("data-state", "idle");
  // Oma selain is a plain row with its own window mark, not Tuotokset's.
  await expect(rail.locator(".window-mark")).toHaveCount(1);

  await converse(page, "selaimen käynti");
  // The old display above the message field is gone.
  await expect(page.getByTestId("browser-dock")).toHaveCount(0);
  const card = page.getByTestId("browser-card");
  await expect(card).toHaveAttribute("data-state", "done");
  await expect(card.getByTestId("browser-card-meta")).toContainText(
    "app.example.invalid",
  );
  // The output text can be visible before the turn settles. Measure the
  // gap from the final reply, not from a still-changing work row.
  const turn = page.getByTestId("agent-turn").filter({ has: card });
  await expect(
    turn
      .getByTestId("stage-reply")
      .and(page.locator('[data-reply-role="final"]')),
  ).toBeVisible();
  await expect
    .poll(() =>
      card.evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          (el.previousElementSibling?.getBoundingClientRect().bottom ?? NaN),
      ),
    )
    .toBeCloseTo(8, 0);

  // The host marks the request the turn made: the same card asks in place.
  const words = "Vahvista kirjautuminen";
  const conversation = new URL(page.url()).searchParams.get("conversation");
  const ask = `request=${encodeURIComponent(words)}&window=0&conversation=${encodeURIComponent(conversation ?? "")}`;
  await fixture(page, ask);
  await expect(card).toHaveAttribute("data-state", "ask");
  await expect(card.getByTestId("browser-card-request")).toHaveText(words);
  await expect(rail).toHaveAttribute("data-state", "ask");
  const mark = page.getByRole("navigation").getByTestId("row-browser");
  await expect(mark).toHaveAttribute("data-state", "ask");
  await expect(mark.locator(".sb-wait-flag")).toBeVisible();
  const height = (await card.boundingBox())?.height ?? 0;
  expect(height).toBeLessThanOrEqual(90);
  await page.screenshot({ path: testInfo.outputPath("card-ask.png") });
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-card"]')
        .analyze()
    ).violations,
  ).toEqual([]);

  await button(page, "browser-card-take").click();
  const view = page.getByTestId("browser-view");
  await expect(view).toHaveAttribute("data-mode", "control");
  await expect(card).toHaveAttribute("data-state", "control");
  await expect(rail).toHaveAttribute("data-state", "person");
  await expect(mark).toHaveAttribute("data-state", "control");
  // Taken from the card, the panel opens wide over the conversation.
  await expect(page.locator(".ah-view-split")).toHaveClass(/ah-view-expanded/);
  await page.screenshot({ path: testInfo.outputPath("card-take-panel.png") });
  await page.getByTestId("view-show-conversation").click();
  await expect(card).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("panel-beside.png") });
  // Valmis gives the browser back and closes the view.
  await button(page, "browser-done").click();
  await expect(view).toHaveCount(0);

  // Giving control back clears the request: the card is the visit record,
  // Habitat says when, and the row's mark is gone.
  await expect(card).toHaveAttribute("data-state", "done");
  await expect(page.getByTestId("browser-gave-back")).toContainText(
    "Annoit selaimen takaisin",
  );
  await expect(mark).toHaveCount(0);
  await expect(rail).toHaveAttribute("data-state", "idle");
  await button(page, "browser-card-toggle").click();
  const detail = card.getByTestId("browser-card-detail");
  await expect(detail).toContainText("Kustannuspaikat");
  await expect(detail).toContainText("/kulut");
  await expect(detail).toContainText("a.kirjaudu");
  await expect(detail).not.toContainText("kausi=11");
  await expect(card.getByTestId("browser-card-you")).toContainText(
    "agentin pyynnöstä",
  );
  await page.screenshot({ path: testInfo.outputPath("card-record.png") });

  // Another conversation shows nothing of the browser, even while the first
  // one's request is open; the rail still says it.
  await fixture(page, ask);
  await expect(mark).toHaveAttribute("data-state", "ask");
  await converse(page, "toinen asia");
  await expect(page.getByTestId("browser-card")).toHaveCount(0);
  await expect(mark).toHaveAttribute("data-state", "ask");
  await expect(rail).toHaveAttribute("data-state", "ask");
});

test("@browser-wait the flag follows the host after reload and opens only on request", async ({
  page,
}) => {
  test.setTimeout(120000);
  await signIn(page, true);
  const strip = button(page, "place-browser");
  await openView(page);
  await button(page, "browser-close").click();
  await converse(page, "Ensimmäinen keskustelu");
  const first = page.url();
  const id = new URL(first).searchParams.get("conversation") ?? "";
  expect(id).toMatch(/^pi:/);
  const row = page.getByTestId(`agent-item-${id}`);
  await converse(page, "Toinen keskustelu");
  const second = page.url();
  const title =
    "Pitkä keskustelun otsikko, jonka loppu saa väistyä kapealla näytöllä";
  await page.getByTestId("conversation-rename").click();
  await page.getByRole("textbox", { name: "Keskustelun nimi" }).fill(title);
  await page.getByRole("textbox", { name: "Keskustelun nimi" }).press("Enter");
  const draft = page.getByTestId("message-input");
  await draft.fill("Keskeneräinen viesti");
  await draft.focus();
  const flag = button(page, "browser-wait-header");
  const view = page.getByTestId("browser-view");
  const announcement = page.getByTestId("browser-wait-announcement");
  const privateWords = "Vahvista esimerkkisivun kirjautuminen";
  await fixture(
    page,
    `request=${encodeURIComponent(privateWords)}&window=1&conversation=${encodeURIComponent(id)}`,
  );
  await expect(flag).toBeVisible();
  await expect(flag).toHaveAccessibleName("Oma selain odottaa sinua");
  await expect(announcement).toHaveText("Oma selain odottaa sinua");
  await expect(draft).toBeFocused();
  await expect(view).toHaveCount(0);
  await expect(page.getByText(privateWords)).toHaveCount(0);
  await expect(row.getByTestId("row-browser")).toHaveAttribute(
    "data-state",
    "ask",
  );
  await expect(strip).toHaveAttribute("data-state", "ask");

  await page.reload();
  await expect(row.getByTestId("row-browser")).toHaveAttribute(
    "data-state",
    "ask",
  );
  await expect(view).toHaveCount(0);
  const other = await page.context().newPage();
  await other.goto(second);
  await expect(other.getByTestId("browser-wait-header")).toBeVisible();
  await expect(
    other.getByTestId(`agent-item-${id}`).getByTestId("row-browser"),
  ).toHaveAttribute("data-state", "ask");
  await other.close();
  await page.bringToFront();

  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const width of [390, 760, 900, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(flag).toBeInViewport();
      await expect(page.getByTestId("workspace-title")).toBeInViewport();
      const box = await flag.boundingBox();
      const glyph = await flag.locator("svg").boundingBox();
      const label = await flag.locator(".sb-wait-words").boundingBox();
      expect(
        box &&
          glyph &&
          box.x >= 0 &&
          box.x + box.width <= width &&
          glyph.x + glyph.width <= box.x + box.width,
      ).toBeTruthy();
      if (box && label)
        expect(label.x + label.width).toBeLessThanOrEqual(box.x + box.width);
      if (process.env.OH_RAIL_NAMES_CAPTURE && width !== 760) {
        if (width === 390) await page.getByTestId("navigation-open").click();
        await expect(row.getByTestId("row-browser")).toBeVisible();
        await page.screenshot({
          path: `${process.env.OH_RAIL_NAMES_CAPTURE}/${width}-${theme}.png`,
          animations: "disabled",
        });
        if (width === 390) await page.keyboard.press("Escape");
      }
      if (process.env.OH_BROWSER_FLAG_CAPTURE)
        await page.screenshot({
          path: `${process.env.OH_BROWSER_FLAG_CAPTURE}/${width}-${theme}.png`,
        });
    }
  }
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="browser-wait-header"]')
        .analyze()
    ).violations,
  ).toEqual([]);

  const ws = page.waitForEvent("websocket", {
    predicate: (socket) =>
      socket.url().includes("/api/v1/browser/view?waiting="),
  });
  await flag.focus();
  await page.keyboard.press("Enter");
  expect((await ws).url()).toContain(
    "waiting=F9E8D7C6B5A4938271605F4E3D2C1B0A",
  );
  await expect(view).toBeVisible();
  await expect(page).toHaveURL(second);
  await expect(draft).toHaveValue("Keskeneräinen viesti");
  await expect(view).toContainText(privateWords);
  await button(page, "browser-close").click();
  await strip.click();
  await expect(view).toBeVisible();
  await expect(page).toHaveURL(second);
  await button(page, "browser-close").click();
  await row.getByRole("link").click();
  await expect(page).toHaveURL(first);
  await expect(view).toBeVisible();
  await takeFromMenu(page);
  await expect(flag).toHaveCount(0);
  await expect(strip).toHaveAttribute("data-state", "person");
  await expect(row.getByTestId("row-browser")).toHaveAttribute(
    "data-state",
    "control",
  );
  await button(page, "browser-done").click();
  await expect(view).toHaveCount(0);
  await expect(row.getByTestId("row-browser")).toHaveCount(0);

  const ask = `request=${encodeURIComponent(privateWords)}&window=1&conversation=${encodeURIComponent(id)}`;
  await fixture(page, ask);
  await expect(flag).toBeVisible();
  await page.route("**/api/v1/browser", (route) => route.abort());
  await expect(flag).toHaveCount(0);
  await expect(row.getByTestId("row-browser")).toHaveCount(0);
  await page.unroute("**/api/v1/browser");
  await expect(flag).toBeVisible();
  await expect(announcement).toBeEmpty();
  await fixture(page, "tabs=1");
  await expect(flag).toHaveCount(0);
  await expect(strip).not.toHaveAttribute("data-state", "ask");
  await fixture(page, "tabs=2");
  await fixture(page, ask);
  await expect(flag).toBeVisible();
  await fixture(page, "clear=1");
  await expect(flag).toHaveCount(0);

  // Permission is a separate wait. In the compact header it must not
  // replace the browser flag or be replaced by it.
  await page.setViewportSize({ width: 390, height: 844 });
  await draft.fill("pyydä lupaa");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByTestId("permission-question")).toBeVisible();
  await fixture(page, ask);
  await expect(flag).toBeInViewport();
  await expect(
    page.locator('.ah-agent-header .oh-mark[data-state="waiting"]'),
  ).toBeInViewport();
  if (process.env.OH_BROWSER_FLAG_CAPTURE) {
    await page.mouse.move(380, 200);
    await page.screenshot({
      path: `${process.env.OH_BROWSER_FLAG_CAPTURE}/390-dark-permission.png`,
    });
  }
});

async function expectReadableBrowserCard(card: Locator, actions: string[]) {
  await expect(card).toBeVisible();
  await expect(card.getByTestId("browser-card-toggle")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(card.locator(".sb-card-actions button")).toHaveCount(
    actions.length,
  );
  for (const id of actions) await card.getByTestId(id).click({ trial: true });

  const { bounds, text, buttons } = await card.evaluate((element) => {
    const edges = ({ left, top, right, bottom }: DOMRectReadOnly) => ({
      left,
      top,
      right,
      bottom,
    });
    const text = Array.from(
      element.querySelectorAll(".ah-tc-title, .sb-card-meta"),
    ).flatMap((element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const rects = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        rects.push(...Array.from(range.getClientRects(), edges));
      }
      return rects;
    });
    return {
      bounds: edges(element.getBoundingClientRect()),
      text,
      buttons: Array.from(
        element.querySelectorAll(".sb-card-actions button"),
        (button) => edges(button.getBoundingClientRect()),
      ),
    };
  });
  expect(text.length).toBeGreaterThan(0);
  for (const line of text) {
    for (const button of buttons) {
      expect(
        line.right <= button.left ||
          line.left >= button.right ||
          line.bottom <= button.top ||
          line.top >= button.bottom,
        `Text overlaps an action: ${JSON.stringify({ line, button })}`,
      ).toBe(true);
    }
  }
  for (const box of [...text, ...buttons]) {
    expect(box.left).toBeGreaterThanOrEqual(bounds.left);
    expect(box.right).toBeLessThanOrEqual(bounds.right);
    expect(box.top).toBeGreaterThanOrEqual(bounds.top);
    expect(box.bottom).toBeLessThanOrEqual(bounds.bottom);
  }
  return { textBottom: Math.max(...text.map((line) => line.bottom)), buttons };
}

for (const theme of ["dark", "light"] as const) {
  browserLabTest(
    `@browser-card-layout the closed browser cards fit in ${theme}`,
    async ({ page }) => {
      test.setTimeout(120000);
      await page.emulateMedia({ colorScheme: theme });
      const csrf = await signIn(page, true);
      const headers = {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": csrf,
      };
      // English has the widest combined request action labels.
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers,
            data: { language: "en-US" },
          })
        ).ok(),
      ).toBe(true);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await button(page, "place-browser").click();
      await expect(page.getByTestId("browser-view")).toBeVisible();
      await button(page, "browser-close").click();
      const request = `Please sign in with the account you use for the example workspace, then return the browser so I can check the report settings. Reference: ${"ExampleReference".repeat(7)}.`;
      await converse(page, `selaimen käynti: ${request}`, "aurinkokello");
      const cards = page.getByTestId("browser-card");
      const card = cards.first();
      const widths = [750, 1280, 390];
      const conversation = new URL(page.url()).searchParams.get("conversation");
      await fixture(
        page,
        `request=${encodeURIComponent(request)}&window=0&conversation=${encodeURIComponent(conversation ?? "")}`,
      );
      await expect(card).toHaveAttribute("data-state", "ask");
      await expect(card.getByTestId("browser-card-request")).toHaveText(
        request,
      );
      await page.evaluate(() => document.fonts.ready);
      for (const width of widths) {
        await test.step(`request at ${width}px`, async () => {
          await page.setViewportSize({ width, height: 900 });
          const { textBottom, buttons } = await expectReadableBrowserCard(
            card,
            ["browser-card-take", "browser-card-look"],
          );
          if (width === 390)
            for (const button of buttons)
              expect(textBottom).toBeLessThanOrEqual(button.top);
          if (width === 1280)
            for (const button of buttons)
              expect(button.top).toBeLessThan(textBottom);
          if (process.env.OH_BROWSER_CARD_CAPTURE) {
            await card.scrollIntoViewIfNeeded();
            await expect(card).toBeInViewport({ ratio: 0.99 });
            await snapshot(
              page,
              `${process.env.OH_BROWSER_CARD_CAPTURE}/${width}-${theme}`,
              {
                labOrigin: new URL(page.url()).origin,
                region: '[data-testid="browser-card"]',
              },
            );
          }
        });
      }

      // Change the host state without opening its panel, to measure the same
      // conversation column with the in-control and finished headers.
      expect(
        (
          await page.request.post("/api/v1/browser/control", {
            headers,
            data: { control: "person" },
          })
        ).ok(),
      ).toBe(true);
      await expect(card).toHaveAttribute("data-state", "control");
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await expectReadableBrowserCard(card, [
          "browser-card-open",
          "browser-card-give-back",
        ]);
      }
      await button(page, "browser-card-give-back").click();
      await expect(card).toHaveAttribute("data-state", "done");
      await sendInConversation(page, "selaimen käynti");
      await expect(cards).toHaveCount(2);
      await expect(cards.last()).toHaveAttribute("data-state", "done");
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await expectReadableBrowserCard(card, []);
        await expectReadableBrowserCard(cards.last(), ["browser-card-open"]);
      }
    },
  );
}

test("@server-browser an unavailable browser rule gives the reason and no action", async ({
  page,
}) => {
  await page.route("**/api/v1/browser", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        state: "unavailable",
        rule: "browser_site_off",
        survives_restart: false,
        agent_connected: false,
        windows: [],
      },
    }),
  );
  await signIn(page, true);
  await converse(page, "selaimen käynti");
  const card = page.getByTestId("browser-card");
  await expect(card).toHaveAttribute("data-state", "done");
  await expect(card.getByTestId("browser-card-reason")).toBeVisible();
  await expect(card.getByTestId("browser-card-open")).toHaveCount(0);
});

test("@server-browser the newest browser card keeps the browser action after its turn ends", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  await signIn(page, true);
  await button(page, "place-browser").click();
  await expect(page.getByTestId("browser-view")).toBeVisible();
  await button(page, "browser-close").click();
  await expect(page.getByTestId("browser-view")).toHaveCount(0);

  await converse(page, "selaimen käynti");
  const cards = page.getByTestId("browser-card");
  const card = cards.last();
  await expect(card).toHaveAttribute("data-state", "done");
  const action = card.getByTestId("browser-card-open");
  await expect(action).toHaveAttribute("data-action", "open");
  expect(await card.getAttribute("data-surface-state")).toBeNull();
  await page.screenshot({ path: testInfo.outputPath("card-open-desktop.png") });

  // The conversation goes on without the browser: the newest card keeps it.
  await sendInConversation(page, "toinen asia");
  await expect(cards).toHaveCount(1);
  await expect(action).toHaveAttribute("data-action", "open");

  // Opening checks the state at the press, looks without taking control,
  // and says the browser is visible while the panel is open beside.
  const before = await input(page);
  await action.click();
  const view = page.getByTestId("browser-view");
  await expect(view).toHaveAttribute("data-mode", "view");
  await expect(card.getByTestId("browser-card-visible")).toBeVisible();
  await expect(action).toHaveCount(0);
  const after = await input(page);
  expect(after.pointer_events).toBe(before.pointer_events);
  expect(after.key_events).toBe(before.key_events);
  await button(page, "browser-close").click();
  await expect(view).toHaveCount(0);
  await expect(action).toHaveAttribute("data-action", "open");

  // A stopped browser is started from the card.
  await fixture(page, "exit=1");
  await expect(action).toHaveAttribute("data-action", "start", {
    timeout: 10000,
  });
  await action.click();
  await expect(view).toHaveAttribute("data-mode", "view");
  await expect
    .poll(async () => (await (await fixture(page, "input=1")).json()).running)
    .toBe(true);
  await button(page, "browser-close").click();
  await expect(view).toHaveCount(0);

  // Another conversation's agent is using it: the card only watches.
  await fixture(page, "agent=on");
  await expect(action).toHaveAttribute("data-action", "watch", {
    timeout: 10000,
  });
  const watching = await input(page);
  await action.click();
  await expect(view).toHaveAttribute("data-mode", "view");
  const watched = await input(page);
  expect(watched.pointer_events).toBe(watching.pointer_events);
  expect(watched.key_events).toBe(watching.key_events);
  await button(page, "browser-close").click();
  await fixture(page, "agent=off");

  // A newer browser turn takes the action; the older card is a record.
  await sendInConversation(page, "selaimen käynti");
  await expect(cards).toHaveCount(2);
  const older = cards.nth(0);
  const newest = cards.nth(1);
  await expect(older).toHaveAttribute("data-state", "done");
  await expect(newest).toHaveAttribute("data-state", "done");
  await expect(older.getByTestId("browser-card-open")).toHaveCount(0);
  await expect(page.getByTestId("browser-card-open")).toHaveCount(1);
  await expect(newest.getByTestId("browser-card-open")).toHaveAttribute(
    "data-action",
    "open",
  );
  expect(await older.getAttribute("data-surface-state")).toBeNull();

  // On a phone the disclosure and the button stay separate, also by keyboard.
  await page.setViewportSize({ width: 390, height: 800 });
  const newestAction = newest.getByTestId("browser-card-open");
  await newestAction.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("card-open-phone.png") });
  const toggle = newest.getByTestId("browser-card-toggle");
  const toggleBox = await toggle.boundingBox();
  const actionBox = await newestAction.boundingBox();
  expect(toggleBox).not.toBeNull();
  expect(actionBox).not.toBeNull();
  const overlap =
    !!toggleBox &&
    !!actionBox &&
    !(
      toggleBox.x + toggleBox.width <= actionBox.x ||
      actionBox.x + actionBox.width <= toggleBox.x ||
      toggleBox.y + toggleBox.height <= actionBox.y ||
      actionBox.y + actionBox.height <= toggleBox.y
    );
  expect(overlap).toBe(false);
  await toggle.focus();
  await page.keyboard.press("Tab");
  await expect(newestAction).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(view).toHaveAttribute("data-mode", "view");
  await button(page, "browser-close").click();
});
