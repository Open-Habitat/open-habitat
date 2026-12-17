import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
const features = [
  "multiplayer",
  "iprally-connect",
  "agent-titles",
  "conversation-handoff",
  "server-update-bell",
  "microsoft-folder-pin",
  "reply-display-hint",
  "subscription-usage",
  "internal-sharing",
];
const retired = [
  "new-since-away",
  "rewind-conversation",
  "rail-state-motion",
  "agent-agent-messages",
  "scheduled-runs",
  "remote-browser",
  "own-machines-ssh-config",
  "sounds-active-device",
  "reply-to-message",
  "conversation-times",
  "wake-as-chip",
  "model-picker-one-list",
  "workspace-header-c2a",
  "agent-instructions",
  "attention-sound",
  "adaptive-rail",
  "terminal-copy-on-select",
  "terminal-open-urls",
  "storage-breakdown",
  "rail-background-door",
  "scheduled-wake",
  "explain-mode",
  "explain-follow",
  "turn-changes",
  "conversation-context-view",
  "shares-page",
  "agent-resources-view",
  "atlassian-connect",
  "trello-connect",
  "named-workers",
];
async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}
const card = (page: Page, id: string) =>
  page.getByRole("region").and(page.getByTestId(`experimental-${id}`));
const segment = (page: Page, id: string, value: "on" | "off") =>
  card(page, id)
    .getByTestId(`experimental-${id}-choice`)
    .getByTestId(`segment-${value}`);

test("@settings-experimental only remaining experiments have switches; saved retired choices stay readable", async ({
  page,
  context,
}) => {
  await signIn(page);
  const session = await (await page.request.get("/auth/session")).json();
  for (const id of retired) {
    const response = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: {
        experimental: {
          [id]: !["adaptive-rail", "workspace-header-c2a"].includes(id),
        },
      },
    });
    expect(response.ok()).toBe(true);
  }
  await page.goto("/settings/experimental");
  // A saved off choice for the graduated feature cannot restore the old rail.
  await expect(page.getByTestId("workspace-navigation")).toHaveClass(
    /ah-rail-adaptive/,
  );
  for (const id of features) {
    await expect(card(page, id)).toBeVisible();
    await expect(segment(page, id, "off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  for (const id of retired) await expect(card(page, id)).toHaveCount(0);
  for (const value of ["on", "off"] as const) {
    await segment(page, "agent-titles", value).click();
    await expect(segment(page, "agent-titles", value)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.reload();
    await expect(segment(page, "agent-titles", value)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await expect(
    page.getByTestId("experimental-features").getByRole("region"),
  ).toHaveCount(features.length);
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="experimental-features"]')
    .exclude(".ex-pic")
    .analyze();
  expect(a11y.violations).toEqual([]);
  const write = page.waitForRequest(
    (r) =>
      r.url().endsWith("/api/v1/account/preferences") && r.method() === "PUT",
  );
  await segment(page, "multiplayer", "on").click();
  expect((await write).postDataJSON()).toEqual({
    experimental: { multiplayer: true },
  });
  await expect(segment(page, "multiplayer", "on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const other = await context.newPage();
  try {
    await other.goto("/settings/experimental");
    await expect(segment(other, "multiplayer", "on")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  } finally {
    await other.close();
  }
  await segment(page, "multiplayer", "off").click();
  await expect(segment(page, "multiplayer", "off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("@settings-experimental a direct Usage link survives a failed preferences read", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings/experimental");
  const on = segment(page, "subscription-usage", "on");
  await on.click();
  await expect(on).toHaveAttribute("aria-pressed", "true");

  await page.clock.install();
  const preferences = "**/api/v1/account/preferences";
  await page.route(preferences, (route) => route.fulfill({ status: 503 }));
  await page.goto("/settings/usage");
  await expect(page.getByTestId("usage-preferences-unavailable")).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/usage$/);
  await expect(page.getByTestId("subscription-usage")).toHaveCount(0);

  await page.unroute(preferences);
  await page.clock.runFor(5000);
  await expect(page.getByTestId("subscription-usage")).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/usage$/);
});

test("@settings-experimental follows an own-user agent change without focus or reload", async ({
  page,
}) => {
  await signIn(page);
  await page.clock.install();
  await page.goto("/settings/experimental");
  await expect(segment(page, "multiplayer", "off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const enabled of [true, false]) {
    const response = await page.request.put("/fixture/agent-experimental", {
      data: { id: "multiplayer", enabled },
    });
    expect(response.status()).toBe(200);
    const observed = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/v1/account/preferences") &&
        r.request().method() === "GET",
    );
    await page.clock.runFor(5000);
    await observed;
    await expect(
      segment(page, "multiplayer", enabled ? "on" : "off"),
    ).toHaveAttribute("aria-pressed", "true");
  }
});

test("@settings-experimental a failed save keeps the feature off and offers to read the saved choice", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings/experimental");
  await expect(segment(page, "multiplayer", "off")).toBeEnabled();
  await page.route("**/api/v1/account/preferences", async (route) => {
    if (route.request().method() === "PUT")
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          error: { code: "preferences_unavailable" },
        }),
      });
    else await route.fallback();
  });
  await segment(page, "multiplayer", "on").click();
  const alert = page
    .getByRole("alert")
    .and(page.getByTestId("experimental-multiplayer-error"));
  await expect(alert).toBeVisible();
  await expect(segment(page, "multiplayer", "off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.unroute("**/api/v1/account/preferences");
  await page.getByTestId("experimental-multiplayer-error-reload").click();
  await expect(alert).toBeHidden();
});

test("@settings-experimental settings search finds a feature and lands on its card", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  await page.getByTestId("settings-search").fill("invite");
  await page.getByTestId("settings-result-row-multiplayer").click();
  await expect(page).toHaveURL(/\/settings\/experimental#multiplayer$/);
  await expect(card(page, "multiplayer")).toBeInViewport();
});
