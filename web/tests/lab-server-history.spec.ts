import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function headers(page: Page) {
  const session = (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

async function enable(page: Page) {
  const saved = await page.request.put("/api/v1/account/preferences", {
    headers: await headers(page),
    data: { experimental: { "server-resources": true } },
  });
  expect(saved.ok()).toBe(true);
}

async function serverFixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/server-resources?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

async function historyFixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/server-resources-history?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

test("@lab @server-resources history hour and day show warnings, gaps, keyboard readings and pass axe", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await enable(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "slowdown_gap");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  const view = page.getByTestId("server-history");
  await expect(view).toHaveAttribute("data-range", "hour");
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  await expect(page.getByTestId("server-history-warning-0")).toBeVisible();
  await expect(page.getByTestId("server-history-gap-0")).toBeVisible();

  const time = page.getByTestId("server-history-time");
  const first = await time.getAttribute("aria-valuetext");
  await page.getByTestId("server-history-gap-0").click();
  await expect(page.getByTestId("server-history-detail")).toBeVisible();
  const gap = await time.getAttribute("aria-valuetext");
  expect(gap).toBeTruthy();
  expect(gap).not.toBe(first);
  await expect(page.getByTestId("server-history-memory")).toBeVisible();

  await time.focus();
  await page.keyboard.press("End");
  const end = await time.getAttribute("aria-valuetext");
  expect(end).toBeTruthy();
  expect(end).not.toBe(gap);

  await page
    .getByTestId("server-history-range")
    .getByTestId("segment-day")
    .click();
  await expect(view).toHaveAttribute("data-range", "day");
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  await expect(page.getByTestId("server-history-warning-0")).toBeVisible();
  await page.clock.runFor(2000);
  await expect(view).toHaveAttribute("data-state", "ok");

  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="server-history"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
});

test("@lab @server-resources history says when nothing is measured and leads to the site rule when collection is off", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await enable(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "nothing_measured");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await expect(page.getByTestId("server-history-empty")).toBeVisible();
  await expect(page.getByTestId("server-history-card")).toHaveCount(0);

  await historyFixture(page, "collection_off");
  await page.clock.runFor(2000);
  const off = page.getByTestId("server-history-collection-off");
  await expect(off).toBeVisible();
  const rule = page.getByTestId("server-history-rule");
  await expect(rule).toBeVisible();
  await rule.click();
  await expect(page).toHaveURL(/\/settings\/rules#rule-server-history$/);
  await expect(page.getByTestId("rule-server-history")).toBeVisible();
});

test("@lab @server-resources history phone and dark theme stay within the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await signIn(page);
  await enable(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "slowdown_gap");
  await page.goto("/server");
  await expect(page.getByTestId("server-history-toggle")).toBeVisible();
  await page.getByTestId("server-history-toggle").click();
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  await expect(page.getByTestId("server-history-gap-0")).toBeVisible();
  const columns = await page
    .locator('[data-testid="server-history-card"] .srv-hist-plots')
    .evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
  expect(columns).toBe(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="server-history"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
});
