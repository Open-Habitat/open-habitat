import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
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
    await expect(ring.locator(".usage-badge")).toHaveText("!");
    await expect(menu).toHaveAccessibleName(/loppuu|runs out/);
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
    // Only connected services have a card. Settings explains an empty report
    // but the next account menu leaves out the subscription row.
    value = { schema_version: 1, subscriptions: [] };
    await refresh.click();
    await expect(usage.getByTestId("usage-none")).toBeVisible();
    await expect(usage.locator(".usage-card")).toHaveCount(0);
    await page.goto("/workspaces");
    await openAccount();
    await expect(page.getByTestId("menu-usage")).toHaveCount(0);
    await page.goto("/settings/usage");
    await expect(page.getByTestId("usage-none")).toBeVisible();
    await expect(page.getByTestId("usage-failed")).toHaveCount(0);
    await page.unroute(path);
    await page.route(path, (route) => route.fulfill({ status: 503, body: "" }));
    await page.goto("/workspaces");
    await openAccount();
    await expect(page.getByTestId("menu-usage")).toHaveCount(0);
    await page.goto("/settings/usage");
    await expect(page.getByTestId("usage-failed")).toBeVisible();
    await expect(page.getByTestId("usage-refresh")).toBeEnabled();
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((ready) => {
    resolve = ready;
  });
  return { promise, resolve };
}

// Start before pressing the trigger so a short-lived first layout can't escape
// an assertion that only samples before and after the network round trip.
async function recordMenuFrames(page: Page) {
  return page.evaluateHandle(() => {
    const frames: { at: number; rects: [string, number[]][] }[] = [];
    let next: number;
    const record = (at: number) => {
      const menu = document.querySelector<HTMLElement>(".ah-account-menu");
      if (
        menu &&
        menu.getBoundingClientRect().height > 0 &&
        getComputedStyle(menu).visibility === "visible"
      ) {
        const parts = [
          menu.closest('[data-testid="account-menu-sheet"]') ?? menu,
          ...menu.querySelectorAll(
            '.ah-menu-heading, [data-menu-item], [role="separator"], .ah-account-menu-theme-row, [data-testid="sound-menu-state"]',
          ),
        ];
        frames.push({
          at,
          rects: parts.map((part) => {
            const { x, y, width, height } = part.getBoundingClientRect();
            return [
              part.getAttribute("data-menu-item") ??
                part.getAttribute("data-testid") ??
                part.className.toString(),
              [x, y, width, height],
            ];
          }),
        });
      }
      next = requestAnimationFrame(record);
    };
    next = requestAnimationFrame(record);
    return { frames, stop: () => cancelAnimationFrame(next) };
  });
}

for (const width of [1280, 390]) {
  for (const theme of ["light", "dark"]) {
    test(`@lab @account-menu-frames every menu row stays put at ${width}px in ${theme}`, async ({
      page,
    }, testInfo) => {
      const phone = width === 390;
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript((choice) => {
        localStorage.setItem("nah:theme", choice);
        // Someone else's empty reading must not hide this person's row.
        localStorage.setItem("nah:usage-ring-count:wid_another_fixture", "0");
      }, theme);
      await page.request.get("/fixture/scenario?value=ready");
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();

      const serverGate = deferred<void>();
      const serverName =
        "Example server with a deliberately long display name that cannot fit on the home row";
      await page.route("/api/v1/server", async (route) => {
        await serverGate.promise;
        await route.fulfill({
          json: { schema_version: 1, administrator: true, name: serverName },
        });
      });
      const preferencesPath = "/api/v1/account/preferences";
      const preferencesGate = deferred<void>();
      await page.route(preferencesPath, async (route) => {
        const response = await route.fetch();
        const json = await response.json();
        await preferencesGate.promise;
        await route.fulfill({
          response,
          json: { ...json, sound: { ...json.sound, enabled: false } },
        });
      });
      type Outcome = ReturnType<typeof report> | "failed";
      let reply = deferred<Outcome>();
      await page.route(path, async (route) => {
        const value = await reply.promise;
        if (value === "failed") await route.fulfill({ status: 503, body: "" });
        else await route.fulfill({ json: value });
      });
      await page.goto("/workspaces");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const trigger = page.getByTestId("account-menu-trigger");
      const menu = page.locator(".ah-account-menu");
      const usage = page.getByTestId("menu-usage");
      const placeholders = usage.locator(".usage-menu-placeholder");
      const admin = page.getByTestId("menu-administration");
      const home = page.getByTestId("menu-home");
      const capture =
        testInfo.repeatEachIndex === 0 && process.env.OH_USAGE_FRAME_DIR;
      const evidence: Record<string, unknown> = {};
      const captureState = (state: string) =>
        capture &&
        menu.screenshot({ path: `${capture}/${width}-${theme}-${state}.png` });
      const measure = async (
        label: string,
        count: number,
        settle: () => Promise<void>,
      ) => {
        if (phone) await page.getByTestId("navigation-open").click();
        const recording = await recordMenuFrames(page);
        try {
          await trigger.click();
          await expect(menu).toBeVisible();
          await expect(placeholders).toHaveCount(count);
          await expect(usage.locator(".usage-ring")).toHaveCount(0);
          await expect
            .poll(() => recording.evaluate(({ frames }) => frames.length))
            .toBeGreaterThanOrEqual(3);
          await settle();
          const beforeEnd = await recording.evaluate(
            ({ frames }) => frames.length,
          );
          await expect
            .poll(() => recording.evaluate(({ frames }) => frames.length))
            .toBeGreaterThanOrEqual(beforeEnd + 3);
          const frames = await recording.evaluate(({ frames, stop }) => {
            stop();
            return frames;
          });
          evidence[label] = frames;
          for (const [i, frame] of frames.entries()) {
            expect(
              frame.rects,
              `${label}, frame ${i} (${frame.at} ms)`,
            ).toEqual(frames[0].rects);
          }
        } finally {
          await recording.evaluate(({ stop }) => stop());
          await recording.dispose();
        }
      };
      const close = async () => {
        await page.keyboard.press("Escape");
        await expect(menu).toHaveCount(0);
        if (phone) await page.getByTestId("close-navigation").click();
        reply = deferred<Outcome>();
      };
      const calm = report("fresh", 25);
      calm.subscriptions = [calm.subscriptions[0]];
      await measure(
        "unknown to one calm ring; server reply arrives",
        1,
        async () => {
          await expect(admin).toHaveCount(0);
          await expect(home).not.toContainText(serverName);
          const slot = await placeholders.first().boundingBox();
          expect(slot).toMatchObject({ width: 24, height: 24 });
          await captureState("first-placeholder");
          const preferencesRead = page.waitForResponse(preferencesPath);
          preferencesGate.resolve();
          serverGate.resolve();
          reply.resolve(calm);
          await preferencesRead;
          await expect(home).toContainText(serverName);
          await expect(page.getByTestId("sound-summary")).toHaveCount(0);
          await expect(admin).toHaveCount(0);
          const ring = usage.locator('.usage-ring[data-tone="calm"]');
          await expect(ring).toBeVisible();
          expect(await ring.boundingBox()).toEqual(slot);
          await captureState("one-ring");
        },
      );
      await close();
      await measure(
        "one remembered slot to four rings with a warning",
        1,
        async () => {
          await expect(admin).toBeVisible();
          await expect(page.getByTestId("sound-summary")).toBeVisible();
          reply.resolve(report("fresh"));
          await expect(usage.locator(".usage-ring")).toHaveCount(4);
          await expect(
            usage.locator('.usage-ring[data-tone="warning"] .usage-badge'),
          ).toHaveText("!");
          await captureState("warning");
        },
      );
      await close();
      await page.reload();
      await measure(
        "four remembered slots to failure without figures",
        4,
        async () => {
          await captureState("four-placeholders");
          reply.resolve("failed");
          await expect(usage).toHaveAccessibleName(
            /Käyttötietoa ei saatu|Usage data is unavailable/,
          );
          await expect(usage.locator(".usage-ring")).toHaveCount(0);
        },
      );
      await close();
      const empty = { schema_version: 1, subscriptions: [] };
      await measure(
        "four remembered slots to empty without removing the row",
        4,
        async () => {
          reply.resolve(empty);
          await expect(usage).toHaveAccessibleName(
            /Yhdistettyjä tilauksia ei ole|No subscriptions are connected/,
          );
        },
      );
      await usage.click();
      await expect(page).toHaveURL(/\/settings\/usage$/);
      await expect(page.getByTestId("usage-none")).toBeVisible();
      await page.goto("/workspaces");
      reply = deferred<Outcome>();
      await measure(
        "known empty stays hidden even when a subscription arrives",
        0,
        async () => {
          await expect(usage).toHaveCount(0);
          const observed = page.waitForResponse(path);
          reply.resolve(calm);
          await observed;
          await expect
            .poll(() =>
              page.evaluate(() =>
                Object.keys(localStorage).some(
                  (key) =>
                    key.startsWith("nah:usage-ring-count:") &&
                    localStorage.getItem(key) === "1",
                ),
              ),
            )
            .toBe(true);
          await expect(usage).toHaveCount(0);
        },
      );
      await close();
      if (capture)
        await writeFile(
          `${capture}/${width}-${theme}-frames.json`,
          JSON.stringify(evidence, null, 2),
        );
    });
  }
}
