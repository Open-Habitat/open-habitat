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
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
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
  await page.reload();
}

async function fixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/account-resources?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

async function serverFixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/server-resources?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

const rowIds = (page: Page) =>
  page
    .locator(
      '[data-testid="own-work-table"] tbody tr[data-testid^="own-work-row-"]',
    )
    .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")));

test("@lab @server-resources ordinary own-work table groups, sorts, searches and links to the conversation", async ({
  page,
}) => {
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await serverFixture(page, "normal");
  await page.goto("/server");
  const work = page.getByTestId("own-work");
  await expect(work).toHaveAttribute("data-state", "ok");
  const table = page.getByTestId("own-work-table");
  await expect(table).toBeVisible();

  // Plain processes start by memory, titles come from the browser's snapshot
  // and the unassociated row has no conversation link.
  expect(await rowIds(page)).toEqual([
    "own-work-row-5310",
    "own-work-row-3412",
    "own-work-row-4230",
    "own-work-row-4120",
    "own-work-row-3401",
    "own-work-row-4102",
  ]);
  await expect(
    page.getByTestId("own-work-row-5310").getByRole("link"),
  ).toHaveCount(0);

  // The remainder is the last line.
  const last = table.locator("tbody tr").last();
  await expect(last).toHaveAttribute("data-testid", "own-work-other-use");
  await expect(page.getByTestId("own-work-remainder")).toBeVisible();

  // Grouped by conversation, a worker stands under its conversation and
  // an unassociated process stands under the plain heading.
  await page.getByTestId("own-work-grouping").selectOption("conversations");
  await expect(
    page.getByTestId(
      "own-work-group-c:pi:a1a1a1a1-0000-4000-8000-000000000001",
    ),
  ).toBeVisible();
  await expect(
    page.getByTestId("own-work-row-4230").locator(".srv-conversation"),
  ).toHaveText("↳");
  await expect(page.getByTestId("own-work-group-none")).toBeVisible();
  await page.getByTestId("own-work-grouping").selectOption("processes");

  // Search narrows rows without removing the remainder.
  await page.getByTestId("own-work-search").fill("magick");
  expect(await rowIds(page)).toEqual(["own-work-row-3412"]);
  await expect(page.getByTestId("own-work-other-use")).toBeVisible();
  await page.getByTestId("own-work-search").fill("no-such-program");
  await expect(page.locator(".srv-empty")).toBeVisible();
  await page.getByTestId("own-work-search").fill("");

  // A row opens details without changing the address; the conversation link
  // is in that view.
  await page
    .getByTestId("own-work-row-3412")
    .getByTestId("own-work-open-process")
    .click();
  await expect(page).toHaveURL(/\/server$/);
  const magickLink = page.getByTestId("own-work-process-conversation");
  await expect(magickLink).toHaveAttribute(
    "href",
    /\/workspaces\/ws_[^?]+\?conversation=pi%3Aa1a1a1a1-0000-4000-8000-000000000001/,
  );
  await magickLink.click();
  await expect(page).toHaveURL(
    /\/agents\/pi:a1a1a1a1-0000-4000-8000-000000000001/,
  );
});

test("@lab @server-resources own work order moves only when asked and unknown states are honest", async ({
  page,
}) => {
  await page.clock.install();
  let swapped = false;
  let mutate = true;
  await page.route("**/api/v1/account/resources", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (mutate && swapped) {
      for (const group of body.groups) {
        for (const process of group.processes) {
          if (process.pid === 3412) process.memory_bytes = 16 * 1024 ** 3;
          if (process.pid === 5310) process.memory_bytes = 1024 ** 3;
        }
      }
    }
    await route.fulfill({ response, json: body });
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await serverFixture(page, "normal");
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  await expect(page.locator(".srv-spark")).toHaveCount(0);
  const before = await rowIds(page);
  expect(before[0]).toBe("own-work-row-5310");

  // Numbers move on the next poll; the frozen order stays until asked.
  swapped = true;
  await page.clock.runFor(2000);
  await expect(
    page.getByTestId("own-work-row-3412").locator(".srv-memory-cell"),
  ).toHaveText("16,0");
  expect(await rowIds(page)).toEqual(before);

  // Asking by the heading changes the order.
  await page.getByRole("button", { name: "Järjestä: Ohjelma" }).click();
  expect((await rowIds(page))[0]).toBe("own-work-row-4230");

  // Incomplete sweep marks missing measurements and the remainder unknown.
  mutate = false;
  await fixture(page, "incomplete_sweep");
  await page.clock.runFor(2000);
  const work = page.getByTestId("own-work");
  await expect(work).toHaveAttribute("data-coverage", "partial");
  await expect(work).toHaveAttribute("data-truncated", "");
  await expect(page.getByTestId("own-work-notice")).toBeVisible();
  await expect(
    page.getByTestId("own-work-row-5310").locator("[data-unknown]"),
  ).toHaveCount(1);
  await expect(
    page.getByTestId("own-work-row-5310").locator("[data-unknown]"),
  ).toContainText("Ei tietoa");
  await expect(page.getByTestId("own-work-row-5310")).toContainText(
    "Ei tiedossa",
  );
  await expect(page.getByTestId("own-work-remainder")).toHaveAttribute(
    "data-unknown",
    "",
  );
  await expect(page.getByTestId("own-work-remainder")).toContainText(
    "Ei tietoa",
  );

  // A daemon that does not answer leaves the gauges working.
  await fixture(page, "daemon_not_answering");
  await page.clock.runFor(2000);
  await expect(work).toHaveAttribute("data-state", "unavailable");
  await expect(page.getByTestId("own-work-notice")).toBeVisible();
  await expect(page.getByTestId("server-machine")).toBeVisible();
});

test("@lab @server-resources own work keyboard, screen reader and axe", async ({
  page,
}) => {
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await serverFixture(page, "normal");
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveCount(8);
  const sortProgram = table.getByRole("button", { name: "Järjestä: Ohjelma" });
  await sortProgram.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.locator(
      '[data-testid="own-work-table"] thead th[aria-sort="ascending"]',
    ),
  ).toHaveCount(1);
  expect((await rowIds(page))[0]).toBe("own-work-row-4230");
  const opener = table.getByTestId("own-work-open-process").first();
  await opener.focus();
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByTestId("own-work-process-detail").getByRole("heading"),
  ).toBeFocused();
  await page.getByTestId("own-work-process-back").click();
  await expect(opener).toBeFocused();
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="own-work"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
});

test("@lab @server-resources phone own work rows, badge and btop missing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await serverFixture(page, "normal");
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const id = snapshot.agents.find(
    (agent: { archive?: string }) => agent.archive !== "archived",
  ).agent_id;
  expect(
    (
      await page.request.post(
        `/api/v1/conversations/${encodeURIComponent(id.slice(3))}/turn`,
        { headers: await headers(page), data: { mark: "raised" } },
      )
    ).ok(),
  ).toBe(true);
  await page.reload();
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  const menu = page.getByTestId("navigation-open");
  await expect(menu.locator('[data-testid="navigation-badge"]')).toBeVisible();
  expect(await menu.getAttribute("aria-label")).toMatch(/\d/);
  const row = page.getByTestId("own-work-row-3412");
  const box = await row.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThan(48);
  await expect(row.locator(".srv-identity")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.getByTestId("server-btop-open").click();
  const terminal = page.getByTestId("server-btop");
  await expect(terminal).toBeVisible();
  await expect(terminal).toHaveAttribute("data-state", "missing");
  await expect(page.getByTestId("server-btop-missing")).toBeVisible();
  await page.getByTestId("server-btop-close").click();
  await expect(page.getByTestId("own-work-table")).toBeVisible();
});

test("@lab @server-resources own work totals move, new rows keep their first rank and worker search matches only workers", async ({
  page,
}) => {
  await page.clock.install();
  let phase = 0;
  await page.route("**/api/v1/account/resources", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (phase === 1) {
      for (const group of body.groups) {
        for (const process of group.processes) {
          if (process.pid === 3412) process.memory_bytes = 16 * 1024 ** 3;
          if (process.pid === 5310) process.memory_bytes = 1024 ** 3;
        }
      }
    }
    if (phase >= 2) {
      body.groups[1].processes.push({
        pid: 9999,
        program: "node",
        age_seconds: 10,
        memory_bytes: (phase === 2 ? 4 : 1) * 1024 ** 3,
        cpu_bp: 1000,
        disk_bytes_per_second: 0,
      });
    }
    await route.fulfill({ response, json: body });
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await serverFixture(page, "normal");
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  await page.getByTestId("own-work-grouping").selectOption("conversations");
  const groupIds = () =>
    page
      .locator(".srv-job")
      .evaluateAll((rows) =>
        rows.map((row) => row.getAttribute("data-testid")),
      );
  const before = await groupIds();
  phase = 1;
  await page.clock.runFor(2000);
  await expect(
    page
      .getByTestId("own-work-group-c:pi:a1a1a1a1-0000-4000-8000-000000000001")
      .locator(".srv-memory-cell"),
  ).toHaveText("17,8");
  await expect(
    page.getByTestId("own-work-group-none").locator(".srv-memory-cell"),
  ).toHaveText("1,0");
  expect(await groupIds()).toEqual(before);

  // A new process keeps the ranking values it was first seen with.
  await page.getByTestId("own-work-grouping").selectOption("processes");
  phase = 2;
  await page.clock.runFor(2000);
  await expect(page.getByTestId("own-work-row-9999")).toBeVisible();
  const firstOrder = await rowIds(page);
  phase = 3;
  await page.clock.runFor(2000);
  await expect(
    page.getByTestId("own-work-row-9999").locator(".srv-memory-cell"),
  ).toHaveText("1,0");
  expect(await rowIds(page)).toEqual(firstOrder);

  await page.getByTestId("own-work-search").fill("Työntekijä");
  expect(await rowIds(page)).toEqual(["own-work-row-4230"]);
});

test("@lab @server-resources own work pauses under Settings and recovers after a transient 403", async ({
  page,
}) => {
  await page.clock.install();
  let requests = 0;
  let blocked = false;
  await page.route("**/api/v1/account/resources", (route) => {
    requests++;
    if (blocked) return route.fulfill({ status: 403 });
    return route.continue();
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await serverFixture(page, "normal");
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();

  await page.getByTestId("account-menu-trigger").click();
  await page
    .getByRole("menuitem")
    .and(page.getByTestId("menu-settings"))
    .click();
  await expect(page.getByTestId("settings-title")).toBeVisible();
  const paused = requests;
  await page.clock.runFor(6000);
  expect(requests).toBe(paused);
  await page.getByTestId("settings-close").click();
  await page.clock.runFor(2000);
  expect(requests).toBeGreaterThan(paused);

  blocked = true;
  await page.clock.runFor(2000);
  await expect(page.getByTestId("own-work-table")).toHaveCount(0);
  blocked = false;
  await page.clock.runFor(6000);
  await expect(page.getByTestId("own-work-table")).toBeVisible();
});

test("@lab @server-resources hundreds of expired rows stay bounded and readable", async ({
  page,
}) => {
  await signIn(page);
  await enable(page);
  await fixture(page, "hundreds");
  await serverFixture(page, "normal");
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  await expect(
    page.locator(
      '[data-testid="own-work-table"] tbody tr[data-testid^="own-work-row-"]',
    ),
  ).toHaveCount(300);
  await page.getByTestId("own-work-grouping").selectOption("conversations");
  await expect(page.locator(".srv-job")).toHaveCount(2);
});
