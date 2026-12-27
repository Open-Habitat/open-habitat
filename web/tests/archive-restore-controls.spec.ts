import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { expectHeaderRow, pressHeaderRow } from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});
answeringTaskfleet(test);

for (const width of [1280, 390]) {
  test(`@archive restore stays disabled and in place until the archive settles (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.request.get("/fixture/scenario?value=ready");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "ordinary-dir");
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const input = page.getByTestId("message-input");
    await input.fill("Synthetic archive geometry");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    const reply = page
      .locator('[data-testid="stage-reply"][data-reply-role="final"]')
      .last();
    await expect(reply).toContainText("Synthetic archive geometry");
    await expectHeaderRow(page, "archive", "enabled");
    const original = page.url();
    const id = new URL(original).searchParams.get("conversation");
    if (!id) throw new Error("Missing conversation id");
    let releaseWrite!: () => void;
    let releaseHelpers!: () => void;
    let releaseRestore!: () => void;
    const restoreWrite = new Promise<void>((resolve) => {
      releaseRestore = resolve;
    });
    const write = new Promise<void>((resolve) => {
      releaseWrite = resolve;
    });
    const helpers = new Promise<void>((resolve) => {
      releaseHelpers = resolve;
    });
    let writes = 0;
    await page.route("**/api/v1/workspaces", async (route) => {
      if (
        route.request().method() === "POST" &&
        route.request().postDataJSON()?.action === "conversation_archive"
      ) {
        writes++;
        await (route.request().postDataJSON().archived ? write : restoreWrite);
      }
      await route.continue();
    });
    await page.route(`**/api/v1/agents/${id}/spinoffs**`, async (route) => {
      await helpers;
      await route.fulfill({
        json: {
          schema_version: 1,
          parent_id: id,
          availability: "available",
          runs: [],
          transcripts: [],
          discarded_run_ids: [],
        },
      });
    });
    let releaseStatus!: () => void;
    const status = new Promise<void>((resolve) => {
      releaseStatus = resolve;
    });
    let statusReads = 0;
    await page.route(
      `**/api/v1/conversations/${id.slice(3)}/status**`,
      async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        statusReads++;
        await status;
        body.state = "accepted";
        body.run_active = true;
        await route.fulfill({ response, json: body });
      },
    );
    try {
      await pressHeaderRow(page, "archive");
      await expect(page).toHaveURL(/\/workspaces\/[^/?]+\?conversation=new$/);
      await expect.poll(() => writes).toBe(1);
      // Same document: return while the optimistic row is already archived,
      // but the host still has not received the write.
      await page.evaluate(() => history.back());
      await expect(page).toHaveURL(original);
      await page.setViewportSize({ width, height: 900 });
      const foot = page.getByTestId("archived-foot");
      const restore = foot.getByTestId("archived-foot-restore");
      await expect(restore).toBeDisabled();
      await expectHeaderRow(page, "restore", "disabled");
      await expect(page.getByTestId("archive-notice")).toHaveCount(0);
      await expect(reply).toBeInViewport();
      // A reopened live tail can briefly keep its old height. Sample the
      // archived view after that separate opening hold has been released.
      await expect
        .poll(() =>
          page
            .getByTestId("conversation-stream")
            .evaluate(
              (el) =>
                Number.parseFloat(
                  el.style.getPropertyValue("--ah-stream-hold"),
                ) || 0,
            ),
        )
        .toBe(0);
      const geometry = () =>
        foot.evaluate((el) => {
          const lastReply = document.querySelector(
            '[data-testid="stage-reply"][data-reply-role="final"]',
          );
          return [
            el.getBoundingClientRect().height,
            lastReply?.getBoundingClientRect().top,
          ];
        });
      const initial = await geometry();
      const stable = async () => {
        for (const [i, value] of (await geometry()).entries())
          expect(value).toBeCloseTo(initial[i] ?? Number.NaN, 0);
      };
      // A real controller event triggers a status reread; hold its reply
      // independently of the helper inventory and the archive write.
      expect((await page.request.get("/fixture/idle-stop")).status()).toBe(204);
      await expect.poll(() => statusReads).toBeGreaterThan(0);
      const inventory = page.waitForResponse((response) =>
        response.url().includes(`/agents/${id}/spinoffs`),
      );
      releaseHelpers();
      await inventory;
      await expect(restore).toBeDisabled();
      await stable();
      const statusResponse = page.waitForResponse((response) =>
        response.url().includes(`/conversations/${id.slice(3)}/status`),
      );
      releaseStatus();
      await statusResponse;
      await expectHeaderRow(page, "restore", "disabled");
      await expect(restore).toBeDisabled();
      await stable();
      const confirmed = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/api/v1/workspaces",
      );
      releaseWrite();
      expect((await confirmed).status()).toBe(200);
      await expect(restore).toBeEnabled();
      await expectHeaderRow(page, "restore", "enabled");
      await stable();
      expect(writes).toBe(1);
      await restore.click();
      await expect.poll(() => writes).toBe(2);
      await expect(restore).toBeDisabled();
      await expectHeaderRow(page, "restore", "disabled");
      await expect(input).toHaveCount(0);
      await stable();
      releaseRestore();
      await expect(foot).toHaveCount(0);
      await expect(input).toBeVisible();
    } finally {
      releaseRestore();
      releaseStatus();
      releaseHelpers();
      releaseWrite();
    }
  });
}
