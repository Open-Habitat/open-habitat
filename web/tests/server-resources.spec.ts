import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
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

async function enable(page: Page, on = true) {
  const saved = await page.request.put("/api/v1/account/preferences", {
    headers: await headers(page),
    data: { experimental: { "server-resources": on } },
  });
  expect(saved.ok()).toBe(true);
}

async function fixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/server-resources?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

function countResourceRequests(page: Page) {
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/server/resources") count++;
  });
  return () => count;
}

test("@server-resources off hides the place, polls nothing and deep links explain the switch", async ({
  page,
}) => {
  await page.clock.install();
  const requests = countResourceRequests(page);
  await signIn(page);
  await expect(page.getByTestId("place-server")).toHaveCount(0);
  await page.clock.runFor(10000);
  expect(requests()).toBe(0);
  await page.goto("/server");
  await expect(page.getByTestId("server-resources-page")).toBeVisible();
  await expect(page.getByTestId("server-resources-page")).toHaveAttribute(
    "data-state",
    "disabled",
  );
  await expect(page.getByTestId("server-machine")).toHaveCount(0);
  await expect(page.getByTestId("server-open-settings")).toBeVisible();
  await page.clock.runFor(10000);
  expect(requests()).toBe(0);
});

test("@server-resources warning shows a rail dot and reason, advice opens the page and Back keeps the draft", async ({
  page,
}) => {
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await page.reload();
  const place = page.getByTestId("place-server");
  await expect(place).toBeVisible();
  const quietLabel = await place.getAttribute("aria-label");

  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page.getByTestId("message-input")).toBeVisible();
  const input = page.getByTestId("message-input");
  await input.fill("Draft kept across Palvelin");
  await expect(page.getByTestId("server-advice")).toHaveCount(0);

  await fixture(page, "falling_memory");
  await expect(place.locator(".alarm-dot")).toBeVisible();
  await expect
    .poll(async () => place.getAttribute("aria-label"))
    .not.toBe(quietLabel);
  const advice = page.getByTestId("server-advice");
  await expect(advice).toBeVisible();
  expect(await advice.innerText()).not.toContain("%");

  await advice.click();
  await expect(page).toHaveURL(/\/server$/);
  const server = page.getByTestId("server-resources-page");
  await expect(server).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("server-machine")).toBeVisible();
  await expect(page.getByTestId("server-memory")).toBeVisible();
  await expect(page.getByTestId("server-cpu")).toBeVisible();
  await expect(page.getByTestId("server-threads")).toBeVisible();
  await expect(page.getByTestId("server-disk")).toBeVisible();
  await expect(server.locator(".alarm-dot")).toBeVisible();

  await place.click();
  await expect(page).toHaveURL(/conversation=/);
  await expect(input).toHaveValue("Draft kept across Palvelin");

  const url = page.url();
  await place.click();
  await expect(page).toHaveURL(/\/server$/);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(input).toHaveValue("Draft kept across Palvelin");
});

test("@server-resources missing reading, 503 and silence are different states", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "ok");
  await expect(page.getByTestId("server-memory")).toBeVisible();

  // A fresh reply with a missing figure is not silence and not zero.
  await fixture(page, "missing_memory");
  await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "ok");
  await expect(page.getByTestId("server-memory")).toHaveAttribute(
    "data-missing",
    "",
  );
  await expect(page.getByTestId("server-disk")).not.toHaveAttribute(
    "data-missing",
    "",
  );

  // 503 is an answer: service unavailable, last reading kept, contact timer reset.
  await fixture(page, "unavailable");
  await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "unavailable");
  await expect(page.getByTestId("server-memory")).toBeVisible();
  for (let i = 0; i < 8; i++) await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "unavailable");

  await fixture(page, "normal");
  await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "ok");
  const before = await page.getByTestId("server-stamp").innerText();
  expect(before.length).toBeGreaterThan(0);

  // Silence: no reply for 15 seconds, with last contact, last reading kept.
  await fixture(page, "silence");
  await page.clock.runFor(20000);
  await expect(server).toHaveAttribute("data-state", "silent");
  await expect(page.getByTestId("server-memory")).toBeVisible();
  expect(await page.getByTestId("server-stamp").innerText()).not.toBe(before);
  expect(await page.getByTestId("server-notice-body").innerText()).toMatch(
    /\d{1,2}[.:]\d{2}/,
  );
  await expect(page.getByTestId("server-retry")).toBeVisible();
});

test("@server-resources an expired session stops and clears the readings", async ({
  page,
}) => {
  await page.clock.install();
  let expired = false;
  let requests = 0;
  await page.route("**/api/v1/server/resources", (route) => {
    requests++;
    if (expired) return route.fulfill({ status: 401 });
    return route.continue();
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "falling_memory");
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "ok");
  await expect(server.locator(".alarm-dot")).toBeVisible();

  expired = true;
  await page.clock.runFor(2000);
  await expect(server).toHaveCount(0);
  await expect(page.getByTestId("server-machine")).toHaveCount(0);
  await expect(page.locator(".alarm-dot")).toHaveCount(0);
  const settled = requests;
  await page.clock.runFor(8000);
  expect(requests).toBe(settled);
});

test("@server-resources a temporary 403 recovers when permission is confirmed afresh", async ({
  page,
}) => {
  await page.clock.install();
  let blocked = false;
  await page.route("**/api/v1/server/resources", (route) => {
    if (blocked) return route.fulfill({ status: 403 });
    return route.continue();
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "falling_memory");
  await page.goto("/workspaces");
  const place = page.getByTestId("place-server");
  await expect(place.locator(".alarm-dot")).toBeVisible();
  blocked = true;
  await page.clock.runFor(2000);
  await expect(place.locator(".alarm-dot")).toHaveCount(0);
  blocked = false;
  // A fresh preferences read (not the cached enabled value) confirms again.
  await page.clock.runFor(5000);
  await expect(place.locator(".alarm-dot")).toBeVisible();
});

test("@server-resources a 429 answer ends silence without inventing a reading", async ({
  page,
}) => {
  await page.clock.install();
  let rateLimit = false;
  await page.route("**/api/v1/server/resources", (route) => {
    if (rateLimit)
      return route.fulfill({
        status: 429,
        headers: { "Retry-After": "2" },
      });
    return route.continue();
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "ok");
  await fixture(page, "silence");
  await page.clock.runFor(20000);
  await expect(server).toHaveAttribute("data-state", "silent");
  rateLimit = true;
  await page.clock.runFor(4000);
  await expect(server).toHaveAttribute("data-state", "unavailable");
  await expect(page.getByTestId("server-memory")).toBeVisible();
});

test("@server-resources CPU history expires samples from a hidden interval", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "ok");
  const litDots = () =>
    page
      .locator(".srv-lights i")
      .evaluateAll(
        (els) =>
          els.filter((el) => (el as HTMLElement).style.background).length,
      );
  await page.clock.runFor(10000);
  await expect.poll(litDots).toBeGreaterThan(2);
  const setHidden = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hidden ? "hidden" : "visible"),
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  await page.clock.runFor(130000);
  await setHidden(false);
  await expect(server).toHaveAttribute("data-state", "ok");
  await expect.poll(litDots).toBeLessThanOrEqual(2);
});

test("@server-resources a 403 stops polling and clears the rail warning", async ({
  page,
}) => {
  await page.clock.install();
  let blocked = false;
  let requests = 0;
  await page.route("**/api/v1/server/resources", (route) => {
    requests++;
    if (blocked) return route.fulfill({ status: 403 });
    return route.continue();
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "falling_memory");
  await page.goto("/workspaces");
  const place = page.getByTestId("place-server");
  await expect(place.locator(".alarm-dot")).toBeVisible();
  blocked = true;
  await page.clock.runFor(2000);
  await expect(place.locator(".alarm-dot")).toHaveCount(0);
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "disabled");
  await expect(page.getByTestId("server-machine")).toHaveCount(0);
  const settled = requests;
  // Before the next fresh preference confirmation, no two-second retry runs.
  await page.clock.runFor(4000);
  expect(requests).toBe(settled);
});

test("@server-resources personal quota is shown apart from the server disk when the account has one", async ({
  page,
}) => {
  const GiB = 1024 ** 3;
  let enforced = true;
  await page.route("**/api/v1/account/storage", (route) =>
    route.fulfill({
      json: enforced
        ? {
            schema_version: 1,
            limits: "enforced",
            usage_bytes: 2 * GiB,
            limit_bytes: 8 * GiB,
          }
        : {
            schema_version: 1,
            limits: "not_in_use",
            filesystem: { capacity_bytes: 100 * GiB, free_bytes: 50 * GiB },
          },
    }),
  );
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  await page.goto("/server");
  await expect(page.getByTestId("server-resources-page")).toHaveAttribute(
    "data-state",
    "ok",
  );
  await expect(page.getByTestId("server-quota")).toBeVisible();
  await expect(page.getByTestId("server-quota")).not.toContainText("50");

  enforced = false;
  await page.reload();
  await expect(page.getByTestId("server-memory")).toBeVisible();
  await expect(page.getByTestId("server-quota")).toHaveCount(0);
});

test("@server-resources the administrator's bell holds one notice per episode", async ({
  page,
}) => {
  let admin = true;
  await page.route("**/api/v1/server", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), administrator: admin },
    });
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "falling_memory");
  await page.reload();
  const bell = page.locator('[data-testid="status-bell"]:visible');
  await expect(bell).toBeVisible();
  await bell.click();
  const item = page.locator(
    '[data-testid="status-item"][data-key^="server-resources:"]',
  );
  await expect(item).toHaveCount(1);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(2200);
    await bell.click();
    await expect(item).toHaveCount(1);
  }
  await page.keyboard.press("Escape");
  await fixture(page, "normal");
  await expect(bell).toHaveCount(0, { timeout: 8000 });

  admin = false;
  await page.reload();
  await expect(page.locator('[data-testid="status-bell"]')).toHaveCount(0);
});

test("@server-resources the phone menu carries Palvelin with its dot and opens the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await enable(page);
  await fixture(page, "falling_memory");
  await page.reload();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  await page.getByTestId("navigation-open").click();
  const place = page.getByTestId("place-server");
  await expect(place).toBeVisible();
  const order = await page
    .locator('.ah-nsp-rows [data-testid^="place-"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
  expect(order.at(-1)).toBe("place-server");
  await expect(place.locator(".alarm-dot")).toBeVisible();
  const warningLabel = await place.getAttribute("aria-label");
  expect(warningLabel).toBeTruthy();
  await place.click();
  await expect(page).toHaveURL(/\/server$/);
  await expect(page.getByTestId("server-resources-page")).toBeVisible();
  await expect(page.getByTestId("server-memory")).toBeVisible();
  await expect(page.locator(".ah-mobile-toolbar")).toHaveCount(0);
  await expect(page.locator("h1", { hasText: "Palvelin" })).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("@server-resources a hidden tab pauses polling and resumes at once", async ({
  page,
  context,
}) => {
  await page.clock.install();
  const one = countResourceRequests(page);
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  const other = await context.newPage();
  await other.clock.install();
  const two = countResourceRequests(other);
  await other.goto("/workspaces");
  await expect(other.getByTestId("place-server")).toBeVisible();
  const setHidden = (hidden: boolean) =>
    other.evaluate((hidden) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hidden ? "hidden" : "visible"),
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  const paused = two();
  await other.clock.runFor(10000);
  expect(two()).toBe(paused);

  await fixture(other, "falling_memory");
  await setHidden(false);
  await expect(
    other.getByTestId("place-server").locator(".alarm-dot"),
  ).toBeVisible();
  expect(two()).toBeGreaterThan(paused);
  await expect(
    page.getByTestId("place-server").locator(".alarm-dot"),
  ).toBeVisible();
  expect(one()).toBeGreaterThan(0);
});

test("@server-resources own work reads only while its page is open and visible and clears on session loss", async ({
  page,
}) => {
  await page.clock.install();
  let work = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/account/resources") work++;
  });
  await signIn(page);
  await enable(page);
  await fixture(page, "normal");
  expect(
    (
      await page.request.get("/fixture/account-resources?state=normal")
    ).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.clock.runFor(6000);
  expect(work).toBe(0);

  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  const started = work;
  expect(started).toBeGreaterThan(0);
  await page.clock.runFor(4000);
  expect(work).toBeGreaterThan(started);

  const setHidden = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hidden ? "hidden" : "visible"),
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  const paused = work;
  await page.clock.runFor(6000);
  expect(work).toBe(paused);
  await setHidden(false);
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  expect(work).toBeGreaterThan(paused);

  await page.goto("/workspaces");
  await page.clock.runFor(300);
  const left = work;
  await page.clock.runFor(6000);
  expect(work).toBe(left);

  let expired = false;
  await page.route("**/api/v1/account/resources", (route) => {
    if (expired) return route.fulfill({ status: 401 });
    return route.continue();
  });
  await page.goto("/server");
  await expect(page.getByTestId("own-work-table")).toBeVisible();
  expired = true;
  await page.clock.runFor(2000);
  await expect(page.getByTestId("own-work-table")).toHaveCount(0);
  const settled = work;
  await page.clock.runFor(6000);
  expect(work).toBe(settled);
});
