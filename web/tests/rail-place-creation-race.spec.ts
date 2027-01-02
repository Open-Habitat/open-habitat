import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspacePage, openWorkspaceSettings } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
});

test("Resources stays open as a pending conversation receives its native ID", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.request.get("/fixture/pi-state?value=usable");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceSettings(page, "ordinary-dir");
  await expect(page.getByTestId("workspace-path")).toBeVisible();
  await expect(page.getByTestId("place-resources")).toBeVisible();
  const workspace = new URL(page.url()).pathname;

  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  // The deferred conversation replaces the workspace before native creation.
  // Observe that commit and open Resources once the first send is in flight.
  await page.evaluate(() => {
    const pushState = history.pushState;
    history.pushState = function (...args) {
      pushState.apply(this, args);
      if (new URLSearchParams(location.search).get("conversation") !== "new")
        return;
      history.pushState = pushState;
      queueMicrotask(() => {
        document.body.dataset.placeRace = JSON.stringify({
          search: location.search,
          workspaceStillRendered: !!document.querySelector(
            '[data-testid="workspace-path"]',
          ),
        });
      });
    };
  });
  try {
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-place-race",
      JSON.stringify({
        search: "?conversation=new",
        workspaceStillRendered: false,
      }),
    );
    const writing = page.waitForRequest(
      (request) =>
        new URL(request.url()).pathname === "/api/v1/conversations" &&
        request.method() === "POST",
    );
    await page
      .getByTestId("message-input")
      .fill("Keep Resources open during my first send");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await writing;
    await page.getByTestId("place-resources").click();
    await expect(page.getByTestId("agent-resources")).toBeVisible();
    const statusPaths = new Set<string>();
    page.on("request", (request) => {
      statusPaths.add(new URL(request.url()).pathname);
    });
    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/conversations" &&
        response.request().method() === "POST",
    );
    release();
    const response = await created;
    expect(response.ok()).toBe(true);
    const { agent_id: id } = await response.json();
    await expect
      .poll(() =>
        statusPaths.has(
          `/api/v1/conversations/${encodeURIComponent(id.slice(3))}/status`,
        ),
      )
      .toBe(true);
    await expect(page).toHaveURL(/\/resources$/);
    await expect(page.getByTestId("agent-resources")).toBeVisible();
    await page.getByTestId("place-close").click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === workspace &&
        url.searchParams.get("conversation") === id,
    );
    await expect(page.getByTestId("message-input")).toBeEnabled();
  } finally {
    release();
  }
});
