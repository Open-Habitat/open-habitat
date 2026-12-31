import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});

async function signIn(page: Page, code: "42" | "43" = "42") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator(`a[href*="code=${code}"]`).click();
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

async function saveOldChoice(page: Page, on: boolean) {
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

function countHistoryRequests(page: Page) {
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/server/resources/history")
      count++;
  });
  return () => count;
}

async function historyFixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/server-resources-history?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

test("@server-resources a retired saved switch does not hide the admin feature", async ({
  page,
}) => {
  await signIn(page);
  await saveOldChoice(page, true);
  const saved = await page.request.get("/api/v1/account/preferences");
  expect((await saved.json()).experimental["server-resources"]).toBe(true);
  await fixture(page, "normal");
  await page.goto("/settings/experimental");
  await expect(page.getByTestId("experimental-server-resources")).toHaveCount(
    0,
  );
  await saveOldChoice(page, false);
  await page.goto("/server");
  await expect(page.getByTestId("server-memory")).toBeVisible();
});

test("@server-resources processor wait, including a legacy reason, does not advise or warn", async ({
  page,
}) => {
  await signIn(page);
  await fixture(page, "full_disk");
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  const place = page.getByTestId("place-server");
  const advice = page.getByTestId("server-advice");
  await expect(advice).toContainText("levyllä on vähän tilaa");
  await expect(place.locator(".alarm-dot")).toBeVisible();

  await fixture(page, "legacy_waiting_processor");
  await expect(place).toHaveAccessibleName("Palvelin");
  await expect(place.locator(".alarm-dot")).toHaveCount(0);
  await expect(advice).toHaveCount(0);

  await place.click();
  const reading = page.getByTestId("server-cpu-wait");
  await expect(reading).toHaveText("Suorittimen odotus · 28 %");
  const notice = page.getByTestId("server-notice");
  await expect(notice).toHaveText("Palvelimella on tilaa");
  await fixture(page, "normal");
  await expect(reading).toHaveText("Suorittimen odotus · 0,2 %");
  await expect(notice).toHaveText("Palvelimella on tilaa");
});

test("@server-resources warning shows a rail dot and reason, advice opens the page and Back keeps the draft", async ({
  page,
}) => {
  await signIn(page);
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
  let phase: "fixture" | "unavailable" | "silent" = "fixture";
  let endSilence = () => {};
  const silence = new Promise<void>((resolve) => {
    endSilence = resolve;
  });
  await page.route("**/api/v1/server/resources", async (route) => {
    // Browser-clock seconds elapse inside one gateway rate-limit window.
    // Supply these transport outcomes without burning the real gateway quota.
    if (phase === "unavailable") await route.fulfill({ status: 503 });
    else if (phase === "silent") {
      await silence;
      await route.abort().catch(() => undefined);
    } else await route.continue();
  });
  await signIn(page);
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
  phase = "unavailable";
  for (let i = 0; i < 9; i++) {
    const lastContact = await server.getAttribute("data-last-contact");
    await page.clock.runFor(2000);
    await expect(server).not.toHaveAttribute(
      "data-last-contact",
      lastContact ?? "",
    );
    await expect(server).toHaveAttribute("data-state", "unavailable");
  }
  await expect(page.getByTestId("server-memory")).toBeVisible();
  const before = await page.getByTestId("server-stamp").innerText();
  expect(before.length).toBeGreaterThan(0);
  const lastContact = (await server.getAttribute("data-last-contact")) ?? "";

  // Silence after 503: no reply for 15 seconds, with last contact and reading kept.
  phase = "silent";
  try {
    await page.clock.runFor(20000);
    await expect(server).toHaveAttribute("data-state", "silent");
    await expect(server).toHaveAttribute("data-last-contact", lastContact);
  } finally {
    endSilence();
  }
  await expect(page.getByTestId("server-memory")).toBeVisible();
  expect(await page.getByTestId("server-stamp").innerText()).not.toBe(before);
  expect(await page.getByTestId("server-notice-body").innerText()).toMatch(
    /\d{1,2}[.:]\d{2}/,
  );
  await expect(page.getByTestId("server-retry")).toBeVisible();

  await fixture(page, "normal");
  phase = "fixture";
  await page.getByTestId("server-retry").click();
  await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "ok");
  await expect(page.getByTestId("server-memory")).not.toHaveAttribute(
    "data-missing",
    "",
  );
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
  const title = page.locator("h1", { hasText: "Palvelin" });
  await expect(title).toHaveCount(1);
  await expect(title.locator(".alarm-dot")).toBeVisible();
  await expect(page.getByTestId("server-history-toggle")).toBeVisible();
  await expect(page.getByTestId("server-back")).toBeVisible();
  expect(
    await title.evaluate((heading) => {
      const range = document.createRange();
      const text = heading.firstChild;
      if (!text || text.nodeType !== Node.TEXT_NODE) return 0;
      range.selectNodeContents(text);
      return range.getClientRects().length;
    }),
  ).toBe(1);
  expect(
    await title.evaluate((heading) => {
      const center = (node: Element) => {
        const { top, height } = node.getBoundingClientRect();
        return top + height / 2;
      };
      const back = heading
        .closest("header")
        ?.querySelector('[data-testid="server-back"]');
      return !!back && Math.abs(center(back) - center(heading)) < 1;
    }),
  ).toBe(true);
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

test("@server-resources ordinary accounts have no warnings, advice, place, page or feature requests", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/^\/api\/v1\/(server|account)\/resources(?:$|\/)/.test(path))
      requests.push(path);
  });
  await page.clock.install();
  await fixture(page, "falling_memory");
  await signIn(page, "43");
  await saveOldChoice(page, true);
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page.getByTestId("message-input")).toBeVisible();
  await expect(page.getByTestId("place-server")).toHaveCount(0);
  await expect(page.getByTestId("server-advice")).toHaveCount(0);
  await expect(page.locator('[data-key^="server-resources:"]')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("navigation-open").click();
  await expect(page.getByTestId("place-server")).toHaveCount(0);
  await page.goto("/server");
  await expect(page).not.toHaveURL(/\/server$/);
  await expect(page.getByTestId("server-resources-page")).toHaveCount(0);
  await page.clock.runFor(6000);
  expect(requests).toEqual([]);
});

test("@server-resources an administrator opens Historia, reads hour and day, presses a warning and a gap, and closes it", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await fixture(page, "normal");
  await historyFixture(page, "slowdown_gap");
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  const toggle = page.getByTestId("server-history-toggle");
  await expect(toggle).toBeVisible();
  const history = countHistoryRequests(page);
  expect(history()).toBe(0);
  await toggle.click();
  const view = page.getByTestId("server-history");
  await expect(view).toBeVisible();
  await expect(view).toHaveAttribute("data-range", "hour");
  await expect(view).toHaveAttribute("data-collection", "on");
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  await expect(page.getByTestId("server-history-memory")).toBeVisible();
  await expect(page.getByTestId("server-history-cpu")).toBeVisible();
  await expect(page.getByTestId("server-history-disk")).toBeVisible();
  await expect(page.getByTestId("server-history-memoryPressure")).toBeVisible();
  await expect(page.getByTestId("server-history-warning-0")).toBeVisible();
  await expect(page.getByTestId("server-history-gap-0")).toBeVisible();
  await expect(page.getByTestId("server-history-events")).toBeVisible();
  await expect(page.getByTestId("server-history-gap-event-0")).toBeVisible();
  await expect(page.getByTestId("server-history-detail")).toHaveCount(0);

  const time = page.getByTestId("server-history-time");
  await expect(time).toBeVisible();
  const initial = await time.inputValue();
  await page.getByTestId("server-history-warning-0").click();
  await expect(page.getByTestId("server-history-warning-0")).toHaveAttribute(
    "data-selected",
    "",
  );
  await expect(time).not.toHaveValue(initial);
  const warningValue = await time.inputValue();
  const warningText = await time.getAttribute("aria-valuetext");
  expect(warningText).toBeTruthy();
  await page.getByTestId("server-history-gap-0").click();
  await expect(page.getByTestId("server-history-gap-event-0")).toHaveAttribute(
    "data-selected",
    "",
  );
  await expect(time).not.toHaveValue(warningValue);
  const gapText = await time.getAttribute("aria-valuetext");
  expect(gapText).toBeTruthy();
  expect(gapText).not.toBe(warningText);

  // Keyboard moves along the same timeline and the figures stay readable.
  await time.focus();
  await page.keyboard.press("Home");
  await expect(time).toHaveValue("0");
  const atStart = await time.getAttribute("aria-valuetext");
  await page.keyboard.press("End");
  expect(Number(await time.inputValue())).toBeGreaterThan(0);
  const atEnd = await time.getAttribute("aria-valuetext");
  expect(atStart).toBeTruthy();
  expect(atEnd).toBeTruthy();
  expect(atEnd).not.toBe(atStart);

  await page
    .getByTestId("server-history-range")
    .getByTestId("segment-day")
    .click();
  await expect(view).toHaveAttribute("data-range", "day");
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  await expect(page.getByTestId("server-history-gap-0")).toBeVisible();
  await expect.poll(history).toBeGreaterThan(1);

  await toggle.click();
  await expect(view).toHaveCount(0);
  await expect(page.getByTestId("server-machine")).toBeVisible();
  await expect(server).toHaveAttribute("data-state", "ok");
});

test("@server-resources losing the administrator role clears the page and stops every poller", async ({
  page,
}) => {
  await page.clock.install();
  let admin = true;
  let refused = false;
  let historyRequests = 0;
  const machineRequests = countResourceRequests(page);
  let workRequests = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/v1/account/resources")
      workRequests++;
  });
  await page.route("**/api/v1/server", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), administrator: admin },
    });
  });
  await page.route("**/api/v1/server/resources/history?range=*", (route) => {
    historyRequests++;
    if (refused)
      return route.fulfill({
        status: 403,
        json: { schema_version: 1, error: { code: "admin_required" } },
      });
    return route.continue();
  });
  await signIn(page);
  await fixture(page, "normal");
  await historyFixture(page, "ordinary_day");
  await page.goto("/server");
  await expect(page.getByTestId("server-history-toggle")).toBeVisible();
  await page.getByTestId("server-history-toggle").click();
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  const started = historyRequests;
  expect(started).toBeGreaterThan(0);

  admin = false;
  refused = true;
  await page.clock.runFor(2000);
  await expect(page.getByTestId("server-history")).toHaveCount(0);
  await expect(page.getByTestId("server-history-toggle")).toHaveCount(0);
  await expect(page.getByTestId("server-resources-page")).toHaveCount(0);
  await expect(page.getByTestId("place-server")).toHaveCount(0);
  const settled = [historyRequests, machineRequests(), workRequests];
  await page.clock.runFor(8000);
  expect([historyRequests, machineRequests(), workRequests]).toEqual(settled);
});

test("@server-resources this tab's contact breaks appear in Historia only after this tab has one", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await fixture(page, "normal");
  await historyFixture(page, "ordinary_day");
  await page.goto("/server");
  await page.getByTestId("server-history-toggle").click();
  await expect(page.getByTestId("server-history-card")).toBeVisible();
  await expect(page.getByTestId("server-history-contact-log")).toHaveCount(0);

  await fixture(page, "silence");
  await page.clock.runFor(17000);
  await expect(page.getByTestId("server-history-contact-log")).toBeVisible();
  await expect(
    page.getByTestId("server-history-contact-log").locator("li"),
  ).not.toHaveCount(0);

  await fixture(page, "normal");
  await page.clock.runFor(2000);
  await expect(page.getByTestId("server-history-contact-log")).toBeVisible();
});
