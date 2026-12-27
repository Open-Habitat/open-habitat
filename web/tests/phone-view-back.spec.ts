import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.oh.localhost:${port}`;
const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });

test.use({
  baseURL: app,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

async function signIn(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  await openWorkspacePage(page, "ordinary-dir");
  await expect(
    page.getByTestId(/^(new-conversation|conversation-start)$/),
  ).toBeVisible();
}

test("@phone-view-back Back closes an open view on a phone and keeps the conversation", async ({
  page,
}) => {
  await signIn(page);
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page.getByTestId("message-input").fill("Show a synthetic view");
  await page.getByTestId("send").click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(page.locator(".ah-feed")).toContainText(
    'Kysyit: "Show a synthetic view"',
  );
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  const res = await page.request.get(
    `/fixture/view?target=${encodeURIComponent(id)}`,
  );
  expect(res.ok()).toBe(true);
  const viewId = ((await res.json()) as { view_id: string }).view_id;
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.locator(`[data-testid="view-offer"][data-view-id="${viewId}"]`),
  ).toBeVisible({ timeout: 15000 });
  await page
    .locator(`[data-testid="view-offer"][data-view-id="${viewId}"]`)
    .getByTestId("offer-open")
    .click();
  await expect(page.getByTestId("view-panel")).toBeVisible();
  const conversationUrl = page.url();
  await page.goBack();
  await expect(page.getByTestId("view-panel")).toHaveCount(0);
  expect(page.url()).toBe(conversationUrl);
  await expect(page.getByTestId("message-input")).toBeVisible();
});
