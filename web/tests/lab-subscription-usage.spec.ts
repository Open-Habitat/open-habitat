import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

const path = "/api/v1/account/subscription-usage";
const report = (state: "fresh" | "stale" | "unknown", percent = 92) => {
  const now = Date.now();
  const at = (hours: number) => new Date(now + hours * 3600000).toISOString();
  return {
    schema_version: 1,
    subscriptions: [
      {
        provider: "claude",
        state,
        ...(state !== "unknown"
          ? { measured_at: at(0) }
          : { reason: "no_report" }),
        meters:
          state === "unknown"
            ? []
            : [
                {
                  kind: "weekly_scoped",
                  label: "Fixture model",
                  percent,
                  starts_at: at(-128),
                  resets_at: at(40),
                },
                {
                  kind: "future_meter",
                  label: "Fixture provider label",
                  percent: 5,
                  resets_at: at(3),
                },
              ],
      },
      {
        provider: "codex",
        state: "fresh",
        measured_at: at(0),
        meters: [
          { kind: "session", percent: 18, starts_at: at(-3), resets_at: at(2) },
          {
            kind: "weekly_all",
            scope: "Fixture Codex group",
            percent: 15,
            starts_at: at(-128),
            resets_at: at(40),
          },
        ],
      },
      {
        provider: "opencode-go",
        state: "fresh",
        measured_at: at(0),
        meters: [{ kind: "monthly", percent: 88, resets_at: at(40) }],
      },
      {
        provider: "antigravity",
        state: "fresh",
        measured_at: at(0),
        meters: [
          {
            kind: "weekly_all",
            scope: "Fixture model pool",
            percent: 50,
            resets_at: at(40),
          },
        ],
      },
    ],
  };
};

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

test("@lab ended Claude sign-in leads from Usage to renewal", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page.route(path, (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        subscriptions: [
          { provider: "claude", state: "signed_out", meters: [] },
        ],
      },
    }),
  );
  await page.route("/api/v1/pi/claude-login", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        state: "missing",
        reason: "login_ended",
      },
    }),
  );
  await page.goto("/workspaces");
  await page.getByTestId("account-menu-trigger").click();
  const menu = page.getByTestId("menu-usage");
  const ended =
    /Claude-kirjautuminen on päättynyt|Your Claude sign-in has ended/;
  await expect(menu.locator(".usage-badge")).toHaveText("!");
  await expect(menu).toHaveAccessibleName(ended);
  await menu.click();
  await expect(page).toHaveURL(/\/settings\/usage$/);
  const card = page.getByTestId("usage-card-claude");
  await expect(card).toHaveAttribute("data-state", "signed_out");
  await expect(card.getByText(ended)).toBeVisible();
  await expect(card.getByRole("meter")).toHaveCount(0);
  await card.getByTestId("usage-claude-sign-in").click();
  await expect(page).toHaveURL(/\/settings\/ai#claude$/);
  const renewal = page.getByTestId("claude-refused");
  await expect(renewal.getByText(ended)).toBeVisible();
  await expect(renewal.getByTestId("claude-sign-in-start")).toBeEnabled();
});

for (const phone of [false, true]) {
  test(`@lab subscription experiment and Usage in the ${phone ? "phone sheet" : "desktop account menu"}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(
      phone ? { width: 390, height: 740 } : { width: 1440, height: 900 },
    );
    await page.request.get("/fixture/scenario?value=ready");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    let value = report("fresh");
    await page.route(path, async (route) => {
      await route.fulfill({ json: value });
    });
    const openAccount = async () => {
      if (phone) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      if (phone)
        await expect(page.getByTestId("account-menu-sheet")).toBeVisible();
    };
    await page.goto("/workspaces");
    await openAccount();
    await expect(page.getByTestId("menu-settings")).toBeVisible();
    const menu = page.getByTestId("menu-usage");
    const rings = menu.locator(".usage-ring");
    const ring = rings.first();
    await expect(rings).toHaveCount(4);
    await expect(ring).toHaveAttribute("data-provider", "claude");
    await expect(ring).toHaveAttribute("data-tone", "warning");
    await expect(ring.locator("svg").first()).toHaveAttribute("width", "24");
    await expect(menu.locator(".usage-menu-note")).toContainText(
      /loppuu|runs out/,
    );
    if (!phone) {
      await ring.hover();
      await expect(page.locator(".usage-hover-card")).toContainText(
        "Fixture provider label",
      );
    }
    const capture = process.env.OH_USAGE_CAPTURE_DIR;
    if (capture && testInfo.repeatEachIndex === 0) {
      await snapshot(page, `${capture}/${phone ? "phone" : "desktop"}-menu`, {
        labOrigin,
      });
    }
    await menu.click();
    await expect(page).toHaveURL(/\/settings\/usage$/);
    const usage = page.getByTestId("subscription-usage");
    const claude = usage.getByTestId("usage-card-claude");
    const warning = claude.getByRole("meter").first();
    await expect(warning).toHaveAccessibleName("Claude: Fixture model");
    await expect(warning).toHaveAttribute("data-tone", "warning");
    await expect(usage.getByRole("meter").nth(1)).toHaveAccessibleName(
      "Claude: Fixture provider label",
    );
    await expect(
      usage.getByRole("meter").nth(1).locator(".usage-bar-mark"),
    ).toHaveCount(0);
    const mark = await warning
      .locator(".usage-bar-mark")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(mark).not.toBe("rgba(0, 0, 0, 0)");
    const codex = usage.getByTestId("usage-card-codex");
    const go = usage.getByTestId("usage-card-opencode-go");
    const agy = usage.getByTestId("usage-card-antigravity");
    await expect(codex.getByRole("meter")).toHaveCount(2);
    await expect(go.getByRole("meter")).toHaveAttribute("aria-valuenow", "88");
    await expect(go.locator(".usage-bar-mark")).toHaveCount(0);
    await expect(agy.getByRole("meter")).toHaveAttribute("aria-valuenow", "50");
    if (capture && testInfo.repeatEachIndex === 0) {
      await snapshot(
        page,
        `${capture}/${phone ? "phone" : "desktop"}-subscriptions`,
        { labOrigin },
      );
    }
    const refresh = page.getByTestId("usage-refresh");
    value = report("fresh", 25);
    await refresh.click();
    await expect(warning).toHaveAttribute("data-tone", "calm");
    expect(
      await warning
        .locator(".usage-bar-mark")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe(mark);
    value = report("fresh", 100);
    await refresh.click();
    await expect(warning).toHaveAttribute("data-tone", "full");
    value = report("stale", 25);
    await refresh.click();
    await expect(claude).toHaveAttribute("data-state", "stale");
    await expect(claude.locator("time")).toBeVisible();
    value = report("unknown");
    await refresh.click();
    await expect(claude).toHaveAttribute("data-state", "unknown");
    await expect(claude.getByRole("meter")).toHaveCount(0);
    await expect(claude.locator("time")).toHaveCount(0);
    await expect(usage.getByRole("meter")).toHaveCount(4);
    // A failed refresh keeps the known subscriptions and offers a retry,
    // without showing the previous figures as current.
    await page.unroute(path);
    await page.route(path, (route) => route.fulfill({ status: 503, body: "" }));
    await refresh.click();
    await expect(usage.getByTestId("usage-failed")).toBeVisible();
    await expect(usage.locator(".usage-card")).toHaveCount(0);
    await expect(usage.getByTestId("usage-refresh")).toBeEnabled();
    await page.unroute(path);
    await page.route(path, async (route) => {
      await route.fulfill({ json: value });
    });
    // Only connected services have a card. Someone with none sees no usage
    // place and no error, neither in Usage nor in the account menu.
    value = { schema_version: 1, subscriptions: [] };
    await refresh.click();
    await expect(usage).toHaveCount(0);
    await page.goto("/workspaces");
    await openAccount();
    await expect(page.getByTestId("menu-usage")).toHaveCount(0);
    await page.goto("/settings/usage");
    await expect(page.getByTestId("subscription-usage")).toHaveCount(0);
    await expect(page.getByTestId("usage-failed")).toHaveCount(0);
    await expect(page.getByTestId("usage-none")).toHaveCount(0);
    await page.unroute(path);
    await page.route(path, (route) => route.fulfill({ status: 503, body: "" }));
    await page.goto("/workspaces");
    await openAccount();
    await expect(page.getByTestId("menu-usage")).toHaveCount(0);
    await page.goto("/settings/usage");
    await expect(page.getByTestId("subscription-usage")).toHaveCount(0);
    await expect(page.getByTestId("usage-failed")).toHaveCount(0);
  });
}
