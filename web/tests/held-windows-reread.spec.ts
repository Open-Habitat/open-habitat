import type { Request } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspaceConversations } from "./workspaces";

// The page holds the conversations it has shown. While another agent of the
// person writes, each write is answered by a snapshot, and the page used to
// read every held conversation again at each one: the read of the
// conversation being opened waited behind them. A held conversation that is
// not shown is now read when it is opened, and then the daemon answers that
// the page it holds is still the newest (304) without reading the file again.
// The writes are stepped one by one so their invalidations settle while the
// conversation is held; a write still landing around reopening could ask for
// a second read and make the one-read check race the host's speed.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});
test.afterEach(async ({ page }) => {
  await page.request.get("/fixture/history?mode=remove-other");
});

const held = "pi:11111111-1111-4111-8111-111111111111";

test("@browser-conversation a held conversation is not read while another agent writes, and opens with a 304", async ({
  page,
}) => {
  test.setTimeout(90_000);
  expect(
    (await page.request.get("/fixture/history?mode=tool-heavy")).status(),
  ).toBe(204);
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("github-sign-in")).toHaveCount(0);

  const reads: { status: number; at: number }[] = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname === `/api/v1/agents/${held}/history`)
      reads.push({ status: response.status(), at: Date.now() });
  });

  // Shown once, then held while another conversation is open.
  await page.goto(`/agents/${held}`);
  const feed = page.locator(".ah-feed");
  await expect(feed).toContainText("Synthetic reply 149.");
  // Open the draft without replacing the document that holds the history.
  await page.getByTestId("conversation-workspace").click();
  await page.getByTestId("conversation-start").click();
  await expect(page).toHaveURL(/conversation=new$/);
  await page.getByTestId("message-input").fill("toinen keskustelu");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByText("Kysyit:").first()).toBeVisible();

  let snapshotRequest = 0;
  let snapshotApplied = 0;
  const snapshotOf = new WeakMap<Request, number>();
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/snapshot")
      snapshotOf.set(request, ++snapshotRequest);
  });
  page.on("response", (response) => {
    if (new URL(response.url()).pathname !== "/api/v1/snapshot") return;
    const number = snapshotOf.get(response.request());
    if (number)
      void response.finished().then(() => {
        snapshotApplied = Math.max(snapshotApplied, number);
      });
  });
  const quiet = reads.length;
  // Another agent writes four times. Wait for the snapshot its invalidation
  // asks for to finish while the held conversation is not shown, so no later
  // write or invalidation can land around reopening.
  for (let write = 0; write < 4; write++) {
    const before = snapshotRequest;
    expect(
      (await page.request.get("/fixture/history?mode=append-other")).status(),
    ).toBe(204);
    await expect
      .poll(() => snapshotApplied, { timeout: 30_000 })
      .toBeGreaterThan(before);
    // Let the response body's parse and store reconciliation run while the
    // held conversation is still hidden.
    await page.evaluate(() => 0);
  }
  // No read of the held conversation while it is not shown.
  expect(reads.length).toBe(quiet);

  // Opened again in the page, it is read at most once, and its file has
  // not changed: the daemon answers 304 and the held entries stay.
  // Open it through the workspace page in this same document: no reload,
  // the window stays held. Walking browser history across the draft entry
  // can step past the synthetic document's first entry into the page
  // visited before it.
  await page.getByTestId("conversation-workspace").click();
  await openWorkspaceConversations(page);
  const heldRow = page.getByTestId(`home-conversation-${held}`);
  await expect(heldRow).toBeVisible();
  await heldRow.click();
  await expect(page).toHaveURL(new RegExp(`/agents/${held}`));
  await expect(feed).toContainText("Synthetic reply 149.");
  await expect.poll(() => reads.length).toBe(quiet + 1);
  expect(reads.at(-1)?.status).toBe(304);
  await page.waitForTimeout(1_500);
  expect(reads.length).toBe(quiet + 1);
  await expect(feed).toContainText("Synthetic prompt 100");
});
