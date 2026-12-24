import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function uncertainSend(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi/);
  const field = page.getByTestId("message-input");
  const send = page.getByTestId("send").and(page.locator('[data-mode="send"]'));
  await field.fill("A synthetic first message");
  await send.click();
  // The agent's row is drawn at the press, before the host has the message. A
  // second one pressed before the first is answered waits in the page and is
  // then steered into the running turn, past the /send answered below. So the
  // first turn has to be over, for the host and in this page.
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await expect
    .poll(
      async () => {
        const response = await page.request.get(
          `/api/v1/conversations/${id.replace(/^pi:/, "")}/status`,
        );
        if (!response.ok()) return undefined;
        const status = await response.json();
        return `${status.state}/${status.run_active}/${status.turn_settled?.state}`;
      },
      { timeout: 20000 },
    )
    .toBe("idle/false/settled");
  await expect(
    page.locator('[data-testid="stage-reply"][data-reply-role="final"]'),
  ).toHaveCount(1, { timeout: 20000 });
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  let attempts = 0;
  await page.route("**/api/v1/conversations/*/send", async (route) => {
    attempts++;
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: "{}",
    });
  });
  // An unreadable receipt cannot prove non-delivery. History remains readable.
  await page.route("**/api/v1/conversations/*/receipt?*", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: "{}",
    });
  });
  await field.fill("A synthetic uncertain message");
  await send.click();
  await expect(page.getByTestId("send-uncertain")).toBeVisible();
  return () => attempts;
}

test("@a11y each uncertain-delivery check visibly runs and reads history without resending", async ({
  page,
}) => {
  const attempts = await uncertainSend(page);
  const warning = page.getByTestId("send-uncertain");
  const check = warning.getByTestId("conversation-recheck");
  await page.clock.install();
  let reads = 0;
  const gate = { release: () => {}, waiting: false };
  let hold = false;
  await page.route("**/api/v1/agents/*/history*", async (route) => {
    reads++;
    if (hold) {
      hold = false;
      await new Promise<void>((resolve) => {
        gate.release = resolve;
        gate.waiting = true;
      });
    }
    await route.continue();
  });
  for (let press = 1; press <= 2; press++) {
    hold = true;
    gate.waiting = false;
    const beforeReads = reads;
    const before = await warning.textContent();
    await page.clock.setSystemTime(new Date(2030, 0, 1, 12, press));
    await check.click();
    await expect(warning).toHaveAttribute("data-state", "running");
    await expect.poll(() => reads).toBeGreaterThan(beforeReads);
    await expect.poll(() => gate.waiting).toBe(true);
    gate.release();
    await expect(warning).toHaveAttribute("data-state", "done");
    await expect(warning).not.toHaveText(before ?? "");
    expect(attempts()).toBe(1);
  }
  const accessibility = await new AxeBuilder({ page })
    .include('[data-testid="send-uncertain"]')
    .analyze();
  expect(accessibility.violations).toEqual([]);
  // A later receipt proves that this message never reached the agent.
  await page.route("**/api/v1/conversations/*/receipt?*", async (route) => {
    await route.fulfill({
      json: {
        schema_version: 1,
        command_id: new URL(route.request().url()).searchParams.get(
          "command_id",
        ),
        state: "undelivered",
      },
    });
  });
  await check.click();
  await expect(warning).toHaveCount(0);
  await expect(page.getByTestId("message-input")).toHaveValue(
    "A synthetic uncertain message",
  );
  const send = page.getByTestId("send").and(page.locator('[data-mode="send"]'));
  await expect(send).toBeEnabled();
  expect(attempts()).toBe(1);
});

test("a check waits for history started while its status request was in flight", async ({
  page,
}) => {
  await uncertainSend(page);
  await page.clock.install();
  const id = new URL(page.url()).searchParams.get("conversation");
  const gates = {
    status: () => {},
    history: () => {},
    statusStarted: false,
    historyStarted: false,
  };
  const statusHeld = new Promise<void>((resolve) => {
    gates.status = resolve;
  });
  const historyHeld = new Promise<void>((resolve) => {
    gates.history = resolve;
  });
  await page.route("**/api/v1/conversations/*/status", async (route) => {
    gates.statusStarted = true;
    await statusHeld;
    await route.continue();
  });
  await page.route("**/api/v1/agents/*/history*", async (route) => {
    gates.historyStarted = true;
    await historyHeld;
    await route.continue();
  });
  const warning = page.getByTestId("send-uncertain");
  await warning.getByTestId("conversation-recheck").click();
  await expect.poll(() => gates.statusStarted).toBe(true);
  // Native invalidation starts a read after the press, before refresh can
  // reach reconnect. A parallel readNow has already returned by then.
  expect(
    (
      await page.request.get(
        `/fixture/history?mode=conductor&id=${encodeURIComponent(id ?? "")}`,
      )
    ).status(),
  ).toBe(204);
  await expect.poll(() => gates.historyStarted).toBe(true);
  const receipt = page.waitForResponse((response) =>
    response.url().includes("/receipt?"),
  );
  gates.status();
  await receipt;
  await page.clock.runFor(1000);
  await expect(warning).toHaveAttribute("data-state", "running");
  gates.history();
  await expect(warning).toHaveAttribute("data-state", "done");
});

test("an uncertain-delivery check finds the message in history and clears the warning", async ({
  page,
}) => {
  const attempts = await uncertainSend(page);
  const id = new URL(page.url()).searchParams.get("conversation");
  const response = await page.request.get(
    `/api/v1/agents/${id}/history?messages=100`,
  );
  expect(response.status()).toBe(200);
  const history = await response.json();
  history.native_revision = "synthetic-delivery-found";
  history.entries.push({
    entry_key: "synthetic-delivered-message",
    kind: "user",
    content: {
      media_type: "text/plain",
      text: "A synthetic uncertain message",
      complete: true,
    },
  });
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/agents/*/history*", async (route) => {
    await held;
    await route.fulfill({ json: history });
  });
  const warning = page.getByTestId("send-uncertain");
  await warning.getByTestId("conversation-recheck").click();
  await expect(warning).toHaveAttribute("data-state", "running");
  release?.();
  await expect(warning).toHaveCount(0);
  await expect(
    page
      .locator('.ah-feed > li[data-kind="user"]')
      .filter({ hasText: "A synthetic uncertain message" }),
  ).toHaveCount(1);
  expect(attempts()).toBe(1);
});
