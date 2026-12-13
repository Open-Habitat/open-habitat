import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function openWork(page: Page, toggleId: string) {
  const toggle = page.getByTestId(toggleId).last();
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
}

test("a held tool keeps its own clock across reload and freezes on completion", async ({
  page,
}) => {
  await page.clock.install();
  expect(
    (await page.request.get("/fixture/scenario?value=pi-visual-hold")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page
    .getByTestId("message-input")
    .fill("inspect the synthetic workspace");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();

  const preview = page.getByTestId("live-work-line");
  await expect(preview).toHaveAttribute("data-kind", "command");
  await expect(preview).toContainText("$ ls");
  await openWork(page, "turn-work-toggle");
  const bash = page
    .getByTestId("tool-row")
    .and(page.locator('[data-tool-name="bash"]'));
  const clock = bash.getByTestId("tool-elapsed");
  await expect(bash).toHaveAttribute("data-state", "running", {
    timeout: 20000,
  });
  await expect(clock).toBeVisible();
  const snapshot = await page.request.get("/api/v1/snapshot");
  expect(snapshot.ok()).toBe(true);
  const { agents } = await snapshot.json();
  const start = agents
    .flatMap((agent: { live_tail: unknown[] }) => agent.live_tail)
    .find(
      (event: { kind: string; payload: { tool_name: string } }) =>
        event.kind === "tool.started" && event.payload.tool_name === "bash",
    );
  expect(start).toBeDefined();
  const startedAt = Date.parse(start.emitted_at);

  await page.clock.setFixedTime(startedAt + 101_000);
  await page.clock.runFor(5000);
  await expect(clock).toHaveAttribute("datetime", "PT101S");
  await expect(preview.getByTestId("live-work-silence")).toHaveAttribute(
    "datetime",
    "PT101S",
  );
  // The host keeps the call open; reloading the document must not restart its clock.
  await page.clock.setFixedTime(startedAt + 102_000);
  await page.reload();
  await openWork(page, "turn-work-toggle");
  await expect(clock).toBeVisible();
  await expect(clock).toHaveAttribute("datetime", "PT102S");
  await expect(preview.getByTestId("live-work-silence")).toHaveAttribute(
    "datetime",
    "PT102S",
  );

  expect(
    (await page.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);
  await openWork(page, "history-stage-toggle");
  await expect(preview).toHaveCount(0);
  await expect(bash).toHaveAttribute("data-state", "succeeded");
  await expect(clock).toBeVisible();
  const stopped = (await clock.getAttribute("datetime")) ?? "";
  expect(stopped).toMatch(/^PT\d+S$/);
  await page.clock.setFixedTime(startedAt + 112_000);
  await page.clock.runFor(1000);
  await expect(clock).toHaveAttribute("datetime", stopped);
});
