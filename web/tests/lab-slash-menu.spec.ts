import type { Page } from "@playwright/test";
import { expect, test } from "./lab-host";
import { startEmptyConversation } from "./workspaces";

async function measure(page: Page) {
  const field = page.getByTestId("message-input");
  await field.focus();
  const timing = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        document.addEventListener(
          "keydown",
          (event) => {
            const start = event.timeStamp;
            function frame() {
              const row = document.querySelector<HTMLElement>(
                '[data-testid="composer-command-fixture-template"]',
              );
              if (row?.getBoundingClientRect().height) {
                requestAnimationFrame(() => resolve(performance.now() - start));
              } else {
                requestAnimationFrame(frame);
              }
            }
            requestAnimationFrame(frame);
          },
          { once: true, capture: true },
        );
      }),
  );
  await field.press("/");
  return timing;
}

const inventory = [
  ...["user", "project", "builtin"].flatMap((scope) =>
    Array.from({ length: 40 }, (_, i) => ({
      name: `skill:${scope}-fixture-${i}`,
      source: "skill",
      scope,
    })),
  ),
  ...Array.from({ length: 12 }, (_, i) => ({
    name: i ? `fixture-template-${i}` : "fixture-template",
    source: "prompt",
    scope: "project",
  })),
].map((command) => ({
  ...command,
  description:
    "Synthetic catalog item for inspecting and summarizing project work before making changes.",
  terminal_only: false,
}));

test("@lab first slash is populated and refresh does not block the menu", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  const now = new Date();
  await page.clock.setFixedTime(now);
  let release = () => {};
  const suspended = new Promise<void>((resolve) => {
    release = resolve;
  });
  let refreshStarted = false;
  let warm = false;
  await page.route("**/api/v1/**/commands*", async (route) => {
    const refresh = warm;
    if (refresh) {
      refreshStarted = true;
      await suspended;
    }
    const start = performance.now();
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const data = await response.json();
    const added = { ...inventory[0], name: "skill:fixture-new" };
    const body = JSON.stringify({
      ...data,
      commands: [...data.commands, ...inventory, ...(refresh ? [added] : [])],
    });
    if (process.env.OH_SLASH_TIMING)
      console.info(
        JSON.stringify({
          answeredBy: data.answered_by,
          endpointMs: performance.now() - start,
          bytes: Buffer.byteLength(body),
        }),
      );
    await route.fulfill({ response, body });
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const prefetched = page.waitForResponse(
    (response) =>
      /\/conversations\/[^/]+\/commands$/.test(response.url()) && response.ok(),
  );
  await startEmptyConversation(page, "aurinkokello");
  await (await prefetched).finished();
  try {
    const first = await measure(page);
    if (process.env.OH_SLASH_TIMING)
      console.info(JSON.stringify({ keyToPaintMs: first }));
    const field = page.getByTestId("message-input");
    await field.fill("");
    warm = true;
    await page.clock.setFixedTime(new Date(now.getTime() + 31_000));
    const reopening = await measure(page);
    if (process.env.OH_SLASH_TIMING)
      console.info(JSON.stringify({ keyToPaintMs: reopening }));
    await expect.poll(() => refreshStarted).toBe(true);
    const added = page.getByTestId("composer-command-skill:fixture-new");
    await expect(added).toHaveCount(0);
    release();
    await expect(added).toBeVisible();
  } finally {
    release();
  }
});
