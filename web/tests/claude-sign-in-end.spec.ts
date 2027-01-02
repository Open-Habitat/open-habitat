import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { ClaudeEnd } from "../src/app/claudeEnd";
import type { Schedule } from "../src/app/schedules";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  timezoneId: "UTC",
  reducedMotion: "reduce",
  deviceScaleFactor: 2,
});

const claude = "claude-bridge/claude-sonnet-5-6";
const id = "sch_1234567890abcdef";
const fallbackId = "sch_2234567890abcdef";
const now = new Date();
const calendar = (offset: number) => {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};
const ends = (offset: number, recently_used = true): ClaudeEnd => ({
  state: "dated",
  last_sure_day: calendar(offset),
  recently_used,
});
const bell = (page: Page) =>
  page.locator('[data-testid="status-bell"]:visible');
const panel = (page: Page) => page.getByTestId("status-panel");
const item = (page: Page) =>
  panel(page).locator('[data-key="claude-sign-in-ends"]');
const renew = (page: Page) => page.getByTestId("claude-warning-renew");
const expectNoRenewal = (page: Page) =>
  expect(page.getByTestId("claude-sign-in-renewed")).toHaveCount(0);

async function invalidate(page: Page) {
  // Use the fixture daemon's actual event stream; neither page reloads nor
  // polls the login route to learn that another device signed in.
  expect(
    (await page.request.get("/fixture/snapshot-hold?action=notice")).status(),
  ).toBe(204);
}

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
}

type Fixture = {
  end?: ClaudeEnd;
  main?: boolean;
  paused?: boolean;
  github?: boolean;
  schedules?: boolean;
  renewed?: boolean;
  renewedOffset?: number;
};

async function routeFacts(page: Page, fixture: Fixture) {
  await page.clock.setFixedTime(now);
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.auth) {
      expect(route.request().headers()["x-open-habitat-claude-end"]).toBe("1");
      body.auth.claude_sign_in_end = fixture.end;
      if (fixture.github) body.auth.native_github = { state: "expired" };
    }
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/v1/pi/models", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (fixture.main) {
      body.default_provider = "claude-bridge";
      body.default_model = "claude-sonnet-5-6";
    }
    if (fixture.paused) {
      const registered = body.routes.find(
        (r: { provider: string }) => r.provider === "claude-bridge",
      );
      registered.rule_off = "provider";
    }
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/v1/schedules", (route) => {
    const base: Schedule = {
      id,
      name: "Kuukausikooste",
      workspace_id: "ws_example123",
      prompt: "Kokoa esimerkit.",
      cadence_text: "Päivittäin",
      every: "daily",
      time: "06:00",
      zone: "UTC",
      model: claude,
      notify: "always",
      state: "active",
      next_run_at: `${calendar(14)}T06:00:00Z`,
      new: false,
      run_count: 0,
      created_by: {
        agent_id: null,
        at: `${calendar(-4)}T00:00:00Z`,
        what: "created",
      },
    };
    const schedules: Schedule[] = fixture.schedules
      ? [
          base,
          {
            ...base,
            id: fallbackId,
            name: "Toinen kooste",
            model: undefined,
            fallback_model: "openai-codex/schedule-fixture",
          },
          {
            ...base,
            id: "sch_3234567890abcdef",
            name: "Ennen päättymistä",
            next_run_at: `${calendar(0)}T23:59:00Z`,
          },
        ]
      : [];
    return route.fulfill({
      json: {
        schema_version: 1,
        schedules,
        enabled: true,
        limits: { active: schedules.length, max_active: 10 },
      },
    });
  });
  await page.route(`**/api/v1/schedules/${fallbackId}`, (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        default_selection: {
          provider: "claude-bridge",
          model: "claude-sonnet-5-6",
          source: "workspace_default",
        },
      },
    }),
  );
  let phase = "completed";
  const attempt = "20270301T120000.000000001";
  await page.route("**/api/v1/pi/claude-login", async (route) => {
    const method = route.request().method();
    if (method === "POST") phase = "code";
    if (method === "DELETE") phase = "unknown";
    if (method === "PUT") {
      phase = "completed";
      fixture.renewed = true;
      fixture.end = ends(fixture.renewedOffset ?? 25);
      await invalidate(page);
    }
    await route.fulfill({
      json: {
        schema_version: 1,
        state: phase,
        attempt_id: attempt,
        ...(phase === "code"
          ? {
              verification_uri:
                "https://claude.ai/oauth/authorize?synthetic_Short-Link_Token_0123456789abcdef",
            }
          : {}),
      },
    });
  });
}

async function capture(page: Page, name: string) {
  const dir = process.env.OH_CAPTURE_DIR;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.screenshot({ path: join(dir, `${name}-${theme}.png`) });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

test("@claude-end yellow bell, red GitHub first, schedule marks and no false same-day risk", async ({
  page,
}) => {
  const fixture: Fixture = { end: ends(6), schedules: true };
  await routeFacts(page, fixture);
  await signIn(page);
  await expect(bell(page)).toHaveAttribute("data-tone", "neutral");
  await expect(bell(page)).toHaveAttribute("data-count", "1");
  await capture(page, "week");
  fixture.end = ends(1);
  await invalidate(page);
  await expect(bell(page)).toHaveAttribute("data-tone", "warning");
  await expect(bell(page)).toContainText("Kirjaudu Claudeen");
  await capture(page, "two-days");
  fixture.end = ends(0);
  await invalidate(page);
  await bell(page).click();
  await expect(item(page)).toContainText("viimeistään tänään");
  await expect(item(page)).toHaveAttribute("data-attention", "words");
  await capture(page, "list-open");
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="status-panel"]')
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(a11y.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await capture(page, "last-day");

  fixture.github = true;
  await invalidate(page);
  await expect(bell(page)).toHaveAttribute("data-tone", "danger");
  await expect(bell(page)).not.toContainText("Kirjaudu Claudeen");
  await bell(page).click();
  await expect(panel(page).getByTestId("status-item").first()).toHaveAttribute(
    "data-key",
    "github",
  );
  await expect(item(page)).toHaveAttribute("data-tone", "warning");
  await page.keyboard.press("Escape");

  fixture.github = false;
  await page.goto("/schedules");
  await expect(page.getByTestId("schedules-claude-end")).toBeVisible();
  await expect(
    page.getByTestId(`schedule-open-${id}`).getByTestId("schedule-claude-end"),
  ).toHaveAttribute("data-state", "possible");
  await expect(
    page
      .getByTestId(`schedule-open-${fallbackId}`)
      .getByTestId("schedule-claude-end"),
  ).toHaveAttribute("data-state", "fallback");
  await expect(page.getByTestId("schedule-claude-end")).toHaveCount(2);
  await capture(page, "schedules");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(bell(page)).toHaveCount(1);
  await expect(bell(page).locator(".ah-bell-compact-word")).toBeVisible();
  await capture(page, "phone");
  fixture.end = ends(10);
  await invalidate(page);
  await expect(bell(page)).toHaveCount(0);
  await expect(page.getByTestId("schedule-claude-end")).toHaveCount(2);
});

test("@claude-end cancelling keeps the notice; renewing clears it in two browser contexts", async ({
  browser,
  page,
}) => {
  const fixture: Fixture = { end: ends(1), main: true };
  await routeFacts(page, fixture);
  const otherContext = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    timezoneId: "UTC",
  });
  const other = await otherContext.newPage();
  try {
    await routeFacts(other, fixture);
    // Independent sign-ins in the same Chromium instance. No intermediate
    // workspace navigation is needed to open the first page's composer.
    await Promise.all([
      signIn(page).then(() => startEmptyConversation(page)),
      signIn(other),
    ]);
    await expect(page.getByTestId("message-input")).toBeVisible();
    const conversation = page.url();
    await expect(bell(other)).toHaveAttribute("data-tone", "warning");
    await bell(other).click();
    await expect(item(other)).toBeVisible();

    await bell(page).click();
    await renew(page).click();
    const dialog = page.getByTestId("sign-in-window");
    await expect(dialog.getByTestId("claude-sign-in-link")).toBeVisible();
    await expect(dialog.getByTestId("window-waiting")).toHaveCount(0);
    expect(page.url()).toBe(conversation);
    await dialog.getByTestId("sign-in-cancel").click();
    await expect(dialog).toHaveCount(0);
    await expect(bell(page)).toHaveAttribute("data-tone", "warning");
    await expect(item(other)).toBeVisible();

    await bell(page).click();
    await renew(page).click();
    await dialog.getByTestId("claude-code-input").fill("synthetic-code#state");
    await dialog.getByTestId("claude-code-confirm").click();
    await expect(dialog).toHaveCount(0);
    await expect(bell(page)).toHaveCount(0);
    await expect(item(other)).toHaveCount(0);
    await expect(panel(other).getByTestId("status-empty")).toBeVisible();
    expect(fixture.renewed).toBe(true);
    expect(page.url()).toBe(conversation);
    await expect(page.getByTestId("claude-sign-in-renewed")).toContainText(
      "Kirjaudu seuraavan kerran viimeistään",
    );
    await expectNoRenewal(other);
    await page.reload();
    await expect(page.getByTestId("message-input")).toBeVisible();
    await expect(bell(page)).toHaveCount(0);
    await expectNoRenewal(page);
  } finally {
    await other.unrouteAll({ behavior: "ignoreErrors" });
    await otherContext.close();
  }
});

test("@claude-end renewal confirms even when the new snapshot reports the same day", async ({
  page,
}) => {
  const fixture: Fixture = { end: ends(1), renewedOffset: 1, main: true };
  await routeFacts(page, fixture);
  await signIn(page);
  await page.goto("/settings/ai");
  const row = page.getByTestId("claude-sign-in");
  await expect(row.getByTestId("claude-sign-in-last-day")).toContainText(
    "Kirjaudu Claudeen uudelleen viimeistään",
  );
  const settings = page.url();
  await row.getByTestId("claude-sign-in-start").click();
  const dialog = page.getByTestId("sign-in-window");
  await dialog.getByTestId("claude-code-input").fill("synthetic-code#state");
  await dialog.getByTestId("claude-code-confirm").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("claude-sign-in-renewed")).toContainText(
    "Kirjaudu seuraavan kerran viimeistään",
  );
  await expect(bell(page)).toHaveAttribute("data-tone", "warning");
  expect(page.url()).toBe(settings);
});

test("@claude-end-explain the renewal and schedule mark explain in Finnish and English", async ({
  page,
}) => {
  const fixture: Fixture = { end: ends(1), schedules: true };
  await routeFacts(page, fixture);
  await signIn(page);
  const session = await (await page.request.get("/auth/session")).json();
  for (const language of ["fi", "en-US"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    const saved = await page.request.put("/api/v1/account/preferences", {
      headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf },
      data: { language },
    });
    expect(saved.ok()).toBe(true);
    await page.goto("/schedules");
    const schedule = page
      .getByTestId(`schedule-open-${id}`)
      .getByTestId("schedule-claude-end");
    await expect(schedule).toBeVisible();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    const card = page.getByTestId("explain-card");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await schedule.hover();
      await expect(card).toHaveAttribute("data-card", "SR28");
      await expect(card).toContainText(
        language === "fi" ? "Claude-kirjautuminen" : "Claude sign-in",
      );
      await renew(page).hover();
      await expect(card).toHaveAttribute("data-card", "Y47");
      await expect(card).toContainText(
        language === "fi" ? "Kirjaudu uudelleen" : "Sign in again",
      );
      await expect(card).toBeInViewport({ ratio: 1 });
      await capture(page, `explain-${language}-${width}`);
    }
    await page.getByTestId("explain-stop").click();
  }
});

test("@claude-end secondary use has only an urgent count; old daemons, dormant and paused accounts stay quiet", async ({
  page,
}) => {
  const fixture: Fixture = { end: ends(6) };
  await routeFacts(page, fixture);
  await signIn(page);
  await expect(bell(page)).toHaveCount(0);
  fixture.end = ends(1);
  await invalidate(page);
  await expect(bell(page)).toHaveAttribute("data-tone", "warning");
  await expect(bell(page)).not.toContainText("Kirjaudu Claudeen");
  fixture.end = ends(1, false);
  await invalidate(page);
  await expect(bell(page)).toHaveCount(0);

  fixture.end = { state: "may_have_ended", recently_used: true };
  await invalidate(page);
  await expect(bell(page)).toHaveAttribute("data-tone", "warning");
  await bell(page).click();
  await expect(item(page)).toContainText("on saattanut päättyä");
  await page.keyboard.press("Escape");

  fixture.paused = true;
  await page.reload();
  await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
  await expect(bell(page)).toHaveCount(0);
  fixture.paused = false;
  fixture.end = undefined;
  await page.reload();
  await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
  await expect(bell(page)).toHaveCount(0);
});
