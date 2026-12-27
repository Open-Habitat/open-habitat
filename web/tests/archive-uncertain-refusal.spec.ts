import type { Page, Request, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { headerAction, prepareHeaderAction } from "./conversation-view";
import { expect, test } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const agent = "pi:11111111-1111-4111-8111-111111111111";
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
answeringTaskfleet(test);

async function openConversation(page: Page) {
  expect((await page.request.get("/fixture/history?mode=ready")).status()).toBe(
    204,
  );
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto(`/agents/${agent}`);
  // The native census can be momentarily unknown on a loaded host; that is
  // not a refusal, so look again from a fresh view.
  for (let attempt = 0; ; attempt++) {
    try {
      await prepareHeaderAction(page);
      await expect(headerAction(page, "archive")).toBeEnabled({
        timeout: 10000,
      });
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      await page.reload();
    }
  }
  const workspaceLink = page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir");
  const workspacePath = (await workspaceLink.getAttribute("href")) ?? "";
  expect(workspacePath).toMatch(/^\/workspaces\/[^/?]+$/);
  const workspaceURL = new URL(workspacePath, hostOrigin).href;
  return { workspaceLink, workspacePath, workspaceURL };
}

function isArchive(request: Request) {
  return (
    request.method() === "POST" &&
    request.postDataJSON()?.action === "conversation_archive"
  );
}

function refuseArchive(route: Route) {
  return route.fulfill({
    status: 409,
    contentType: "application/json",
    body: JSON.stringify({
      error: { code: "control_uncertain", message: "synthetic refusal" },
    }),
  });
}

// A fast refusal and a slow render must not strand the message behind the
// transition out of the conversation.
test("@archive archive refusal shows in the workspace it left for and stays there", async ({
  page,
}) => {
  test.setTimeout(60000);
  const { workspaceLink, workspacePath, workspaceURL } =
    await openConversation(page);
  const archives = new Set<Request>();
  let responseStatus: number | undefined;
  let responseFinished = false;
  page.on("response", (response) => {
    if (archives.has(response.request())) responseStatus = response.status();
  });
  page.on("requestfinished", (request) => {
    if (archives.has(request)) responseFinished = true;
  });
  await page.route("**/api/v1/workspaces", (route) => {
    const request = route.request();
    if (!isArchive(request)) return route.fallback();
    archives.add(request);
    expect(request.postDataJSON()).toMatchObject({
      agent_id: agent,
      workspace_id: workspacePath.split("/").at(-1),
      archived: true,
    });
    return refuseArchive(route);
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
  try {
    await headerAction(page, "archive").click();
    await expect(page).toHaveURL(workspaceURL);
    await expect(page.getByTestId("archive-error")).toBeVisible({
      timeout: 15000,
    });
  } catch (error) {
    // Observe the transport without waiting on it before checking the UI:
    // doing so would change the ordering that this test aims to exercise.
    console.error("Archive refusal transport:", {
      intercepted: archives.size,
      responseStatus,
      responseFinished,
    });
    throw error;
  } finally {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  }
  expect(archives.size).toBe(1);
  expect(responseStatus).toBe(409);
  // The refusal stays in the destination rather than flashing mid-transition.
  await page.waitForTimeout(1000);
  await expect(page.getByTestId("archive-error")).toBeVisible();
  await expect(page).toHaveURL(workspaceURL);
  // Client-side navigation, not a reload that would erase all app state.
  await workspaceLink.click();
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(page.getByTestId("archive-notice")).toHaveCount(0);
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
});

test("@archive a stale observation refreshes the list and lets the person retry", async ({
  page,
}) => {
  await openConversation(page);
  let attempts = 0;
  await page.route("**/api/v1/workspaces", (route) => {
    if (!isArchive(route.request())) return route.fallback();
    if (++attempts !== 1) return route.fallback();
    return route.continue({
      postData: {
        ...route.request().postDataJSON(),
        observation_token: "obs_stale123",
      },
    });
  });
  const refused = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/workspaces") &&
      isArchive(response.request()),
  );
  const refreshed = refused.then(() =>
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/snapshot") && response.ok(),
    ),
  );
  await headerAction(page, "archive").click();
  expect((await (await refused).json()).error.code).toBe("archive_stale");
  await refreshed;
  await expect(page.getByTestId("archive-error")).toBeVisible();
  await expect(page.getByTestId(`agent-item-${agent}`)).toBeVisible();
  expect(attempts).toBe(1);
  await page.getByTestId(`agent-item-${agent}`).click();
  await prepareHeaderAction(page);
  const archived = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/workspaces") &&
      isArchive(response.request()),
  );
  await headerAction(page, "archive").click();
  expect((await (await archived).json()).archive).toBe("archived");
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  await expect(page.getByTestId(`agent-item-${agent}`)).toHaveCount(0);
  expect(attempts).toBe(2);
});

// A handoff holds the archive while it settles, then archives the source
// itself: what was refused has happened, so its warning has to go.
test("@archive a refusal goes when the conversation is archived after all", async ({
  page,
}) => {
  await openConversation(page);
  let held = true;
  await page.route("**/api/v1/workspaces", (route) => {
    if (!held || !isArchive(route.request())) return route.fallback();
    held = false;
    return route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "handoff_in_progress" } }),
    });
  });
  await headerAction(page, "archive").click();
  await expect(page.getByTestId("archive-error")).toBeVisible();
  const { agents } = await (await page.request.get("/api/v1/snapshot")).json();
  const observed = agents.find(
    (a: { agent_id: string }) => a.agent_id === agent,
  );
  expect(observed.archive).toBe("active");
  await page.waitForTimeout(1000);
  await expect(page.getByTestId("archive-error")).toBeVisible();
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const archived = await page.request.post("/api/v1/workspaces", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": csrf,
    },
    data: {
      action: "conversation_archive",
      agent_id: agent,
      workspace_id: observed.workspace_id,
      observation_token: observed.observation_token,
      archived: true,
      previous_archive: "active",
      client_command_id: crypto.randomUUID(),
    },
  });
  expect(archived.ok(), await archived.text()).toBe(true);
  await expect(page.getByTestId(`agent-item-${agent}`)).toHaveCount(0);
  await expect(page.getByTestId("archive-notice")).toHaveCount(0);
});

test("@archive the workspace is rendered before the archive request leaves", async ({
  page,
}) => {
  const { workspaceURL } = await openConversation(page);
  let release!: () => void;
  const heldReply = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/workspaces", async (route) => {
    if (!isArchive(route.request())) return route.fallback();
    await heldReply;
    return refuseArchive(route);
  });
  // Observe the DOM at dispatch, not at a Playwright poll after React had a
  // chance to run deferred work. Changing the address alone isn't leaving.
  await page.evaluate(() => {
    const fetch = window.fetch;
    window.fetch = (input, init) => {
      if (
        input === "/api/v1/workspaces" &&
        typeof init?.body === "string" &&
        JSON.parse(init.body).action === "conversation_archive"
      ) {
        document.body.dataset.archiveDeparted = String(
          !!document.querySelector('[data-testid="workspace-path"]'),
        );
      }
      return fetch(input, init);
    };
  });
  try {
    await headerAction(page, "archive").click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-archive-departed",
      "true",
      { timeout: 5000 },
    );
    await expect(page).toHaveURL(workspaceURL);
  } finally {
    release();
  }
  await expect(page.getByTestId("archive-error")).toBeVisible();
});
