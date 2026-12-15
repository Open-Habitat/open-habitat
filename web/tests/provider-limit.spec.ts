import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  timezoneId: "Europe/Helsinki",
});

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
      "klo 16.00 (America/Los_Angeles). Päivämäärä ei ole tiedossa.",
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

for (const width of [1440, 320]) {
  test(`a failed turn's inline usage limit fits the reply column at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page
      .getByTestId("message-input")
      .fill("synthetic-provider-limit-error");
    const send = page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'));
    await send.click();

    const verify = async () => {
      const turn = page.getByTestId("agent-turn").last();
      const reply = turn.locator('[data-reply-role="failed"] > .ah-message');
      const warning = turn.getByTestId("provider-limit");
      await expect(reply).toBeVisible();
      await expect(warning).toHaveAttribute("data-service-status", "info");
      await expect(warning).toContainText("Tiedoksi");
      await expect(warning).toContainText("Käyttöraja täyttyi: Claude-tilaus");
      await expect(warning).toContainText(
        "klo 16.00. Päivämäärä ja aikavyöhyke eivät ole tiedossa.",
      );
      const card = await reply.boundingBox();
      const notice = await warning.boundingBox();
      if (!card || !notice) throw new Error("Missing failed turn geometry");
      expect(notice.width, "notice width vs. failed reply").toBeCloseTo(
        card.width,
        0,
      );
      expect(notice.x).toBeCloseTo(card.x, 0);
      expect(notice.x + notice.width).toBeLessThanOrEqual(width);
      expect(notice.y).toBeGreaterThanOrEqual(card.y + card.height);
      expect(
        await warning.evaluate((element) => element.scrollWidth),
      ).toBeLessThanOrEqual(Math.ceil(notice.width));
      const word = await warning.getByText("Tiedoksi").boundingBox();
      const message = await warning
        .locator(".ah-service-failure-text")
        .boundingBox();
      if (!word || !message)
        throw new Error("Missing status or message geometry");
      if (width === 320) expect(message.y).toBeGreaterThan(word.y);
      else expect(message.x).toBeGreaterThan(word.x + word.width);
    };
    await verify();
    await page.reload();
    await verify();
    await page.getByTestId("message-input").fill("Synthetic follow-up");
    await expect(send).toBeEnabled();
  });
}

test("the absolute reset survives the live notice, failed reply and reload", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page
    .getByTestId("message-input")
    .fill("synthetic-provider-limit-instant");
  const turn = page.getByTestId("agent-turn").last();
  const warning = turn.getByTestId("provider-limit");
  const failed = turn.locator('[data-reply-role="failed"]');
  const expected = "Käyttöraja nollautuu: 14.12.2026 klo 1.15 UTC+2";
  try {
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(warning).toContainText(expected);
    await expect(failed).toHaveCount(0);
  } finally {
    await page.request.get("/fixture/scenario?value=ready");
  }
  await expect(failed).toBeVisible();
  await expect(warning).toHaveCount(1);
  await expect(warning).toContainText(expected);
  await page.reload();
  await expect(warning).toContainText(expected);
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
