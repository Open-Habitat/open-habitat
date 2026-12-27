import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
async function settings(page: Page) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await page.goto("/settings");
  await page
    .getByRole("link")
    .and(page.getByTestId("settings-tekoaly"))
    .click();
  await openDefault(page);
  await expect(
    page.getByTestId("quick-pick-openai-codex-gpt-6.1-sol"),
  ).toBeVisible();
}
const pressed = (locator: ReturnType<Page["getByTestId"]>) =>
  locator.getAttribute("aria-pressed");
/** The default model's chooser opens from its settings row. */
async function openDefault(page: Page) {
  await page
    .getByRole("button")
    .and(page.getByTestId("default-model-trigger"))
    .click();
  await expect(
    page.getByRole("dialog").and(page.getByTestId("default-model-menu")),
  ).toBeVisible();
}

test("opening the list and browsing older models never changes the default", async ({
  page,
}) => {
  let writes = 0;
  let initial = "gpt-6.1-sol";
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({ json: { schema_version: 1, state: "completed" } }),
  );
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() === "POST") {
      writes++;
      await route.fulfill({ status: 503, body: "unexpected write" });
      return;
    }
    const response = await route.fetch();
    const body = await response.json();
    body.default_provider = "openai-codex";
    body.default_model = initial;
    body.models.unshift(
      body.models.splice(
        body.models.findIndex((m: { id: string }) => m.id === "gpt-5.4"),
        1,
      )[0],
    );
    body.models.push({
      provider: "claude-bridge",
      id: "claude-fable-5-1",
      name: "Claude Fable",
      thinking_levels: ["off"],
    });
    await route.fulfill({ response, json: body });
  });
  await settings(page);
  const menu = page
    .getByRole("dialog")
    .and(page.getByTestId("default-model-menu"));
  const sol = menu.getByTestId("quick-pick-openai-codex-gpt-6.1-sol");
  expect(await pressed(sol)).toBe("true");
  await expect(menu.getByTestId("quick-pick-openai-codex-gpt-5.4")).toHaveCount(
    0,
  );
  await menu.getByTestId("quick-all").click();
  const claude = menu.getByTestId("quick-pick-claude-bridge-claude-fable-5-1");
  await expect(claude).toBeVisible();
  expect(await pressed(claude)).toBe("false");
  await expect(menu.getByTestId("quick-pick-openai-codex-gpt-5.4")).toHaveCount(
    0,
  );
  await menu.getByTestId("quick-older-openai-codex").click();
  const older = menu.getByTestId("quick-pick-openai-codex-gpt-5.4");
  await expect(older).toBeVisible();
  expect(await pressed(sol)).toBe("true");
  expect(writes).toBe(0);
  initial = "gpt-5.4";
  await page.reload();
  await page
    .getByRole("link")
    .and(page.getByTestId("settings-tekoaly"))
    .click();
  await openDefault(page);
  await expect(
    menu.getByTestId("quick-pick-openai-codex-gpt-5.4"),
  ).toHaveAttribute("data-current", "true");
});

test("a model choice shows at once with its thinking levels, Pi confirms in the background, and a refusal reverts it", async ({
  page,
}) => {
  await settings(page);
  const menu = page
    .getByRole("dialog")
    .and(page.getByTestId("default-model-menu"));
  const sol = menu.getByTestId("quick-pick-openai-codex-gpt-6.1-sol");
  const luna = menu.getByTestId("quick-pick-openai-codex-gpt-6-luna");
  const solHigh = menu
    .getByTestId("quick-level-openai-codex-gpt-6.1-sol")
    .getByTestId("segment-high");
  const releases: (() => void)[] = [];
  let fail = false;
  let writes = 0;
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    writes++;
    await new Promise<void>((resolve) => releases.push(resolve));
    if (fail) await route.fulfill({ status: 503, body: "unavailable" });
    else {
      const response = await route.fetch();
      await route.fulfill({ response });
    }
  });
  const release = async (n: number) => {
    await expect.poll(() => releases.length).toBe(n);
    releases[n - 1]();
  };
  await sol.click();
  // The choice and its thinking levels are usable before Pi answers
  // (Jari 17.10.2026: levels are known with the catalog).
  expect(await pressed(sol)).toBe("true");
  await expect(luna).toBeEnabled();
  await solHigh.click();
  await expect(solHigh).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("alert")).toHaveCount(0);
  // Only one write is outstanding; the newer choice waits and supersedes.
  expect(writes).toBe(1);
  // The rest of settings stays responsive while the host is outstanding.
  // The chooser closes; reopened, it still shows the wait.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("default-model-menu")).toBeHidden();
  await page
    .getByRole("button")
    .and(page.getByTestId("segment-visible"))
    .click();
  await expect(page.getByTestId("default-model-trigger")).toHaveAttribute(
    "data-thinking",
    "high",
  );
  await openDefault(page);
  await expect(page.getByTestId("model-save-state")).toHaveAttribute(
    "data-pending",
    "true",
  );
  await expect(page.getByTestId("model-save-state")).toBeVisible();
  await release(1);
  await release(2);
  await expect(page.getByTestId("model-save-state")).toHaveAttribute(
    "data-pending",
    "false",
  );
  expect(await pressed(sol)).toBe("true");
  await expect(solHigh).toHaveAttribute("aria-pressed", "true");
  expect(writes).toBe(2);
  fail = true;
  await luna.click();
  expect(await pressed(luna)).toBe("true");
  await release(3);
  // An unconfirmed reply rereads Pi's default: Pi kept Sol, so it reverts.
  await expect(page.getByTestId("model-save-refused")).toBeVisible();
  expect(await pressed(sol)).toBe("true");
  await expect(solHigh).toHaveAttribute("aria-pressed", "true");
  expect(writes).toBe(3);
  const saved = await (await page.request.get("/api/v1/pi/models")).json();
  expect(saved.default_model).toBe("gpt-6.1-sol");
  expect(saved.default_thinking).toBe("high");
  await page.reload();
  await page
    .getByRole("link")
    .and(page.getByTestId("settings-tekoaly"))
    .click();
  await openDefault(page);
  expect(await pressed(sol)).toBe("true");
  await expect(solHigh).toHaveAttribute("aria-pressed", "true");
});

test("a chat-only default previews schedules, discards a dismissed draft and shows a refusal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 720 });
  const inherited = "sch_0000000000000001";
  const explicit = "sch_0000000000000002";
  const scheduled = {
    workspace_id: "ws_synthetic",
    prompt: "Check the notes",
    every: "daily",
    time: "16:00",
    zone: "Europe/Helsinki",
    cadence_text: "daily at 16:00",
    notify: "attention",
    state: "active",
    new: false,
    run_count: 0,
    created_by: { agent_id: null, at: "2026-12-10T00:00:00Z", what: "created" },
    next_run_at: "2026-12-14T14:00:00Z",
  };
  await page.route("**/api/v1/schedules", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        enabled: true,
        limits: { active: 2, max_active: 10 },
        schedules: [
          { ...scheduled, id: inherited, name: "Daily report" },
          {
            ...scheduled,
            id: explicit,
            name: "Morning briefing",
            model: "openai-codex/gpt-6.1-sol",
          },
        ],
      },
    }),
  );
  let writes = 0;
  let provider = "openai-codex";
  let model = "gpt-6.1-sol";
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() === "POST") {
      writes++;
      if (writes === 1) {
        return route.fulfill({
          status: 409,
          json: { schema_version: 1, error: { code: "busy", message: "Busy" } },
        });
      }
      ({ provider, model } = route.request().postDataJSON());
    }
    const response = await route.fetch({ method: "GET", postData: undefined });
    const body = await response.json();
    const ai = await page.request.get("/api/v1/server/ai-settings");
    body.routes = (await ai.json()).routes;
    body.default_provider = provider;
    body.default_model = model;
    body.default_thinking = "off";
    body.models.push({
      provider: "kimi-coding",
      id: "chat-fixture",
      name: "Kimi Code",
      thinking_levels: ["off"],
    });
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/v1/pi/model-list", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({
      json: {
        schema_version: 1,
        chosen: false,
        revision: "0".repeat(64),
        entries: [
          ["openai-codex", "gpt-6.1-sol"],
          ["kimi-coding", "chat-fixture"],
        ].map(([provider, model]) => ({
          provider,
          model,
          thinking: "off",
          used_by: { schedules: [], workspaces: [] },
        })),
        kept_old: [],
        has_unrepresented_patterns: false,
      },
    });
  });
  await settings(page);
  const menu = page
    .getByRole("dialog")
    .and(page.getByTestId("default-model-menu"));
  const trigger = page.getByTestId("default-model-trigger");
  const restricted = menu.getByTestId("quick-pick-kimi-coding-chat-fixture");
  const preview = page.getByTestId("default-model-impact");
  const confirm = preview.getByTestId("default-model-impact-confirm");
  await restricted.click();
  await expect(preview).toBeFocused();
  await expect(confirm).toBeInViewport();
  await expect(
    preview.getByTestId(`default-model-schedule-${inherited}`),
  ).toHaveAttribute("data-impact", "inherits");
  await expect(
    preview.getByTestId(`default-model-schedule-${explicit}`),
  ).toHaveAttribute("data-impact", "own");
  await expect(trigger).toHaveAttribute("data-provider", "openai-codex");
  await page.keyboard.press("Escape");
  await openDefault(page);
  await expect(preview).toHaveCount(0);
  expect(writes).toBe(0);
  await restricted.click();
  await confirm.click();
  await expect(page.getByTestId("default-model-menu")).toBeHidden();
  await expect(
    page.getByRole("alert").and(page.getByTestId("model-save-refused")),
  ).toBeInViewport();
  await expect(trigger).toHaveAttribute("data-provider", "openai-codex");
  await openDefault(page);
  await restricted.click();
  await confirm.click();
  const summary = page.getByTestId("default-model-impact-summary");
  await expect(
    summary.getByTestId(`default-model-schedule-${inherited}`),
  ).toBeVisible();
  await expect(
    summary.getByTestId(`default-model-schedule-${explicit}`),
  ).toHaveCount(0);
  expect(writes).toBe(2);
  await expect(page.getByTestId("default-model-menu")).toBeHidden();
  await expect(trigger).toBeFocused();
  await summary.getByTestId("default-model-open-schedule").click();
  await expect(page).toHaveURL(
    new RegExp(`/schedules\\?schedule=${inherited}`),
  );
});

test("unsigned Claude is hidden despite catalog entries", async ({ page }) => {
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({ json: { schema_version: 1, state: "missing" } }),
  );
  await page.route("**/api/v1/pi/models", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.models.push({
      provider: "claude-bridge",
      id: "claude-fable-5-1",
      name: "Claude Fable",
      thinking_levels: ["off"],
    });
    await route.fulfill({ response, json: body });
  });
  await settings(page);
  const menu = page
    .getByRole("dialog")
    .and(page.getByTestId("default-model-menu"));
  await menu.getByTestId("quick-all").click();
  await expect(
    menu.getByTestId("quick-pick-claude-bridge-claude-fable-5-1"),
  ).toHaveCount(0);
});

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const)
  test(`${device}: the default-model row opens its chooser, a choice shows on the row, and closing returns focus`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.route("**/api/v1/pi/claude-login", (route) =>
      route.fulfill({ json: { schema_version: 1, state: "completed" } }),
    );
    await page.goto("/workspaces");
    await page
      .getByRole("button")
      .and(page.getByTestId("github-sign-in"))
      .click();
    await page.getByRole("link").nth(0).click();
    await page.goto("/settings/ai");
    const row = page.locator('[data-settings-row="default-model"]');
    const trigger = row
      .getByRole("button")
      .and(page.getByTestId("default-model-trigger"));
    const menu = page
      .getByRole("dialog")
      .and(page.getByTestId("default-model-menu"));
    // The synthetic host starts with no default.
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toContainText("Ei valittu");
    await expect(trigger.locator(".provider-mark")).toHaveCount(0);
    await expect(menu).toBeHidden();
    // The value is a control at the row's size, not a page-size field.
    const box = await trigger.boundingBox();
    expect(box?.height).toBeLessThanOrEqual(40);
    await trigger.click();
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menuBox = await menu.boundingBox();
    expect(menuBox).not.toBeNull();
    if (menuBox) {
      expect(menuBox.x).toBeGreaterThanOrEqual(0);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(viewport.width);
      if (device === "phone")
        // A bottom sheet on phones.
        expect(Math.round(menuBox.y + menuBox.height)).toBeGreaterThanOrEqual(
          viewport.height - 1,
        );
      else expect(menuBox.y).toBeGreaterThan(box?.y ?? 0);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    // Without a default, focus starts in the chooser itself.
    await expect(menu).toBeFocused();
    await page.screenshot({
      path: testInfo.outputPath(`evidence/default-model-${device}-open.png`),
    });
    const luna = menu.getByTestId("quick-pick-openai-codex-gpt-6-luna");
    await luna.click();
    expect(await pressed(luna)).toBe("true");
    await expect(trigger).toHaveAttribute("data-model", "gpt-6-luna");
    // The row names the model, its route and the thinking level.
    await expect(trigger).toContainText("Luna");
    await expect(trigger).toContainText("ChatGPT-tilaus");
    await expect(
      trigger.locator('.provider-mark[data-provider="openai"]'),
    ).toBeVisible();
    await expect(trigger.locator(".mg")).toHaveCount(0);
    await expect(trigger).toHaveAttribute("data-thinking", /.+/);
    // Escape closes and returns focus to the row's control.
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    // Reopened, the chooser keeps the current default.
    await trigger.click();
    expect(await pressed(luna)).toBe("true");
    // The close button closes as Escape does.
    await menu
      .getByRole("button")
      .and(page.getByTestId("default-model-close"))
      .click();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    // An outside pointer closes without taking the focus back.
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    const saved = await (await page.request.get("/api/v1/pi/models")).json();
    expect(saved.default_model).toBe("gpt-6-luna");
    await page.screenshot({
      path: testInfo.outputPath(`evidence/default-model-${device}-row.png`),
    });
  });
