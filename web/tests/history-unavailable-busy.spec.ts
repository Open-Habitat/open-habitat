import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// A long conductor conversation that once failed to read stayed at "history
// unavailable" while the person's other agents worked: each of their writes
// is answered by a snapshot, and every snapshot cancelled the window's
// re-read before a read as long as this one could end. Its check waited on
// that read and so began nothing. The sessions are synthetic, in the
// reported shape (about 690 entries and 2.2 MB, two history pages).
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

async function login(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("github-sign-in")).toHaveCount(0);
}

/** Refuses the conversation's history reads until `allow`, then answers
 * each one only after longer than the time between two snapshots. */
async function slowHistory(page: Page, id: string) {
  const state = { refusing: true, delayed: 0 };
  await page.route(`**/api/v1/agents/${id}/history*`, async (route) => {
    if (state.refusing)
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          error: {
            code: "native_source_unavailable",
            message: "Request could not be completed",
            retryable: false,
            correlation_id: "req_00000000",
          },
        }),
      });
    state.delayed++;
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    await route.continue().catch(() => {});
  });
  return state;
}

/** Another agent of the person writes its history four times a second. */
function otherAgentWrites(page: Page) {
  let writing = true;
  let snapshots = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/snapshot") snapshots++;
  });
  const writer = (async () => {
    while (writing) {
      await page.request.get("/fixture/history?mode=append-other");
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  })();
  return {
    snapshots: () => snapshots,
    stop: async () => {
      writing = false;
      await writer;
    },
  };
}

test("@browser-conversation an unreadable long history's check waits for its read while other agents write", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await login(page);
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi/);
  await page.getByTestId("message-input").fill("pitkä keskustelu");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByText("Kysyit:").first()).toBeVisible();
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  expect(
    (
      await page.request.get(
        `/fixture/history?mode=conductor&id=${encodeURIComponent(id)}`,
      )
    ).status(),
  ).toBe(204);
  const history = await slowHistory(page, id);
  const others = otherAgentWrites(page);
  try {
    await page.reload();
    const banner = page.getByTestId("history-unavailable");
    await expect(banner).toContainText("Historiaa ei saada", {
      timeout: 30_000,
    });
    history.refusing = false;
    const before = others.snapshots();
    const check = banner.getByTestId("conversation-recheck");
    await check.click();
    await expect(check).toHaveText("Tarkistetaan…");
    // Still checking while its read runs, through the snapshots meanwhile.
    await page.waitForTimeout(1_500);
    await expect(check).toHaveText("Tarkistetaan…");
    await expect(banner).toHaveCount(0, { timeout: 20_000 });
    await expect(
      page.getByText("Viimeisin synteettinen vastaus.", { exact: true }),
    ).toBeVisible();
    expect(others.snapshots() - before).toBeGreaterThanOrEqual(2);
    expect(history.delayed).toBeGreaterThanOrEqual(1);
  } finally {
    await others.stop();
  }
});

// A terminal conversation's view has no check of its own: the reads after
// snapshots are what bring its history back, and they used to be cancelled
// by the next one.
test("@browser-conversation an unreadable long terminal history loads while other agents write", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const id = "pi:11111111-1111-4111-8111-111111111111";
  expect(
    (await page.request.get("/fixture/history?mode=conductor")).status(),
  ).toBe(204);
  await login(page);
  const history = await slowHistory(page, id);
  const others = otherAgentWrites(page);
  try {
    await page.goto(`/agents/${id}`);
    await expect(page.getByTestId("history-read-error")).toBeVisible({
      timeout: 30_000,
    });
    history.refusing = false;
    const before = others.snapshots();
    await expect(
      page.getByText("Viimeisin synteettinen vastaus.", { exact: true }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("history-read-error")).toHaveCount(0);
    expect(others.snapshots() - before).toBeGreaterThanOrEqual(2);
  } finally {
    await others.stop();
  }
});
