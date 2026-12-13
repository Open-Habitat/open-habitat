import type { HistoryPage } from "../src/app/history";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// The installable app shell: a root service worker that lets the page be
// reloaded without a connection, and nothing more.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  serviceWorkers: "allow",
  // A service worker script fetched over the host's self-signed certificate
  // is refused even when the context ignores certificate errors.
  launchOptions: { args: ["--ignore-certificate-errors"] },
});

// Automated browsers register the worker only when asked (shellWorker.ts).
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("nah:shell-worker", "on"),
  );
});

const banner = '[data-testid^="connection-"][data-state]';
const users = (page: Page, text?: string) =>
  page.locator(
    '.ah-feed > li[data-kind="user"]',
    text ? { hasText: text } : {},
  );

async function openConversation(page: Page, firstMessage = true) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const editor = page.getByTestId("message-input");
  await expect(editor).toBeEnabled();
  if (!firstMessage) return;
  await editor.fill("ensimmäinen viesti");
  await editor.press("Enter");
  await expect(users(page)).toHaveCount(1);
  await expect(
    page.locator(".ah-feed > li[data-kind='assistant']"),
  ).not.toHaveCount(0);
  await expect(page.getByTestId("message-input")).toBeEnabled();
}

/** The worker is installed, in control of this page, and has its files. */
async function shellReady(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          if (!registration?.active || !navigator.serviceWorker.controller)
            return "not yet";
          const names = (await caches.keys()).filter((n) =>
            n.startsWith("oh-shell-"),
          );
          if (names.length !== 1) return "no cache";
          const cache = await caches.open(names[0]);
          return (await cache.match("/")) ? "ready" : "no shell";
        }),
      { timeout: 30000 },
    )
    .toBe("ready");
}

test("@shell the page opens offline with the person's waiting words, and recovers by itself", async ({
  page,
  context,
}) => {
  await openConversation(page);
  await shellReady(page);
  const agent = new URL(page.url()).searchParams.get("conversation");
  const nativeUserMessages = async () => {
    const response = await page.request.get(`/api/v1/agents/${agent}/history`);
    if (!response.ok()) return response.status();
    const { entries } = (await response.json()) as HistoryPage;
    return entries
      .filter((entry) => entry.kind === "user")
      .map((entry) => entry.content.text);
  };
  const posts: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /\/(send|steer|follow_up)$/.test(request.url())
    )
      posts.push((request.postDataJSON() as { message: string }).message);
  });

  await context.setOffline(true);
  await expect(page.locator(banner)).toHaveCount(1);
  const editor = page.getByTestId("message-input");
  await editor.fill("odottava viesti");
  await editor.press("Enter");
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(1);
  await editor.fill("keskeneräinen ajatus");

  // A reload with no network: the shell, not the browser's error page.
  await page.reload();
  await expect(page.getByTestId("workspaces-unavailable-title")).toBeVisible();
  await expect(page.getByTestId("offline-waiting")).toHaveCount(1);
  await expect(page.getByTestId("offline-waiting")).toContainText(
    "odottava viesti",
  );
  await expect(page.getByTestId("offline-draft")).toHaveText(
    "keskeneräinen ajatus",
  );
  expect(posts).toEqual([]);
  // The API client reaches the synthetic host even while Chromium is offline.
  expect(await nativeUserMessages()).toEqual(["ensimmäinen viesti"]);

  // The composer can reopen before dispatch, and the user-row selector also
  // matches the waiting outbox row. Wait for delivery in native history.
  await context.setOffline(false);
  await expect(page.getByTestId("message-input")).toBeEnabled({
    timeout: 60000,
  });
  await expect
    .poll(nativeUserMessages, { timeout: 30000 })
    .toEqual(["ensimmäinen viesti", "odottava viesti"]);
  await expect(users(page, "odottava viesti")).toHaveCount(1);
  await expect(page.getByTestId("message-input")).toHaveValue(
    "keskeneräinen ajatus",
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).filter((k) => k.includes(":outbox:")),
      ),
    )
    .toEqual([]);
  expect(posts).toEqual(["odottava viesti"]);
});

test("@shell a waiting message can be cancelled or taken back from the offline page", async ({
  page,
  context,
}) => {
  await openConversation(page);
  await shellReady(page);
  await context.setOffline(true);
  await expect(page.locator(banner)).toHaveCount(1);
  for (const text of ["peruttava", "muokattava"]) {
    await page.getByTestId("message-input").fill(text);
    await page.getByTestId("message-input").press("Enter");
  }
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(2);
  await page.reload();
  await expect(page.getByTestId("offline-waiting")).toHaveCount(2);
  await page.getByTestId("offline-cancel").first().click();
  await expect(page.getByTestId("offline-waiting")).toHaveCount(1);
  await page.getByTestId("offline-edit").click();
  await expect(page.getByTestId("offline-waiting")).toHaveCount(0);
  await expect(page.getByTestId("offline-draft")).toHaveText("muokattava");
  await context.setOffline(false);
  await expect(page.getByTestId("message-input")).toHaveValue("muokattava", {
    timeout: 60000,
  });
  await expect(users(page, "peruttava")).toHaveCount(0);
});

test("@shell sign-out wipes the last seen identity and the waiting words", async ({
  page,
  context,
}) => {
  await openConversation(page);
  await shellReady(page);
  expect(
    await page.evaluate(() => localStorage.getItem("nah:last-seen-identity")),
  ).toMatch(/^wid_/);
  // Leave a writing behind on this device, then sign out through the menu.
  await context.setOffline(true);
  await expect(page.locator(banner)).toHaveCount(1);
  await page.getByTestId("message-input").fill("toinen odottava");
  await page.getByTestId("message-input").press("Enter");
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(1);
  await context.setOffline(false);
  await page
    .getByRole("button")
    .and(page.getByTestId("account-menu-trigger"))
    .click();
  await page.getByRole("menuitem").and(page.getByTestId("menu-logout")).click();
  await page
    .getByRole("dialog")
    .getByRole("button")
    .and(page.getByTestId("logout-confirm"))
    .click();
  await expect(page.getByTestId("github-sign-in")).toBeVisible();
  const left = await page.evaluate(() =>
    Object.keys(localStorage).filter(
      (k) => k.includes(":outbox:") || k === "nah:last-seen-identity",
    ),
  );
  expect(left).toEqual([]);
});

test("@shell the worker caches only static build files and never handles an API or auth request", async ({
  page,
  context,
}) => {
  const workerRequests: string[] = [];
  context.on("request", (request) => {
    if (request.serviceWorker())
      workerRequests.push(new URL(request.url()).pathname);
  });
  await openConversation(page);
  await shellReady(page);
  // Something the worker could be tempted to keep: a reading of the session.
  await page.evaluate(() => fetch("/auth/session", { cache: "no-store" }));
  const kept = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys())
        out.push(new URL(request.url).pathname);
    }
    return out;
  });
  const allowed =
    /^(\/|\/theme-bootstrap\.js|\/landing-bootstrap\.js|\/assets\/[A-Za-z0-9._-]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+)$/;
  expect(kept.length).toBeGreaterThan(5);
  expect(kept.filter((p) => !allowed.test(p))).toEqual([]);
  // What the worker itself asked the host for: its own script, a shell
  // route it answered, and static files; never an API, auth or stream path.
  expect(
    workerRequests.filter(
      (p) => !allowed.test(p) && p !== "/sw.js" && !p.startsWith("/workspaces"),
    ),
  ).toEqual([]);
  expect(workerRequests.length).toBeGreaterThan(5);
  expect(await page.evaluate(() => caches.keys())).toHaveLength(1);
  // Served without a long cache: the host revalidates its worker and manifest.
  const worker = await page.request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toBe("no-cache");
  const manifest = await (
    await page.request.get("/manifest.webmanifest")
  ).json();
  expect(manifest).toMatchObject({
    start_url: "/",
    scope: "/",
    display: "standalone",
  });
});

test("@shell a newer bundle on the host is still noticed with the worker in control", async ({
  page,
}) => {
  await openConversation(page);
  await shellReady(page);
  await page.route(
    (url) => url.pathname === "/",
    async (route) => {
      if (route.request().resourceType() === "document")
        return route.continue();
      const response = await route.fetch();
      const html = (await response.text()).replace(
        /\/assets\/index-[A-Za-z0-9_-]+\.js/,
        "/assets/index-NEWBUNDLE.js",
      );
      await route.fulfill({ response, body: html });
    },
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  const bell = page.locator('[data-testid="status-bell"]:visible');
  await expect(bell).toBeVisible({ timeout: 30000 });
  await bell.click();
  await expect(page.getByTestId("version-reload")).toBeVisible();
});

test("@shell the shell is installable", async ({ page }) => {
  await openConversation(page);
  await shellReady(page);
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = (await cdp.send(
    "Page.getInstallabilityErrors",
  )) as { installabilityErrors: { errorId: string }[] };
  expect(installabilityErrors.map((e) => e.errorId)).toEqual([]);
});

test("@shell another person's waiting words are gone once the host names who is signed in", async ({
  page,
}) => {
  await openConversation(page);
  await shellReady(page);
  const conversation = new URL(page.url()).searchParams.get("conversation");
  // A device that last showed somebody else, with their words still waiting.
  await page.evaluate((id) => {
    const other = "wid_otherperson1";
    const command = "11111111-2222-4333-8444-555555555555";
    const created = 1700000000000;
    localStorage.setItem("nah:last-seen-identity", other);
    localStorage.setItem(
      `nah:${other}:outbox:${id}|${String(created).padStart(16, "0")}|${command}`,
      JSON.stringify({ command_id: command, text: "toisen viesti", created }),
    );
  }, conversation);
  // The host answers who is signed in, then the next read never arrives
  // (the Pi status first, or the snapshot on a later read).
  await page.route("**/api/v1/onboarding/pi/status", (route) => route.abort());
  await page.reload();
  await expect(page.getByTestId("workspaces-unavailable-title")).toBeVisible();
  await expect(page.getByTestId("offline-work")).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.includes("wid_otherperson1")),
    ),
  ).toEqual([]);
});

// A first message written offline renders through the lazy Markdown chunks;
// when they were never loaded they cannot be fetched, and the bubble must
// still show the person's words instead of replacing the app.
for (const [width, height] of [
  [390, 844],
  [1280, 800],
] as const)
  for (const colorScheme of ["light", "dark"] as const)
    test(`@shell offline first send without a loaded Markdown chunk keeps the app (${width}x${height} ${colorScheme})`, async ({
      page,
      context,
    }) => {
      await page.emulateMedia({ colorScheme });
      await openConversation(page, false);
      await shellReady(page);
      // The workspace list is a rail only on a wide window; resize after it.
      await page.setViewportSize({ width, height });
      await context.setOffline(true);
      await expect(page.locator(banner)).toHaveCount(1);
      const editor = page.getByTestId("message-input");
      await editor.fill("ensimmäinen offline");
      await editor.press("Enter");
      await expect(page.getByTestId("outbox-cancel")).toHaveCount(1);
      await expect(page.getByTestId("connection-part-failed")).toHaveCount(0);
      await expect(page.locator("[data-chunk-load-failed]")).toHaveCount(0);
      await expect(page.getByText("ensimmäinen offline")).toBeVisible();
      await expect(editor).toBeVisible();
    });
