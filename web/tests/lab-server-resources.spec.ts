import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { startEmptyConversation } from "./workspaces";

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

async function fixture(page: Page, state: string) {
  const reply = await page.request.get(
    `/fixture/server-resources?state=${state}`,
  );
  expect(reply.status()).toBe(204);
}

test("@server-resources the lab settings switch turns the experiment on and the page shows its gauges", async ({
  page,
}) => {
  const GiB = 1024 ** 3;
  await page.route("**/api/v1/account/storage", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        limits: "enforced",
        usage_bytes: 2 * GiB,
        limit_bytes: 8 * GiB,
      },
    }),
  );
  await signIn(page);
  await page.goto("/settings/experimental");
  const card = page
    .getByRole("region")
    .and(page.getByTestId("experimental-server-resources"));
  await expect(card).toBeVisible();
  await card
    .getByTestId("experimental-server-resources-choice")
    .getByTestId("segment-on")
    .click();
  await expect(
    card
      .getByTestId("experimental-server-resources-choice")
      .getByTestId("segment-on"),
  ).toHaveAttribute("aria-pressed", "true");

  await page.goto("/workspaces");
  const place = page.getByTestId("place-server");
  await expect(place).toBeVisible();
  await startEmptyConversation(page, "aurinkokello");
  await expect(page.getByTestId("message-input")).toBeVisible();
  await page.getByTestId("message-input").fill("Lab draft stays");
  await expect(page.getByTestId("server-advice")).toHaveCount(0);

  await fixture(page, "falling_memory");
  await expect(place.locator(".alarm-dot")).toBeVisible();
  const advice = page.getByTestId("server-advice");
  await expect(advice).toBeVisible();
  expect(await advice.innerText()).not.toContain("%");
  await advice.click();
  await expect(page).toHaveURL(/\/server$/);
  const server = page.getByTestId("server-resources-page");
  await expect(server).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("server-memory")).toBeVisible();
  await expect(page.getByTestId("server-cpu")).toBeVisible();
  await expect(page.getByTestId("server-threads")).toBeVisible();
  await expect(page.getByTestId("server-disk")).toBeVisible();
  await expect(page.getByTestId("server-quota")).toBeVisible();
  await expect(server.locator(".alarm-dot")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.getByTestId("server-back").click();
  await expect(page).toHaveURL(/conversation=/);
  await expect(page.getByTestId("message-input")).toHaveValue(
    "Lab draft stays",
  );
});

test("@server-resources the lab phone menu carries Palvelin and its warning", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const session = (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { experimental: { "server-resources": true } },
      })
    ).ok(),
  ).toBe(true);
  await fixture(page, "waiting_processor");
  await page.reload();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  await page.getByTestId("navigation-open").click();
  const place = page.getByTestId("place-server");
  await expect(place).toBeVisible();
  await expect(place.locator(".alarm-dot")).toBeVisible();
  expect(await place.getAttribute("aria-label")).toBeTruthy();
  await place.click();
  await expect(page).toHaveURL(/\/server$/);
  await expect(page.getByTestId("server-resources-page")).toBeVisible();
  await expect(page.getByTestId("server-cpu")).toBeVisible();
  await expect(page.getByTestId("server-threads")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("@server-resources the lab off deep link shows the switch and polls nothing", async ({
  page,
}) => {
  await page.clock.install();
  let requests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/server/resources")
      requests++;
  });
  await signIn(page);
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "disabled");
  await expect(page.getByTestId("server-open-settings")).toBeVisible();
  await expect(page.getByTestId("server-machine")).toHaveCount(0);
  await page.clock.runFor(10000);
  expect(requests).toBe(0);
});

test("@server-resources the lab tells silence from 503 and keeps the last reading", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  const session = (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { experimental: { "server-resources": true } },
      })
    ).ok(),
  ).toBe(true);
  await fixture(page, "normal");
  await page.goto("/server");
  const server = page.getByTestId("server-resources-page");
  await expect(server).toHaveAttribute("data-state", "ok");

  await fixture(page, "unavailable");
  await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "unavailable");
  await expect(page.getByTestId("server-memory")).toBeVisible();

  await fixture(page, "normal");
  await page.clock.runFor(2000);
  await expect(server).toHaveAttribute("data-state", "ok");
  const before = await page.getByTestId("server-stamp").innerText();
  await fixture(page, "silence");
  await page.clock.runFor(20000);
  await expect(server).toHaveAttribute("data-state", "silent");
  expect(await page.getByTestId("server-stamp").innerText()).not.toBe(before);
  expect(await page.getByTestId("server-notice-body").innerText()).toMatch(
    /\d{1,2}[.:]\d{2}/,
  );
  await expect(page.getByTestId("server-memory")).toBeVisible();
});
