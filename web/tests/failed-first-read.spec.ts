import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.oh.localhost:${port}`;
test.use({
  baseURL: app,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
});

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

test("a failed first view list read recovers without a reload", async ({
  page,
}) => {
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  const offered = await page.request.get(
    `/fixture/view?target=${encodeURIComponent(id)}&native=1`,
  );
  expect(offered.status()).toBe(200);
  await expect(page.getByTestId("view-offer")).toHaveCount(1);

  let reads = 0;
  await page.route(
    (url) => url.pathname === "/api/v1/views",
    async (route) => {
      reads++;
      if (reads === 1)
        await route.fulfill({ status: 503, body: "unavailable" });
      else await route.continue();
    },
  );
  await page.reload();
  await expect(page.getByTestId("view-offer")).toBeVisible();
  expect(reads).toBeGreaterThanOrEqual(2);
});

test("a page loaded while the Pi status read fails shows no connection and recovers by itself", async ({
  page,
}) => {
  await signIn(page);
  let fail = true;
  let reads = 0;
  await page.route("**/api/v1/onboarding/pi/status", async (route) => {
    reads++;
    if (fail) return route.fulfill({ status: 503, body: "unavailable" });
    await route.continue();
  });
  await page.reload();
  await expect(page.getByTestId("workspaces-unavailable-title")).toBeVisible();
  await expect(page.getByTestId("github-sign-in")).toHaveCount(0);
  await expect(
    page.getByRole("heading").and(page.getByTestId("pi-sign-in-title")),
  ).toHaveCount(0);
  fail = false;
  await expect(
    page.getByRole("navigation").getByTestId("workspace-ordinary-dir"),
  ).toBeVisible({ timeout: 10_000 });
  expect(reads).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId("workspaces-unavailable-title")).toHaveCount(0);
});

test("the Retry button wakes a waiting Pi status read", async ({ page }) => {
  await signIn(page);
  let fail = true;
  await page.route("**/api/v1/onboarding/pi/status", async (route) => {
    if (fail) return route.fulfill({ status: 503, body: "unavailable" });
    await route.continue();
  });
  await page.reload();
  await expect(page.getByTestId("workspaces-unavailable-title")).toBeVisible();
  await page.clock.pauseAt(new Date());
  fail = false;
  await page.getByTestId("retry").click();
  await expect(
    page.getByRole("navigation").getByTestId("workspace-ordinary-dir"),
  ).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId("workspaces-unavailable-title")).toHaveCount(0);
});

test("a failed first model read enables the New conversation control without a reload", async ({
  page,
}) => {
  let modelReads = 0;
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() === "GET") {
      modelReads++;
      if (modelReads <= 2)
        return route.fulfill({ status: 503, body: "unavailable" });
    }
    await route.continue();
  });
  await signIn(page);
  const start = page
    .getByRole("navigation")
    .getByTestId("workspace-start-ordinary-dir");
  await expect(start).toBeEnabled({ timeout: 10_000 });
  await expect.poll(() => modelReads).toBeGreaterThanOrEqual(4);
});

test("a lasting model read failure explains itself and can be rechecked", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() === "GET" && fail)
      return route.fulfill({ status: 503, body: "unavailable" });
    await route.continue();
  });
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  const blocked = page.locator('[data-service-status="info"]');
  await expect(blocked).toBeVisible({ timeout: 10_000 });
  fail = false;
  await blocked.getByRole("button").click();
  await expect(blocked).toHaveCount(0);
  await expect(page.getByTestId("conversation-start")).toBeEnabled();
});
