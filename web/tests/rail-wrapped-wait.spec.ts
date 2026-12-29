import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { noticeSnapshotChange, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

const RUN = "01m53wnktnxb4w2xgdd79a66de";
const row = (page: Page, section: string, id: string) =>
  page.getByTestId(section).getByTestId(`agent-item-${id}`);

async function openConversation(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto(`${hostOrigin}/workspaces`);
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  return await startEmptyConversation(page);
}

async function taskfleet(page: Page, id: string, status: string) {
  const uuid = id.replace(/^pi:/, "");
  expect(
    (
      await page.request.get(
        `/fixture/taskfleet?status=${status}&parent=${uuid}&workspace=ordinary-dir`,
      )
    ).ok(),
  ).toBe(true);
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.getByText("Fixture progress reply", { exact: true }),
  ).toBeVisible();
}

for (const kind of ["plain", "wrapped"] as const) {
  test(`@rail-running-after-done a ${kind} wait holds Running after the reply and hands over when it ends`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const id = await openConversation(page);
    await taskfleet(page, id, "running");
    await send(page, `fixture rail ${kind} wait`);
    await expect
      .poll(async () => {
        const snapshot = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        const agent = snapshot.agents.find(
          (a: { agent_id: string }) => a.agent_id === id,
        );
        return {
          reply_wait: agent?.reply_wait,
          wait: agent?.waiting_on?.[0],
        };
      })
      .toMatchObject({
        reply_wait: "live",
        wait: { kind: "taskfleet_wait", run_ids: [RUN], before_turn: true },
      });
    await expect(row(page, "rail-running", id)).toBeVisible();
    await expect(row(page, "rail-yours", id)).toHaveCount(0);

    await taskfleet(page, id, "done");
    await noticeSnapshotChange(page);
    await expect(row(page, "rail-yours", id)).toBeVisible({ timeout: 15000 });
    await expect(row(page, "rail-running", id)).toHaveCount(0);
  });
}

test("@rail-running-after-done a wait followed by work is counted while the wait child is alive", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const id = await openConversation(page);
  await taskfleet(page, id, "running");
  await send(page, "fixture rail wait then work");
  await expect
    .poll(async () => {
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      const agent = snapshot.agents.find(
        (a: { agent_id: string }) => a.agent_id === id,
      );
      return {
        reply_wait: agent?.reply_wait,
        waiting: agent?.waiting_on ?? [],
      };
    })
    .toMatchObject({
      reply_wait: "live",
      waiting: [{ kind: "taskfleet_wait", run_ids: [RUN] }],
    });
  await expect(row(page, "rail-running", id)).toBeVisible();
  await expect(row(page, "rail-yours", id)).toHaveCount(0);
});
