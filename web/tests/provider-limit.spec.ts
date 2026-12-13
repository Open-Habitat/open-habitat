import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test.beforeEach(async ({ page }) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
});

test("a provider limit in thinking is visible from the live journal and after reload", async ({
  page,
}) => {
  const verify = async () => {
    const turn = page.getByTestId("agent-turn").last();
    await expect(turn.getByTestId("provider-limit")).toBeVisible();
    await expect(turn.getByTestId("provider-limit")).toContainText(
      "4pm (America/Los_Angeles)",
    );
    await expect(turn.getByTestId("history-stage-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  };
  await page.getByTestId("message-input").fill("synthetic-limit-in-thinking");
  const send = page.getByTestId("send").and(page.locator('[data-mode="send"]'));
  await expect(send).toBeEnabled();
  // Without a history GET the first notice has to arrive in history.entry.
  const history = "**/api/v1/agents/*/history?*";
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(history, async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await send.click();
    await verify();
  } finally {
    // The app may have cancelled a held read after the journal caught up.
    await page.unrouteAll({ behavior: "ignoreErrors" });
    release();
  }
  await page.reload();
  await verify();
});

test("an approaching limit is visible on the running turn and stays visible after reload", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  const turn = page.getByTestId("agent-turn").last();
  const warning = turn.getByTestId("provider-usage-warning");
  const verifyWarning = async () => {
    await expect(warning).toBeVisible();
    await expect(warning).toContainText("84"); // provider utilization, not UI copy
    await expect(warning).toHaveCount(1);
    await expect(turn.locator('[data-reply-role="failed"]')).toHaveCount(0);
  };
  await page.getByTestId("message-input").fill("synthetic-usage-warning");
  const send = page.getByTestId("send").and(page.locator('[data-mode="send"]'));
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/agents/*/history?*", async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await send.click();
    await expect(turn.getByTestId("turn-progress")).toBeVisible();
    await expect(turn.getByTestId("turn-work-toggle")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await verifyWarning();
  } finally {
    await page.request.get("/fixture/scenario?value=ready");
    await page.unrouteAll({ behavior: "ignoreErrors" });
    release();
  }
  await expect(turn.locator('[data-reply-role="final"]')).toBeVisible();
  await verifyWarning();
  await page.reload();
  await expect(turn.getByTestId("history-stage-toggle")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await verifyWarning();
});
