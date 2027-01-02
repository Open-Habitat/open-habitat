import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import {
  noticeSnapshotChange,
  openFold,
  openWorkspacePage,
  openWorkspaceSettings,
  workspaceId,
} from "./workspaces";

// A refresh reads the session beside the snapshot, not around it. These cases
// pin that shape and the fences that replace the serialized session reads:
// the snapshot renders only for the session's own web identity, and a 401 from
// either read opens login.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 720 },
});
const rail = (page: Page) =>
  page.getByRole("navigation").and(page.getByTestId("workspace-navigation"));
async function login(page: Page, user: "Alice" | "Bob" = "Alice") {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page
    .getByRole("link")
    .nth(user === "Alice" ? 0 : 1)
    .click();
  await expect(rail(page)).toContainText(user);
}
async function openWorkspace(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await login(page);
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceSettings(page, "ordinary-dir");
  await expect(
    page.getByRole("button").and(page.getByTestId("workspace-archive")),
  ).toBeEnabled();
}

// A write no longer rereads the snapshot (ADR 0023), so the explicit refresh
// is the trigger here.
test("@refresh-identity a refresh reads the session beside the snapshot", async ({
  page,
}) => {
  await openWorkspace(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let sessionStarted!: () => void;
  const sessionSeen = new Promise<void>((resolve) => {
    sessionStarted = resolve;
  });
  await page.route("**/auth/session", async (route) => {
    sessionStarted();
    await held;
    await route.continue().catch(() => {});
  });
  const snapshotStarted = page.waitForRequest("**/api/v1/snapshot");
  try {
    await noticeSnapshotChange(page);
    await sessionSeen;
    // The snapshot leaves while the session read is still unanswered.
    await snapshotStarted;
  } finally {
    release();
  }
  await expect(page.getByTestId("workspace-path")).toBeVisible();
  await expect(
    page.getByRole("button").and(page.getByTestId("account-menu-trigger")),
  ).toBeVisible();
});

test("@refresh-identity a snapshot for another identity than the session never renders", async ({
  page,
  context,
  browser,
}) => {
  // Bob's cookie, from a separate browser context.
  const other = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  try {
    const bobPage = await other.newPage();
    await bobPage.request.get("/fixture/scenario?value=ready");
    await login(bobPage, "Bob");
    const bobCookies = await other.cookies();
    await login(page, "Alice");
    // Reload as Alice. Hold the snapshot until the session read has answered
    // for Alice, then switch this context's cookie to Bob and answer the held
    // snapshot as Bob: the pair disagrees on identity.
    let swapped = false;
    let sessionReads = 0;
    let snapshotReads = 0;
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path === "/auth/session") sessionReads++;
      if (path === "/api/v1/snapshot") snapshotReads++;
    });
    const aliceSession = page.waitForResponse("**/auth/session");
    await page.route("**/api/v1/snapshot", async (route) => {
      if (swapped) return route.continue();
      swapped = true;
      await aliceSession;
      await context.addCookies(bobCookies);
      const response = await context.request.get("/api/v1/snapshot");
      await route.fulfill({ response }).catch(() => {});
    });
    await page.reload();
    await expect(rail(page)).toContainText("Bob");
    await expect(
      page.getByRole("button").and(page.getByTestId("account-menu-trigger")),
    ).toBeVisible();
    expect(swapped).toBe(true);
    // The mismatch was resolved by reading both again as Bob.
    expect(snapshotReads).toBeGreaterThanOrEqual(2);
    expect(sessionReads).toBeGreaterThanOrEqual(2);
    // Pairing Alice's session with Bob's snapshot would keep Alice's profile
    // and CSRF beside Bob's cookie: the account would name Alice and this
    // write would be refused.
    await openWorkspacePage(page, "ordinary-dir");
    await openWorkspaceSettings(page, "ordinary-dir");
    const write = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/v1/workspaces" &&
        r.request().method() === "POST",
    );
    await page
      .getByRole("button")
      .and(page.getByTestId("workspace-archive"))
      .click();
    expect((await write).ok()).toBe(true);
    await page.goto("/workspaces");
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await openFold(page, "spaces");
    await expect(
      page.locator('[data-testid^="workspace-row-"]').filter({
        hasText: "ordinary-dir",
      }),
    ).toHaveCount(0);
  } finally {
    await other.close();
  }
});

test("@refresh-identity a 401 session read beside a good snapshot opens login", async ({
  page,
}) => {
  await openWorkspace(page);
  await page.route("**/auth/session", (route) =>
    route.fulfill({ status: 401, body: "unauthorized" }),
  );
  await noticeSnapshotChange(page);
  await expect(
    page.getByRole("button").and(page.getByTestId("github-sign-in")),
  ).toBeVisible();
  await expect(page.getByTestId("workspace-navigation")).toHaveCount(0);
});

test("@refresh-identity workspace navigation does not reread the model catalog", async ({
  page,
}) => {
  const catalog: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/pi/models")
      catalog.push(request.method());
  });
  await openWorkspace(page);
  await expect(
    page.getByRole("button").and(page.getByTestId("conversation-start")),
  ).toBeEnabled();
  // Entry reads it for the sidebar's default and for the shared catalog.
  const atEntry = catalog.length;
  expect(atEntry).toBeGreaterThan(0);
  for (const name of ["git-project", "ordinary-dir"]) {
    await page
      .getByTestId("workspace-navigation")
      .getByTestId("place-spaces")
      .click();
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await openFold(page, "spaces");
    await page
      .getByTestId(`workspace-row-${await workspaceId(page, name)}`)
      .click();
    await expect(page).toHaveURL(/\/workspaces\/ws_/);
  }
  await page.waitForTimeout(300);
  expect(catalog.length).toBe(atEntry);
});

test("@refresh-identity a 401 session read wins over a failed snapshot read", async ({
  page,
}) => {
  await openWorkspace(page);
  await page.route("**/auth/session", (route) =>
    route.fulfill({ status: 401, body: "unauthorized" }),
  );
  await page.route("**/api/v1/snapshot", (route) => route.abort("failed"));
  await noticeSnapshotChange(page);
  await expect(
    page.getByRole("button").and(page.getByTestId("github-sign-in")),
  ).toBeVisible();
  await expect(page.getByTestId("workspace-navigation")).toHaveCount(0);
});

test("@refresh-identity reads that keep disagreeing on identity end unavailable", async ({
  page,
}) => {
  await openWorkspace(page);
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  let sessionReads = 0;
  await page.route("**/auth/session", async (route) => {
    sessionReads++;
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({
      response,
      json: { ...body, web_identity_id: "wid_example-other" },
    });
  });
  const report = page.waitForResponse("**/api/v1/client/load-failure");
  await page.reload();
  await expect(
    page
      .getByRole("heading")
      .and(page.getByTestId("workspaces-unavailable-title")),
  ).toBeVisible();
  await expect(page.getByTestId("workspace-navigation")).toHaveCount(0);
  await expect(
    page.getByRole("button").and(page.getByTestId("account-menu-trigger")),
  ).toHaveCount(0);
  await expect(page.getByTestId("landing-sign-in")).toBeVisible();
  // Let the diagnostic finish before advancing past its request deadline.
  const response = await report;
  await page.clock.runFor(16 * 60 * 1000);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  expect(sessionReads).toBe(3);
  await page.unroute("**/auth/session");
  await page.getByTestId("retry").click();
  await page.clock.runFor(1000);
  await expect(rail(page)).toBeVisible();
  expect(response.status()).toBe(204);
  expect(response.request().postDataJSON()).toMatchObject({
    read: "identity_pair",
    reason: "identity_mismatch",
    phase: "landing",
    outcome: "ongoing",
  });
});
