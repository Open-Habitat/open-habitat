import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

const test = createHostTest(false);
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test("a delayed pre-creation snapshot cannot strand a renamed conversation in the placeholder row", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  const nav = page.getByTestId("workspace-navigation");
  await openWorkspacePage(page, "ordinary-dir");
  const start = page.getByTestId(/^(new-conversation|conversation-start)$/);
  await expect(start).toBeEnabled();

  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const before = await (await page.request.get("/api/v1/snapshot")).json();
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let intercepted = 0;
  await page.route("**/api/v1/snapshot", async (route) => {
    if (++intercepted !== 1) return route.continue();
    await held;
    await route.fulfill({ json: before });
  });
  try {
    await start.click();
    await expect(page).toHaveURL(/conversation=new$/);
    await page
      .getByTestId("message-input")
      .fill("Inspect the synthetic project");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
    const id = new URL(page.url()).searchParams.get("conversation") ?? "";
    await expect.poll(() => intercepted).toBe(1);
    const row = nav.getByTestId(`agent-item-${id}`);
    await expect(row).toBeVisible();
    await expect
      .poll(async () => {
        const snapshot = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        return snapshot.agents.find(
          (agent: { agent_id: string }) => agent.agent_id === id,
        )?.title.display;
      })
      .toBe("Inspect the synthetic project");

    await page.getByTestId("conversation-rename").click();
    const field = page.getByTestId("conversation-name-field");
    await field.fill("Chosen title");
    await field.press("Enter");
    await expect(field).toHaveCount(0);
    const missing = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/client/load-failure") &&
        response.request().postDataJSON().reason === "catalog_missing",
    );
    await page.clock.fastForward(6000);
    expect((await missing).status()).toBe(204);
    // Only the missing-catalog deadline needs a fake clock. Once the stale
    // read is released, journal invalidations may need a trailing refresh.
    await page.clock.resume();
    release();

    // No reload, navigation or manual refresh: the events that overtook the
    // old read must bring in the native title and the settled reply's mark.
    await expect(row).toContainText("Chosen title");
    await expect(row).toHaveAttribute("data-ball", "you");
    await expect(page.getByTestId("workspace-title")).toHaveText(
      "Chosen title",
    );
    await page.reload();
    await expect(row).toContainText("Chosen title");
    await expect(row).toHaveAttribute("data-ball", "you");
    await expect(page.getByTestId("workspace-title")).toHaveText(
      "Chosen title",
    );
  } finally {
    release();
    await page.unroute("**/api/v1/snapshot");
  }
});
