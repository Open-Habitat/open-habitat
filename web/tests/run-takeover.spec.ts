import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// A new conductor takes over the workers of the conversation it continues
// (open-habitat agent run update --current --run …): the run is then listed
// at the bottom of the new conversation as its own and no longer in the one
// that started it. Real gateway and daemon, synthetic Taskfleet, fake Pi.

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
test.beforeEach(async ({ page }) => {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});
test.afterEach(async ({ page }) => {
  await page.request.get("/fixture/taskfleet?status=none");
});

const runID = "01m53wnktnxb4w2xgdd79a66de";
const editor = (page: Page) => page.getByTestId("message-input");
const send = (page: Page) =>
  page.getByTestId("send").and(page.locator('[data-mode="send"]'));
const workers = (page: Page) =>
  page
    .getByRole("region")
    .and(page.getByTestId("background-work"))
    .getByRole("button")
    .and(page.getByTestId("background-spinoffs"));

async function answeredConversation(page: Page, text: string) {
  await page.goto("/workspaces");
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await editor(page).fill(text);
  await send(page).click();
  await expect(page.locator("main")).toContainText(`Kysyit: "${text}"`, {
    timeout: 20000,
  });
  return id;
}

async function listed(page: Page, id: string) {
  const reply = await page.request.get(`/api/v1/agents/${id}/spinoffs`);
  expect(reply.ok()).toBe(true);
  return ((await reply.json()).runs as { run_id: string }[]).map(
    (r) => r.run_id,
  );
}

test("@run-takeover a run taken over shows in the new conversation's worker list and leaves the old one", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByRole("navigation")).toBeVisible();
  const old = await answeredConversation(page, "käynnistä worker");
  const oldURL = page.url();
  // The old conductor started the worker.
  expect(
    (
      await page.request.get(
        `/fixture/taskfleet?parent=${old.slice(3)}&workspace=ordinary-dir&status=running`,
      )
    ).status(),
  ).toBe(204);
  await page.reload();
  await expect(workers(page)).toBeVisible({ timeout: 20000 });

  const next = await answeredConversation(page, "jatka yötä");
  await expect(workers(page)).toHaveCount(0);
  expect(await listed(page, next)).toEqual([]);

  // The new conductor runs the command during its turn's context.
  expect(
    (
      await page.request.get(
        `/fixture/take-over-runs?id=${encodeURIComponent(next)}&run=${runID}`,
      )
    ).status(),
  ).toBe(204);
  expect(await listed(page, next)).toEqual([runID]);
  expect(await listed(page, old)).toEqual([]);

  // It is the new conversation's own worker, opened from its list.
  await page.reload();
  await expect(workers(page)).toBeVisible({ timeout: 20000 });
  await workers(page).click();
  await expect(
    page
      .getByTestId("background-work")
      .getByRole("tabpanel")
      .getByTestId("spinoff-ui-test-ok"),
  ).toBeVisible();

  // The old conversation no longer lists it.
  await page.goto(oldURL);
  await expect(page.locator("main")).toContainText(
    'Kysyit: "käynnistä worker"',
  );
  await expect(workers(page)).toHaveCount(0);
});
