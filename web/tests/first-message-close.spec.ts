import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest();

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

async function signIn(page: Page, newShell = false) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  if (newShell) {
    const { csrf } = (await (
      await page.request.get("/auth/session")
    ).json()) as {
      csrf: string;
    };
    const put = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": csrf,
      },
      data: { experimental: { "new-shell": true } },
    });
    expect(put.ok()).toBe(true);
    await page.goto("/workspaces");
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    const snapshot = (await (
      await page.request.get("/api/v1/snapshot")
    ).json()) as { workspaces: { workspace_id: string; name: string }[] };
    const ordinary = snapshot.workspaces.find((w) => w.name === "ordinary-dir");
    expect(ordinary).toBeTruthy();
    if (!ordinary) return;
    await page
      .locator(
        `[data-testid="workspace-row-${ordinary.workspace_id}"] a, a[data-testid="workspace-row-${ordinary.workspace_id}"]`,
      )
      .first()
      .click();
  } else
    await page
      .getByRole("navigation")
      .getByTestId("workspace-ordinary-dir")
      .click();
  await expect(
    page.getByTestId(/^(new-conversation|conversation-start)$/),
  ).toBeVisible();
}

for (const newShell of [false, true]) {
  test(`@first-message-close a new conversation's first message survives closing the tab while it opens${
    newShell ? " with the new shell" : ""
  }`, async ({ page, context }) => {
    test.setTimeout(60000);
    await signIn(page, newShell);
    const workspaceUrl = page.url();
    // Keep the fixture page out of the app while the creation tab lives.
    await page.goto("about:blank");
    const tab = await context.newPage();
    await tab.goto(workspaceUrl);
    await expect(
      tab.getByTestId(/^(new-conversation|conversation-start)$/),
    ).toBeVisible();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let fetched!: (id: string) => void;
    const created = new Promise<string>((resolve) => (fetched = resolve));
    let done!: () => void;
    const aborted = new Promise<void>((resolve) => (done = resolve));
    await tab.route("**/api/v1/conversations", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const response = await route.fetch();
      fetched(((await response.json()) as { agent_id: string }).agent_id);
      await held;
      await route.abort().catch(() => {});
      done();
    });
    await tab.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(tab).toHaveURL(/conversation=new/);
    const message = "Synthetic first message before the tab closed";
    await tab.getByTestId("message-input").fill(message);
    await tab
      .getByTestId("send")
      .and(tab.locator('[data-mode="send"]'))
      .click();
    await expect(tab.getByTestId("waiting-message")).toContainText(message);
    const agentId = await created;
    // The host has created the conversation, but its reply never reached the
    // tab, and the tab goes away with its session storage.
    release();
    await aborted;
    await tab.close();

    const reopened = await context.newPage();
    await reopened.goto("/workspaces");
    await expect(reopened).toHaveURL(new RegExp(`conversation=${agentId}`), {
      timeout: 20000,
    });
    const field = reopened.getByTestId("message-input");
    const sent = reopened.getByTestId("user-content");
    await expect
      .poll(
        async () =>
          (await field.inputValue()).includes(message) ||
          (await sent.allTextContents()).some((t) => t.includes(message)),
        { timeout: 20000 },
      )
      .toBe(true);
    // Sent once, or left once in the field; never both and never twice.
    await reopened.waitForTimeout(1500);
    const draft = (await field.inputValue()).includes(message);
    const copies = (await sent.allTextContents()).filter((t) =>
      t.includes(message),
    ).length;
    expect(copies).toBeLessThanOrEqual(1);
    expect(copies === 1 && draft).toBe(false);
    expect(copies === 1 || draft).toBe(true);
  });
}

test("@first-message-close a first message with no workspace survives closing the tab while it opens", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await signIn(page, true);
  await page.goto("about:blank");
  const tab = await context.newPage();
  let workspaceCreated = false;
  await tab.route("**/api/v1/snapshot", async (route) => {
    if (workspaceCreated) return route.continue();
    const response = await route.fetch();
    const body = (await response.json()) as {
      workspaces: unknown[];
      agents: unknown[];
    };
    body.workspaces = [];
    body.agents = [];
    try {
      await route.fulfill({ response, json: body });
    } catch {
      // The page may have navigated meanwhile.
    }
  });
  await tab.route("**/api/v1/workspaces", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    workspaceCreated = true;
    await route.fulfill({ response });
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  let fetched!: (id: string) => void;
  const created = new Promise<string>((resolve) => (fetched = resolve));
  let done!: () => void;
  const aborted = new Promise<void>((resolve) => (done = resolve));
  await tab.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    fetched(((await response.json()) as { agent_id: string }).agent_id);
    await held;
    await route.abort().catch(() => {});
    done();
  });
  await tab.goto("/");
  await expect(tab.getByTestId("first-conversation")).toBeVisible();
  const message = "Synthetic first message from a fresh account";
  await tab.getByTestId("message-input").fill(message);
  await tab.getByTestId("send").and(tab.locator('[data-mode="send"]')).click();
  const agentId = await created;
  release();
  await aborted;
  await tab.close();

  const reopened = await context.newPage();
  await reopened.goto("/workspaces");
  await expect(reopened).toHaveURL(new RegExp(`conversation=${agentId}`), {
    timeout: 20000,
  });
  const field = reopened.getByTestId("message-input");
  const sent = reopened.getByTestId("user-content");
  await expect
    .poll(
      async () =>
        (await field.inputValue()).includes(message) ||
        (await sent.allTextContents()).some((t) => t.includes(message)),
      { timeout: 20000 },
    )
    .toBe(true);
  await reopened.waitForTimeout(1500);
  const draft = (await field.inputValue()).includes(message);
  const copies = (await sent.allTextContents()).filter((t) =>
    t.includes(message),
  ).length;
  expect(copies).toBeLessThanOrEqual(1);
  expect(copies === 1 && draft).toBe(false);
  expect(copies === 1 || draft).toBe(true);
});
