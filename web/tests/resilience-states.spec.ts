import AxeBuilder from "@axe-core/playwright";
import type { Page, Request, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import {
  noticeSnapshotChange,
  openWorkspaceConversations,
  openWorkspacePage,
  startEmptyConversation,
  workspaceId,
} from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

// A failed snapshot alone is not an outage if the stream is still live.
// Let the host's invalidation start the read, then simulate the browser's
// network change. Answer the read only after the old stream was discarded.
async function hostDown(page: Page, snapshot: (route: Route) => unknown) {
  await page.route("**/api/v1/events*", (route) => route.abort());
  let answer!: () => void;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/v1/snapshot", async (route) => {
    await held;
    await snapshot(route);
  });
  const reading = page.waitForRequest("**/api/v1/snapshot");
  await noticeSnapshotChange(page);
  await reading;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  answer();
}
async function hostUp(page: Page) {
  // Reopening the stream can trigger a snapshot read immediately.
  await page.unroute("**/api/v1/snapshot");
  await page.unroute("**/api/v1/events*");
}

function waitForLiveStream(page: Page) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/events" &&
      response.request().resourceType() === "eventsource" &&
      response.ok(),
  );
}

async function restoreHostAndWaitForRecovery(page: Page) {
  // Once reads are restored, the journal can reconnect and dismiss Retry
  // before a click. Observe automatic recovery instead of competing with it.
  await Promise.all([waitForLiveStream(page), hostUp(page)]);
  await expect(page.getByTestId("connection-interrupted")).toHaveCount(0);
}

// With the host unreachable, a message is not written to it: the send takes
// it into the device's outbox, where it waits in line, and Edit gives the
// same words back to the field.
async function sendWaitsOnDevice(page: Page, text: string) {
  const writes: string[] = [];
  const watch = (request: Request) => {
    if (
      request.method() === "POST" &&
      /\/(send|steer|follow_up)$/.test(request.url())
    )
      writes.push(request.url());
  };
  page.on("request", watch);
  const editor = page.getByTestId("message-input");
  await expect(editor).toHaveValue(text);
  await page.getByTestId("send").click();
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(1);
  await expect(editor).toHaveValue("");
  await page.getByTestId("outbox-edit").click();
  await expect(page.getByTestId("outbox-cancel")).toHaveCount(0);
  await expect(editor).toHaveValue(text);
  page.off("request", watch);
  expect(writes).toEqual([]);
}

test("@resilience failed reads recover in place without claiming an empty catalog", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByRole("navigation")).toBeVisible();
  await page.getByTestId("fold-spaces").click();
  const ordinary = await workspaceId(page, "ordinary-dir");
  const ordinaryRow = () =>
    page.locator("main").getByTestId(`workspace-row-${ordinary}`);
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  await hostDown(page, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"schema_version":1}',
    }),
  );
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await expect(ordinaryRow()).toBeVisible();
  await restoreHostAndWaitForRecovery(page);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  await expect(ordinaryRow()).toBeVisible();
  await hostDown(page, (route) =>
    route.fulfill({ contentType: "application/json", body: "{" }),
  );
  await expect(ordinaryRow()).toBeVisible();
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
});

test("@resilience native discovery error retains previously verified content", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page.getByTestId("fold-spaces").click();
  const ordinary = await workspaceId(page, "ordinary-dir");
  const withoutMetadata = await workspaceId(page, "without-metadata");
  const row = (id: string) =>
    page.locator("main").getByTestId(`workspace-row-${id}`);
  const workspace = row(ordinary);
  const removed = row(withoutMetadata);
  const interruption = page.getByTestId("connection-interrupted");
  await expect(workspace).toBeVisible();
  await expect(removed).toBeVisible();
  await page.request.get("/fixture/scenario?value=error");
  await hostDown(page, (route) => route.continue());
  await expect(interruption).toHaveAttribute("data-state", "stale");
  await expect(interruption).toBeVisible();
  await expect(workspace).toBeVisible();

  // Change the native catalog during the outage so the recovered UI must
  // show fresh discovery, rather than just hiding the connection notice.
  await expect(
    await page.request.get(
      "/fixture/keep-workspaces?names=git-project,ordinary-dir",
    ),
  ).toBeOK();
  await expect(removed).toBeVisible();

  // Restoring discovery also lets the stream reconnect on its own. Retry
  // can disappear while Playwright is trying to click it.
  const [, restored] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/snapshot" &&
        response.ok(),
    ),
    (async () => {
      const restored = await page.request.get("/fixture/scenario?value=ready");
      await hostUp(page);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      return restored;
    })(),
  ]);
  await expect(restored).toBeOK();
  await expect(removed).toHaveCount(0);
  await expect(
    page.locator('[data-testid^="connection-"][data-state]'),
  ).toHaveCount(0);
  await expect(workspace).toBeVisible();
});

test("@resilience verified session retains workspaces when Retry fails and the host later recovers", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page.getByTestId("fold-spaces").click();
  const ordinary = await workspaceId(page, "ordinary-dir");
  const ordinaryRow = () =>
    page.locator("main").getByTestId(`workspace-row-${ordinary}`);
  await expect(ordinaryRow()).toBeVisible();
  await hostDown(page, (route) =>
    route.fulfill({ status: 500, body: "unavailable" }),
  );
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await expect(ordinaryRow()).toBeVisible();
  await restoreHostAndWaitForRecovery(page);
  // The host may drop the transport rather than returning a 5xx.
  let respondWith503 = false;
  await hostDown(page, (route) =>
    respondWith503
      ? route.fulfill({ status: 503, body: "daemon stopped" })
      : route.abort(),
  );
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await expect(ordinaryRow()).toBeVisible();
  // Retry while the outage is still in effect, with no window to recover
  // automatically between switching failure modes and pressing the button.
  respondWith503 = true;
  await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/snapshot" &&
        response.status() === 503,
    ),
    page.getByTestId("connection-retry").click(),
  ]);
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await expect(ordinaryRow()).toBeVisible();
  // Hold a real snapshot to model a slow recovery without changing the
  // fixture scenario (the `delay` scenario does not serve the event stream).
  const snapshotHold = "/fixture/snapshot-hold";
  expect((await page.request.get(`${snapshotHold}?action=arm`)).status()).toBe(
    204,
  );
  await Promise.all([
    waitForLiveStream(page),
    (async () => {
      await hostUp(page);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
    })(),
  ]);
  await expect
    .poll(async () => {
      const reply = await page.request.get(snapshotHold);
      return (await reply.json()).held;
    })
    .toBe(true);
  const [, released] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/snapshot" &&
        response.ok(),
    ),
    page.request.get(`${snapshotHold}?action=release`),
  ]);
  expect(released.status()).toBe(204);
  await expect(page.getByTestId("connection-interrupted")).toHaveCount(0);
  await expect(ordinaryRow()).toBeVisible();
});

test("@resilience expired session ends the live stream and reaches login even during a snapshot outage", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  const stream = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/events" &&
      response.request().resourceType() === "eventsource" &&
      response.ok(),
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page.getByTestId("fold-spaces").click();
  const ordinary = await workspaceId(page, "ordinary-dir");
  await expect(
    page.locator("main").getByTestId(`workspace-row-${ordinary}`),
  ).toBeVisible();
  await stream;
  await page.route("**/api/v1/snapshot", (route) =>
    route.fulfill({ status: 500, body: "unavailable" }),
  );
  const failed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/snapshot" &&
      response.status() === 500,
  );
  await noticeSnapshotChange(page);
  await failed;
  // The open stream proves the host reachable: a failed read is no outage.
  await expect(page.locator('[data-testid^="connection-"]')).toHaveCount(0);
  // Revocation now closes existing relays. Its 401 probe must clear the old
  // identity without waiting for tab focus or an explicit retry, even though
  // snapshot refreshes still fail.
  await page.request.get("/fixture/expire");
  await expect(page.getByTestId("github-sign-in")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("ordinary-dir");
});

test("@resilience populated native history remains readable during outage", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceConversations(page, "ordinary-dir");
  await page
    .locator('main [data-testid^="home-conversation-"]')
    .filter({ hasText: "Synteettinen viesti 0" })
    .click();
  await expect(page.locator("main")).toContainText("Synteettinen viesti 0");
  await hostDown(page, (route) =>
    route.fulfill({ status: 500, body: "unavailable" }),
  );
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("Synteettinen viesti 0");
  await restoreHostAndWaitForRecovery(page);
});

test("@resilience active conversation stays readable and blocks writes during snapshot outage", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  const editor = page.getByTestId("message-input");
  await expect(editor).toBeVisible();
  await editor.fill("Luonnos säilyy katkossa");
  await hostDown(page, (route) =>
    route.fulfill({ status: 500, body: "host stopped" }),
  );
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await expect(editor).toHaveValue("Luonnos säilyy katkossa");
  await expect(page.getByTestId("conversation-recheck")).toHaveCount(0);
  await expect(page.getByTestId("connection-retry")).toHaveCount(1);
  await sendWaitsOnDevice(page, "Luonnos säilyy katkossa");
  expect(
    await page
      .locator(".ah-composer .ah-control-reason")
      .evaluateAll((nodes) =>
        nodes.every(
          (node) =>
            getComputedStyle(node).display === "none" ||
            (node.getBoundingClientRect().width <= 1 &&
              getComputedStyle(node).overflow === "hidden"),
        ),
      ),
  ).toBe(true);
  // Rivillä: Send sits at the right end of the field's own bottom row.
  const row = await page.locator(".ah-cbox").evaluate((node) => {
    const box = node.getBoundingClientRect();
    const field = node.querySelector("textarea")?.getBoundingClientRect();
    const button = node
      .querySelector('button[data-testid="send"]')
      ?.getBoundingClientRect();
    if (!field || !button) throw new Error("composer geometry missing");
    return {
      below: button.top >= field.bottom - 1,
      inside: button.bottom <= box.bottom && button.right <= box.right,
      rightGap: box.right - button.right,
    };
  });
  expect(row.below && row.inside).toBe(true);
  expect(row.rightGap).toBeLessThan(16);
  await expect(page.getByTestId("conversation-stop")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  const composer = page.locator(
    ".ah-conversation-frame .ah-composer-stack > .ah-composer-hold > .ah-composer",
  );
  await expect(composer).toBeVisible();
  expect(
    await composer.evaluate((node) => node.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(844);
  expect(
    await composer.evaluate((node) => node.scrollHeight > node.clientHeight),
  ).toBe(false);
  await page.screenshot({
    path: "test-results/evidence/stale-conversation.png",
  });
  await restoreHostAndWaitForRecovery(page);
});

test("@resilience working composer has one outage warning and the send stays in the field row", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await openWorkspacePage(page, "ordinary-dir");
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await startEmptyConversation(page);
  const editor = page.getByTestId("message-input");
  await editor.fill("Näytä pitkä tuloste");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("send")).toHaveAttribute("data-mode", "steer");
  await editor.fill("Luonnos säilyy katkossa");
  await hostDown(page, (route) =>
    route.fulfill({ status: 500, body: "host stopped" }),
  );
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toHaveCount(1);
  expect(
    await page
      .locator(".ah-composer .ah-control-reason")
      .evaluateAll((nodes) =>
        nodes.every(
          (node) =>
            getComputedStyle(node).display === "none" ||
            (node.getBoundingClientRect().width <= 1 &&
              getComputedStyle(node).overflow === "hidden"),
        ),
      ),
  ).toBe(true);
  await sendWaitsOnDevice(page, "Luonnos säilyy katkossa");
  const inRow = await page.locator(".ah-cbox").evaluate((node) => {
    const editor = node.querySelector("textarea")?.getBoundingClientRect();
    const send = node
      .querySelector('button[data-testid="send"]')
      ?.getBoundingClientRect();
    if (!editor || !send) throw new Error("composer geometry missing");
    return send.top >= editor.bottom - 1;
  });
  expect(inRow).toBe(true);
  const accessibility = await new AxeBuilder({ page })
    .include(".ah-composer")
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await hostUp(page);
});

test("@resilience restored network retries a failed read without resending work", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByRole("navigation")).toBeVisible();
  await page.getByTestId("fold-spaces").click();
  const ordinary = await workspaceId(page, "ordinary-dir");
  const ordinaryRow = () =>
    page.locator("main").getByTestId(`workspace-row-${ordinary}`);
  await hostDown(page, (route) => route.abort());
  await expect(
    page.locator(
      '[data-testid^="connection-"][data-state][data-state="stale"]',
    ),
  ).toBeVisible();
  await hostUp(page);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(ordinaryRow()).toBeVisible();
});

test("@resilience an incomplete catalog does not claim a deep-linked conversation was deleted", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceConversations(page);
  const agentLink = page
    .locator('main [data-testid^="home-conversation-"]')
    .filter({ hasText: "Synteettinen viesti 0" });
  await expect(agentLink).toBeVisible();
  const href = await agentLink.getAttribute("href");
  if (!href || !/^\/agents\/pi:/.test(href))
    throw new Error("missing synthetic history link");
  await page.request.get("/fixture/scenario?value=partial");
  await page.goto(href);
  await expect(page.getByTestId("conversation-observation")).toHaveAttribute(
    "data-state",
    "unknown",
  );
  const warning = page.getByRole("main").getByRole("status");
  await expect(warning).toBeVisible();
  const retry = warning
    .getByRole("button")
    .and(page.getByTestId("notice-action"));
  await expect(retry).toBeVisible();
  await page.request.get("/fixture/scenario?value=ready");
  await retry.click();
  await expect(page.locator("main")).toContainText("Synteettinen viesti 0");
});

test("@resilience missing and partial observations can be refreshed without a reload", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  const live = waitForLiveStream(page);
  await page.locator('a[href*="code=42"]').click();
  await live;
  await page.getByTestId("fold-spaces").click();
  const ordinary = await workspaceId(page, "ordinary-dir");
  const bell = page.getByTestId("status-bell").filter({ visible: true });
  const panel = page.getByTestId("status-panel");
  const recovered = page.getByTestId(`workspace-row-${ordinary}`);
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  for (const [value, key] of [
    ["missing", "catalog-missing"],
    ["partial", "workspaces-partial"],
    ["empty", "workspaces-empty"],
  ]) {
    await page.request.get(`/fixture/scenario?value=${value}`);
    await noticeSnapshotChange(page);
    await bell.click();
    const notice = panel.locator(
      `[data-testid="status-item"][data-key="${key}"]`,
    );
    const retry = notice.getByRole("button");
    await expect(retry).toBeVisible();
    await page.request.get("/fixture/scenario?value=ready");
    if (await retry.isVisible()) {
      // A queued journal refresh can restore the catalog during the click;
      // disappearance is fine, but the final state must be recovered.
      await retry.click({ timeout: 2500 }).catch(() => {});
    }
    await expect(notice).toHaveCount(0);
    await expect(recovered).toBeVisible();
    if (await panel.isVisible()) await page.keyboard.press("Escape");
  }
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
});
