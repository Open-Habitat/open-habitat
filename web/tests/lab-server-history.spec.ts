import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
  timezoneId: "UTC",
});

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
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
  await expect(page.getByTestId("server-history-gap-event-0")).toHaveAttribute(
    "data-selected",
    "",
  );
  await expect(page.getByTestId("server-history-events")).toBeVisible();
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
  await serverFixture(page, "normal");
  await historyFixture(page, "nothing_measured");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await expect(page.getByTestId("server-history-empty")).toBeVisible();
  await expect(page.getByTestId("server-history-card")).toHaveCount(0);
  await expect(page.getByTestId("server-history-events-list")).toHaveCount(0);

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

function historyDayBucket(at: string, availableGiB: number) {
  const total = 16 * 1024 ** 3;
  const available = availableGiB * 1024 ** 3;
  const summary = (last: number, samples = 30) => ({
    observed_at: at,
    last,
    min: last,
    max: last,
    samples,
  });
  return {
    at,
    coverage: "complete",
    samples: 30,
    memory_total_bytes: total,
    memory: summary(available),
    cpu: summary(1200),
    memory_pressure: summary(20),
    cpu_pressure: summary(30),
    disk_capacity_bytes: 100 * 1024 ** 3,
    disk: summary(50 * 1024 ** 3, 1),
  };
}

function historyDayReply(firstGap: boolean, warnings = false) {
  return {
    schema_version: 1,
    range: "day",
    resolution_seconds: 60,
    from: "2026-01-01T12:00:10.000Z",
    to: "2026-01-02T12:00:10.000Z",
    collection: "on",
    buckets: [
      historyDayBucket("2026-01-01T12:01:00.000Z", 4),
      historyDayBucket("2026-01-01T12:03:00.000Z", 12),
      historyDayBucket("2026-01-01T12:06:00.000Z", 8),
    ],
    gaps: [
      ...(firstGap
        ? [
            {
              from: "2026-01-01T12:00:10.000Z",
              to: "2026-01-01T12:01:00.000Z",
              reason: "stopped",
            },
          ]
        : []),
      {
        from: "2026-01-01T12:02:10.000Z",
        to: "2026-01-01T12:03:00.000Z",
        reason: "stopped",
      },
      {
        from: "2026-01-01T12:05:10.000Z",
        to: "2026-01-01T12:06:00.000Z",
        reason: "stopped",
      },
    ],
    warnings: warnings
      ? [
          {
            at: "2026-01-01T12:00:10.000Z",
            since: "2026-01-01T11:00:00.000Z",
            reasons: ["memory_low"],
          },
          {
            at: "2026-01-01T12:10:00.000Z",
            since: "2026-01-01T11:00:00.000Z",
            reasons: ["disk_low"],
          },
          {
            at: "2026-01-01T12:20:00.000Z",
            since: null,
            reasons: [],
          },
        ]
      : [],
  };
}

test("@lab @server-resources day history reads old processor wait without warning shading", async ({
  page,
}) => {
  const day = historyDayReply(false, true);
  day.warnings[0].reasons = ["cpu_wait"];
  day.warnings[1].reasons = ["disk_low", "cpu_wait"];
  day.warnings.splice(2, 0, {
    at: "2026-01-01T12:15:00.000Z",
    since: "2026-01-01T11:00:00.000Z",
    reasons: ["disk_low"],
  });
  await page.route(
    /\/api\/v1\/server\/resources\/history\?range=day$/,
    (route) => route.fulfill({ json: day }),
  );
  await signIn(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "ordinary_day");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await page
    .getByTestId("server-history-range")
    .getByTestId("segment-day")
    .click();
  const cpu = page.getByTestId("server-history-warning-0");
  await expect(cpu).toContainText("Työt odottivat suoritinta");
  await cpu.click();
  await expect(page.getByTestId("server-history-time")).toHaveAttribute(
    "aria-valuetext",
    /Työt odottivat suoritinta/,
  );
  await expect(page.getByTestId("server-history-warning-1")).toContainText(
    "Levytila oli vähissä",
  );
  await expect(page.getByTestId("server-history-warning-2")).toHaveCount(0);
  await expect(
    page.locator('[data-metric="cpu"] rect[fill="var(--ah-warn-soft)"]'),
  ).toHaveCount(1);
});

test("@lab @server-resources history reads a gap at its own time and keeps the pressed gap as events expire", async ({
  page,
}) => {
  await page.clock.install();
  let firstGap = true;
  await page.route(
    /\/api\/v1\/server\/resources\/history\?range=day$/,
    (route) =>
      route.fulfill({
        json: historyDayReply(firstGap),
      }),
  );
  await signIn(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "ordinary_day");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await page
    .getByTestId("server-history-range")
    .getByTestId("segment-day")
    .click();
  await expect(page.getByTestId("server-history-gap-1")).toBeVisible();
  await page.getByTestId("server-history-gap-1").click();
  await expect(page.getByTestId("server-history-gap-event-1")).toHaveAttribute(
    "data-selected",
    "",
  );
  for (const metric of ["memory", "cpu", "disk", "memoryPressure"]) {
    await expect(page.getByTestId(`server-history-${metric}`)).toHaveAttribute(
      "data-missing",
      "",
    );
  }
  await expect(page.getByTestId("server-history-gap-1")).toHaveAttribute(
    "data-selected",
    "",
  );

  firstGap = false;
  await page.clock.runFor(2000);
  await expect(
    page.locator(
      '[data-testid^="server-history-gap-"]:not([data-testid^="server-history-gap-event-"])',
    ),
  ).toHaveCount(2);
  await expect(page.getByTestId("server-history-gap-0")).toHaveAttribute(
    "data-selected",
    "",
  );
  await expect(
    page.getByTestId("server-history-gap-event-1"),
  ).not.toHaveAttribute("data-selected", "");
  await expect(page.getByTestId("server-history-gap-event-0")).toHaveAttribute(
    "data-selected",
    "",
  );
});

test("@lab @server-resources history tells a warning change at the change time rather than the episode start", async ({
  page,
}) => {
  await page.route(
    /\/api\/v1\/server\/resources\/history\?range=day$/,
    (route) =>
      route.fulfill({
        json: historyDayReply(true, true),
      }),
  );
  await signIn(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "ordinary_day");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await page
    .getByTestId("server-history-range")
    .getByTestId("segment-day")
    .click();
  await page.getByTestId("server-history-warning-1").click();
  const warning = page.getByTestId("server-history-warning-1");
  await expect(warning).toHaveAttribute("data-selected", "");
  const time = (iso: string) =>
    page.evaluate(
      (value) =>
        new Intl.DateTimeFormat("fi-FI", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
        }).format(new Date(value)),
      iso,
    );
  const change = await time("2026-01-01T12:10:00.000Z");
  const episode = await time("2026-01-01T11:00:00.000Z");
  expect(change).not.toBe(episode);
  expect(await warning.innerText()).toContain(change);
  expect(await warning.innerText()).not.toContain(episode);
});

test("@lab @server-resources history keeps the latest dozen events and reaches the rest", async ({
  page,
}) => {
  const edges = Array.from({ length: 16 }, (_, i) => ({
    at: new Date(
      Date.parse("2026-01-01T12:01:00.000Z") + i * 60000,
    ).toISOString(),
    since: new Date(
      Date.parse("2026-01-01T12:01:00.000Z") + i * 60000,
    ).toISOString(),
    reasons: [i % 2 ? "disk_low" : "memory_low"],
  }));
  await page.route(
    /\/api\/v1\/server\/resources\/history\?range=day$/,
    (route) =>
      route.fulfill({
        json: {
          ...historyDayReply(true),
          gaps: [],
          warnings: edges,
        },
      }),
  );
  await signIn(page);
  await serverFixture(page, "normal");
  await historyFixture(page, "ordinary_day");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await page
    .getByTestId("server-history-range")
    .getByTestId("segment-day")
    .click();
  const warnings = page.locator('[data-testid^="server-history-warning-"]');
  await expect(warnings).toHaveCount(12);
  const more = page.getByTestId("server-history-events-more");
  await expect(more).toBeVisible();
  await expect(page.getByTestId("server-history-warning-0")).toHaveCount(0);
  await more.click();
  await expect(warnings).toHaveCount(16);
  await expect(page.getByTestId("server-history-warning-0")).toBeVisible();
  const before = await page.getByTestId("server-history-time").inputValue();
  await page.getByTestId("server-history-warning-4").click();
  await expect(page.getByTestId("server-history-time")).not.toHaveValue(before);
});
