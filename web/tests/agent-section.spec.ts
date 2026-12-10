import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

// The agent places its own conversation after its reply (agent section
// update --current, here driven by the fixture as the conversation's Pi
// would run it during its turn). The choice belongs to that turn: the next
// one is judged afresh, and the person's Nosta wins over it.
const row = (page: Page, section: string, id: string) =>
  page.getByTestId(section).getByTestId(`agent-item-${id}`);

async function choose(page: Page, id: string, section: string) {
  // The turn is running once the stop button shows; the daemon accepts the
  // choice only during the conversation's own running turn.
  await expect
    .poll(
      async () =>
        (
          await page.request.get(
            `/fixture/agent-section?id=${encodeURIComponent(id)}&section=${section}`,
          )
        ).status(),
      { timeout: 15000 },
    )
    .toBe(204);
}

async function openConversation(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto(`${hostOrigin}/workspaces`);
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  return new URL(page.url()).searchParams.get("conversation") ?? "";
}

test("@agent-section a progress reply defaults to running until its wait wakes the agent", async ({
  page,
}) => {
  test.setTimeout(120000);
  const id = await openConversation(page);
  await page.getByTestId("message-input").fill("fixture rail wake wait");
  await page.getByTestId("send").click();
  await expect(
    page.getByText("Fixture progress reply", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/snapshot");
      const snapshot = await response.json();
      return snapshot.agents?.find(
        (a: { agent_id: string }) => a.agent_id === id,
      )?.reply_wait;
    })
    .toBe("live");
  const process = page.getByTestId("background-processes");
  await expect(process).toBeVisible();
  await expect(row(page, "rail-running", id)).toBeVisible();
  await expect(row(page, "rail-yours", id)).toHaveCount(0);
  await process.click();
  await page
    .getByTestId("process-open")
    .and(page.locator('[data-process-id="proc_a11a"]'))
    .click();
  const dialog = page.getByTestId("process-dialog");
  await dialog
    .getByTestId(/^(stop-process|process-stop)$/)
    .filter({ visible: true })
    .click();
  await expect(
    page.getByText("Fixture wake reply", { exact: true }),
  ).toBeVisible();
  await expect(row(page, "rail-yours", id)).toBeVisible();
});

test("@agent-section the agent's quiet choice holds its reply in Hiljaiset until the next turn", async ({
  page,
}) => {
  test.setTimeout(120000);
  const id = await openConversation(page);
  await page.getByTestId("message-input").fill("hidas laita hiljaisiin");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await choose(page, id, "quiet");
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 60000,
  });
  // Without the choice a finished reply waits in Sinun vuorosi. The rail
  // learns of the turn's end from its own status, which may trail the
  // composer.
  await expect(row(page, "rail-quiet", id)).toBeVisible({ timeout: 30000 });
  await expect(row(page, "rail-yours", id)).toHaveCount(0);
  // It stays there through a reload: the person's daemon keeps the choice.
  await page.reload();
  await expect(row(page, "rail-quiet", id)).toBeVisible({ timeout: 15000 });

  // The person's own Nosta wins over the agent's choice.
  const quiet = row(page, "rail-quiet", id);
  await quiet.hover();
  await quiet.getByTestId("rail-raise-conversation").click();
  await expect(row(page, "rail-yours", id)).toBeVisible();
  await page.getByTestId("rail-yours").getByTestId(`agent-item-${id}`).hover();
  await row(page, "rail-yours", id)
    .getByTestId("rail-lower-conversation")
    .click();
  await expect(row(page, "rail-quiet", id)).toBeVisible();

  // The person writes: a new turn, whose reply claims their turn as usual.
  await page.getByTestId("message-input").fill("toinen");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect(row(page, "rail-yours", id)).toBeVisible({ timeout: 15000 });
});

async function setWake(page: Page, id: string) {
  const at = new Date(Date.now() + 2 * 864e5)
    .toISOString()
    .replace(/\.\d+Z$/, "Z");
  await expect
    .poll(
      async () =>
        (
          await page.request.get(
            `/fixture/wake?id=${encodeURIComponent(id)}&at=${encodeURIComponent(at)}&note=${encodeURIComponent("Synthetic wake")}`,
          )
        ).status(),
      { timeout: 15000 },
    )
    .toBe(204);
}

test("@agent-section a wake-only reply defaults to Quiet, but explicit section choices and personal marks win", async ({
  page,
}) => {
  test.setTimeout(120000);
  // Default: a wake set in the turn, no section choice.
  const id = await openConversation(page);
  await page.getByTestId("message-input").fill("hidas wake default");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await setWake(page, id);
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 60000,
  });
  const quiet = row(page, "rail-quiet", id);
  await expect(quiet).toBeVisible({ timeout: 30000 });
  await expect(quiet.getByTestId("rail-wake-time")).toBeVisible();
  await quiet.hover();
  await quiet.getByTestId("rail-raise-conversation").click();
  await expect(row(page, "rail-yours", id)).toBeVisible();
  await row(page, "rail-yours", id).hover();
  await row(page, "rail-yours", id)
    .getByTestId("rail-lower-conversation")
    .click();
  await expect(quiet).toBeVisible();

  // Explicit running still holds.
  await page.getByTestId("message-input").fill("hidas wake running");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await choose(page, id, "running");
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 60000,
  });
  await expect(row(page, "rail-running", id)).toBeVisible({ timeout: 30000 });
  await expect(row(page, "rail-yours", id)).toHaveCount(0);

  // The agent's explicit yours wins over the wake: it asks or reports.
  await page.getByTestId("message-input").fill("hidas wake yours");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  await choose(page, id, "yours");
  await expect(page.getByTestId("composer-stop")).toHaveCount(0, {
    timeout: 60000,
  });
  await expect(row(page, "rail-yours", id)).toBeVisible({ timeout: 30000 });
  await expect(row(page, "rail-running", id)).toHaveCount(0);

  // So does the person's Ei nyt, which moves the row to Hiljaiset.
  await row(page, "rail-yours", id).hover();
  await row(page, "rail-yours", id)
    .getByTestId("rail-not-now-conversation")
    .click();
  await expect(row(page, "rail-quiet", id)).toBeVisible();
});
