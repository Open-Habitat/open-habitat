import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

test("@lab a named immediate skill goal converges across tabs during its first turn", async ({
  page,
  context,
}) => {
  test.setTimeout(110_000);
  expect((await page.request.get("/fixture/immediate-goal")).status()).toBe(
    204,
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const ws = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "aurinkokello",
  );
  if (!ws) throw new Error("missing seeded workspace route");
  const landingURL = new URL(`/workspaces/${ws.workspace_id}`, page.url()).href;
  const goal = (tab: Page) =>
    tab.getByTestId("landing").getByTestId("starting-goal").first();
  await page.goto(landingURL);
  const goals = page.getByTestId(`fold-own:${ws.workspace_id}:goals`);
  if ((await goals.getAttribute("aria-expanded")) !== "true")
    await goals.click();
  await expect(page).toHaveURL(landingURL);
  // The URL can change before the workspace has loaded its start page.
  // Neither tab is testing cold-render latency.
  await expect(goal(page)).toBeVisible({ timeout: 25_000 });
  const second = await context.newPage();
  await second.goto(landingURL);
  const secondGoals = second.getByTestId(`fold-own:${ws.workspace_id}:goals`);
  if ((await secondGoals.getAttribute("aria-expanded")) !== "true")
    await secondGoals.click();
  await expect(goal(second)).toBeVisible({ timeout: 25_000 });
  const snap = await (await page.request.get("/api/v1/snapshot")).json();
  expect(snap.agents.length).toBeGreaterThanOrEqual(32);

  const create = "/api/v1/conversations";
  const created = page.waitForResponse(
    (r) => r.url().endsWith(create) && r.request().method() === "POST",
  );
  await goal(page).click();
  const response = await created;
  expect(response.ok()).toBe(true);
  const { agent_id: id } = await response.json();
  const row = (tab: Page) => tab.getByTestId(`agent-item-${id}`).first();
  const statusPath = `${create}/${id.slice(3)}/status`;
  const target = new URL(landingURL);
  target.searchParams.set("conversation", id);

  // Observe the named conversation before Pi has made its first native write.
  await expect(page.getByTestId("workspace-title")).toHaveText("Sihteeri", {
    timeout: 20_000,
  });
  for (const tab of [page, second]) {
    await expect(row(tab).getByTestId("agent-link")).toContainText("Sihteeri");
    await expect(row(tab).getByTestId("rail-mark")).toHaveAttribute(
      "data-state",
      "working",
      { timeout: 20_000 },
    );
  }
  await Promise.all([page.reload(), second.goto(target.href)]);
  for (const tab of [page, second]) {
    await expect(row(tab).getByTestId("rail-mark")).toHaveAttribute(
      "data-state",
      "working",
      { timeout: 20_000 },
    );
    await expect(row(tab).getByTestId("agent-link")).toContainText("Sihteeri");
    await expect(tab.getByTestId("workspace-title")).toHaveText("Sihteeri");
  }
  expect(await (await page.request.get(statusPath)).json()).toMatchObject({
    run_active: true,
    native_history: "missing",
  });
  expect(
    (await page.request.get("/fixture/immediate-goal?release=1")).status(),
  ).toBe(204);
});
