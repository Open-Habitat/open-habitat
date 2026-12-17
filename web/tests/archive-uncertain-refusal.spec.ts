import type { Request } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { headerAction, prepareHeaderAction } from "./conversation-view";
import { expect, test } from "./worker-host";

const agent = "pi:11111111-1111-4111-8111-111111111111";
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
answeringTaskfleet(test);

// Archiving from a conversation's own view leaves for its workspace at once.
// The host's refusal can arrive before that navigation has rendered (the
// router commits it as a transition), which under load once dropped the
// error entirely. The refusal is forced here, and a throttled CPU holds the
// workspace render open while the reply lands.
test("@archive archive refusal shows in the workspace it left for and stays there", async ({
  page,
}) => {
  test.setTimeout(60000);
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
    if (
      request.method() !== "POST" ||
      request.postDataJSON()?.action !== "conversation_archive"
    )
      return route.fallback();
    archives.add(request);
    expect(request.postDataJSON()).toMatchObject({
      agent_id: agent,
      workspace_id: workspacePath.split("/").at(-1),
      archived: true,
    });
    return route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "control_uncertain", message: "synthetic refusal" },
      }),
    });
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
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(page.getByTestId("archive-notice")).toHaveCount(0);
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
});
