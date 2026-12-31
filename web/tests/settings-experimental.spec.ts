import { mkdirSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { experimentLanded } from "./experiment-catalog";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
const featured = [
  "microsoft-folder-pin",
  "microsoft-protected",
  "antigravity-conversations",
  "taskfleet-owner-pi",
  "side-answer",
  "schedule-continuation",
  "workspace-subscriptions",
];
const features = featured.filter(experimentLanded);
const withheld = featured.filter((id) => !experimentLanded(id));
const sideAnswerLanded = experimentLanded("side-answer");
const retired = [
  "agent-show",
  "multiplayer",
  "conversation-handoff",
  "open-question-pages",
  "internal-sharing",
  "following-shares",
  "reply-display-hint",
  "new-shell",
  "quick-model-choice",
  "explain-in-ordinary-use",
  "iprally-connect",
  "agent-titles",
  "server-update-bell",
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
  "server-history",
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
  "line-review",
  "subscription-usage",
  "site-text",
  "site-rules",
  "site-api-keys",
  "worktree-cleanup-rule",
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
          [id]: ![
            "adaptive-rail",
            "workspace-header-c2a",
            "server-history",
            "new-shell",
          ].includes(id),
        },
      },
    });
    expect(response.ok()).toBe(true);
  }
  await page.goto("/workspaces");
  // A saved off choice cannot restore the old shell or replace its places.
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
  await expect(page.getByTestId("place-spaces")).toBeVisible();
  await page.goto("/settings/experimental");
  for (const id of features) {
    await expect(card(page, id)).toBeVisible();
    const picture = card(page, id).locator(".ex-pic");
    await expect(picture).toBeVisible();
    await expect(picture).toHaveAttribute("data-off", "");
    await expect(segment(page, id, "off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  for (const id of [...retired, ...withheld])
    await expect(card(page, id)).toHaveCount(0);
  await expect(
    page.getByTestId("experimental-features").getByRole("region"),
  ).toHaveCount(features.length);
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="experimental-features"]')
    .analyze();
  expect(a11y.violations).toEqual([]);
  const write = page.waitForRequest(
    (r) =>
      r.url().endsWith("/api/v1/account/preferences") && r.method() === "PUT",
  );
  await segment(page, "microsoft-folder-pin", "on").click();
  expect((await write).postDataJSON()).toEqual({
    experimental: { "microsoft-folder-pin": true },
  });
  await expect(segment(page, "microsoft-folder-pin", "on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    card(page, "microsoft-folder-pin").locator(".ex-pic"),
  ).not.toHaveAttribute("data-off", "");
  const other = await context.newPage();
  try {
    await other.goto("/settings/experimental");
    await expect(segment(other, "microsoft-folder-pin", "on")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  } finally {
    await other.close();
  }
  await segment(page, "microsoft-folder-pin", "off").click();
  await expect(segment(page, "microsoft-folder-pin", "off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("@side-answer-withheld Settings shows no switch and the gateway does not offer a side answer", async ({
  page,
}) => {
  test.skip(sideAnswerLanded, "side answer ships in this build");
  await signIn(page);
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: hostOrigin,
    "X-Agent-Host-CSRF": session.csrf as string,
  };
  const refused = await page.request.put("/api/v1/account/preferences", {
    headers,
    data: { experimental: { "side-answer": true } },
  });
  expect(refused.status()).toBe(409);
  expect((await refused.json()).error.code).toBe(
    "experimental_feature_unavailable",
  );
  const base = "/api/v1/conversations/11111111-1111-4111-8111-111111111111";
  const call = (action: string) =>
    page.request.post(`${base}/${action}`, {
      headers,
      data: { question: "Anything?" },
    });
  const [side, unknown] = await Promise.all([
    call("side-answer"),
    call("not-a-route"),
  ]);
  expect(side.status()).toBe(unknown.status());
  expect(await side.json()).toEqual(await unknown.json());

  const capture = process.env.OH_CAPTURE_DIR;
  if (capture) mkdirSync(capture, { recursive: true });
  for (const language of ["fi", "en-US"]) {
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers,
          data: { language },
        })
      ).ok(),
    ).toBe(true);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/settings/experimental");
      await expect(card(page, "side-answer")).toHaveCount(0);
      await expect(
        page.getByTestId("experimental-side-answer-coming"),
      ).toHaveCount(0);
      if (capture) {
        await page.screenshot({
          path: join(capture, `withheld-${language}-${width}.png`),
        });
      }
    }
  }
});

test("@settings-experimental a direct Usage link explains an empty or failed reading", async ({
  page,
}) => {
  await signIn(page);
  const usage = "**/api/v1/account/subscription-usage";
  await page.route(usage, (route) =>
    route.fulfill({ json: { schema_version: 1, subscriptions: [] } }),
  );
  await page.goto("/settings/usage");
  await expect(page).toHaveURL(/\/settings\/usage$/);
  await expect(page.getByTestId("usage-none")).toBeVisible();
  await expect(page.getByTestId("usage-failed")).toHaveCount(0);

  await page.unroute(usage);
  await page.route(usage, (route) => route.fulfill({ status: 503, body: "" }));
  await page.reload();
  await expect(page).toHaveURL(/\/settings\/usage$/);
  await expect(page.getByTestId("usage-failed")).toBeVisible();
  await expect(page.getByTestId("usage-refresh")).toBeEnabled();
});

test("@settings-experimental follows an own-user agent change without focus or reload", async ({
  page,
}) => {
  await signIn(page);
  await page.clock.install();
  await page.goto("/settings/experimental");
  await expect(segment(page, "microsoft-folder-pin", "off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const enabled of [true, false]) {
    const response = await page.request.put("/fixture/agent-experimental", {
      data: { id: "microsoft-folder-pin", enabled },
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
      segment(page, "microsoft-folder-pin", enabled ? "on" : "off"),
    ).toHaveAttribute("aria-pressed", "true");
  }
});

test("@settings-experimental a failed save keeps the feature off and offers to read the saved choice", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings/experimental");
  await expect(segment(page, "microsoft-folder-pin", "off")).toBeEnabled();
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
  await segment(page, "microsoft-folder-pin", "on").click();
  const alert = page
    .getByRole("alert")
    .and(page.getByTestId("experimental-microsoft-folder-pin-error"));
  await expect(alert).toBeVisible();
  await expect(segment(page, "microsoft-folder-pin", "off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.unroute("**/api/v1/account/preferences");
  await page
    .getByTestId("experimental-microsoft-folder-pin-error-reload")
    .click();
  await expect(alert).toBeHidden();
});

test("@settings-experimental settings search finds a feature and lands on its card", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  const search = page.getByTestId("settings-search");
  if (!experimentLanded("workspace-subscriptions")) {
    await search.fill("Työtilojen tilaukset");
    await expect(
      page.getByTestId("settings-result-row-workspace-subscriptions"),
    ).toHaveCount(0);
  }
  await search.fill("onedrive");
  await page.getByTestId("settings-result-row-microsoft-folder-pin").click();
  await expect(page).toHaveURL(
    /\/settings\/experimental#microsoft-folder-pin$/,
  );
  await expect(card(page, "microsoft-folder-pin")).toBeInViewport();
});
