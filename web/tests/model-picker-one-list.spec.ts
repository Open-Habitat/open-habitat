import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// The composer's model picker as one list through the real gateway, daemon and preference
// store. The model catalog and Claude's sign-in are routed in the page, so
// the list can show several routes the synthetic Pi does not have.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const levels = ["off", "low", "medium", "high"];
const connected = [
  { id: "gpt-6-luna", name: "GPT-6 Luna" },
  { id: "gpt-6-astra", name: "GPT-6 Astra" },
  {
    provider: "claude-bridge",
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
  },
  { provider: "claude-bridge", id: "claude-opus-5-5", name: "Claude Opus 5.5" },
  { provider: "deepseek", id: "deepseek-chat", name: "DeepSeek Chat" },
  {
    provider: "openai",
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    thinking_levels: ["off", "low", "medium", "high", "xhigh"],
  },
].map((m) => ({ thinking_levels: levels, ...m }));

async function catalog(
  page: Page,
  models: object[],
  claude: "completed" | "idle",
  registered = false,
) {
  let writes = 0;
  await page.route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() !== "GET") writes++;
    const routes = registered
      ? (await (await page.request.get("/api/v1/server/ai-settings")).json())
          .routes
      : undefined;
    return route.fulfill({
      json: {
        schema_version: 1,
        default_provider: "openai-codex",
        default_model: "gpt-6-luna",
        default_thinking: "medium",
        routes,
        models,
      },
    });
  });
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({ json: { schema_version: 1, state: claude } }),
  );
  return () => writes;
}

async function prefer(page: Page, on: boolean) {
  const s = await (await page.request.get("/auth/session")).json();
  const put = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": s.csrf,
    },
    data: { experimental: { "model-picker-one-list": on } },
  });
  expect(put.status()).toBe(200);
}

async function newConversation(
  page: Page,
  width: number,
  on: boolean,
  china = false,
) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
  // A retired false value must not restore the old provider picker.
  if (!on) await prefer(page, false);
  if (china) {
    const { csrf } = await (await page.request.get("/auth/session")).json();
    const saved = await page.request.put("/api/v1/server/ai-settings", {
      headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": csrf },
      data: { region: "mainland_china", world: "cn" },
    });
    expect(saved.ok()).toBe(true);
  }
  await page.reload();
  if (width < 760) await page.getByTestId("navigation-open").click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
}

test("a workspace model starts a conversation without writing Pi's default", async ({
  page,
}) => {
  const writes = await catalog(page, connected, "completed");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  const tile = page.getByTestId("strip-model");
  await tile.click();
  const dialog = page.getByTestId("workspace-model-dialog");
  await dialog.getByTestId("model-openai-codex-gpt-6-astra").click();
  await dialog.getByTestId("segment-high").click();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(tile).toHaveAttribute("data-own", "");
  await page.reload();
  await expect(tile).toHaveAttribute("data-own", "");
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/conversations" &&
      response.request().method() === "POST",
  );
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  expect(await (await created).json()).toMatchObject({
    startup_choice: {
      provider: "openai-codex",
      model: "gpt-6-astra",
      thinking: "high",
      source: "workspace",
    },
  });
  expect(writes()).toBe(0);
});

test("a failed workspace model save is visible after outside dismissal", async ({
  page,
}) => {
  await catalog(page, connected, "completed");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  let attempts = 0;
  await page.route("**/api/v1/account/preferences", (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    attempts++;
    return route.fulfill({ status: 500 });
  });
  const tile = page.getByTestId("strip-model");
  const dialog = page.getByTestId("workspace-model-dialog");
  await tile.click();
  await dialog.getByTestId("model-openai-codex-gpt-6-astra").click();
  await page.mouse.click(10, 10);
  await expect(dialog).not.toBeVisible();
  await expect(page.getByTestId("workspace-model-save-error")).toBeVisible();
  await expect(tile).not.toHaveAttribute("data-own", "");
  expect(attempts).toBe(1);
});

test("the model chip applies a pick on Escape, outside click, or trigger close", async ({
  page,
}) => {
  await catalog(page, connected, "completed");
  await newConversation(page, 1280, true);
  const trigger = page.getByTestId("composer-model-picker");
  const menu = page.getByTestId("composer-model-menu");
  await trigger.click();
  await menu.getByTestId("model-openai-codex-gpt-6-astra").click();
  await menu.getByTestId("segment-high").click();
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute(
    "data-model",
    "openai-codex/gpt-6-astra",
  );
  await expect(trigger).toHaveAttribute("data-thinking", "high");

  await trigger.click();
  await menu.getByTestId("model-openai-gpt-6-luna").click();
  await page.mouse.click(10, 10);
  await expect(menu).not.toBeVisible();
  await expect(trigger).toHaveAttribute("data-model", "openai/gpt-6-luna");
  await expect(trigger).toHaveAttribute("data-thinking", "high");

  await trigger.click();
  await menu.getByTestId("segment-xhigh").click();
  await trigger.click();
  await expect(menu).not.toBeVisible();
  await expect(trigger).toHaveAttribute("data-thinking", "xhigh");
});

const ids = (page: Page, selector: string) =>
  page
    .getByTestId("composer-model-menu")
    .locator(selector)
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")));

for (const width of [1280, 390]) {
  test(`@model-picker-one-list one list: every connected route's models, keyboard choice, light and dark ${width}`, async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    const writes = await catalog(page, connected, "completed");
    await newConversation(page, width, true);
    const trigger = page.getByTestId("composer-model-picker");
    const menu = page.getByTestId("composer-model-menu");
    await trigger.click();
    await expect(menu.getByTestId("model-list")).toBeVisible();
    // Settings › Tekoäly's order, not the catalog's; no route choice.
    expect(await ids(page, "[data-testid^='model-route-']")).toEqual([
      "model-route-openai-codex",
      "model-route-claude-bridge",
      "model-route-openai",
      "model-route-deepseek",
    ]);
    expect(await ids(page, "[data-testid^='model-group-']")).toEqual([
      "model-group-subscription",
      "model-group-key",
    ]);
    await expect(menu.getByTestId("segment-openai")).toHaveCount(0);
    // It opens at Pi's default, and the same id under another route is
    // another choice.
    await expect(
      menu.getByTestId("model-openai-codex-gpt-6-luna"),
    ).toBeChecked();
    await expect(menu.getByTestId("model-openai-gpt-6-luna")).not.toBeChecked();

    for (const theme of ["light", "dark"]) {
      await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
      );
      const box = await menu.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(800);
      }
      expect(await menu.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(
        false,
      );
      expect(
        (await new AxeBuilder({ page }).include(".md-empty-picker").analyze())
          .violations,
      ).toEqual([]);
      await page.screenshot({
        path: info.outputPath(`one-list-${width}-${theme}.png`),
      });
    }

    // Keyboard: the radios are one group across the routes, so the arrow
    // keys move from one route's models into the next route's.
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    await menu.getByTestId("model-openai-codex-gpt-6-luna").focus();
    await page.keyboard.press("ArrowDown");
    await expect(
      menu.getByTestId("model-claude-bridge-claude-opus-5-5"),
    ).toBeChecked();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByTestId("model-openai-gpt-6-luna")).toBeChecked();
    // The levels follow the chosen route's model.
    await expect(menu.getByTestId("segment-xhigh")).toBeEnabled();
    await menu.getByTestId("segment-xhigh").click();
    await menu.getByTestId("model-commit").focus();
    await page.keyboard.press("Enter");
    await expect(menu).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("data-model", "openai/gpt-6-luna");
    await expect(trigger).toHaveAttribute("data-thinking", "xhigh");
    // Choosing for one conversation never writes Pi's default.
    expect(writes()).toBe(0);
  });
}

test("@model-picker-one-list one list with nothing connected offers the ways to connect, and an unconfirmed Claude sign-in hides its models", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await catalog(
    page,
    connected.filter((m) => m.provider === "claude-bridge"),
    "idle",
  );
  await newConversation(page, 1280, true);
  const menu = page.getByTestId("composer-model-menu");
  await page.getByTestId("composer-model-picker").click();
  await expect(menu.getByTestId("model-list-empty")).toBeVisible();
  await expect(menu.getByTestId("model-list")).toHaveCount(0);
  await expect(menu.getByTestId("model-commit")).toHaveCount(0);
  // Each route the product offers, by identity: the subscriptions, then keys.
  expect(await ids(page, "[data-testid^='model-connect-']")).toEqual(
    [
      "openai-codex",
      "claude-bridge",
      "google-ai-ultra",
      "kimi-coding",
      "zai",
      "minimax",
      "qwen-token-plan-individual",
      "openai",
      "anthropic",
      "google",
      "xai",
      "deepseek",
      "moonshotai",
    ].map((provider) => `model-connect-${provider}`),
  );
  expect(
    (await new AxeBuilder({ page }).include(".md-empty-picker").analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("one-list-empty.png") });
  await expect(menu.getByTestId("model-connect-zai")).toHaveAttribute(
    "href",
    "/settings/ai",
  );
  await expect(menu.getByTestId("model-connect-deepseek")).toHaveAttribute(
    "href",
    "/settings/ai#api-keys",
  );
  await menu.getByTestId("model-connect-google-ai-ultra").click();
  await expect(page).toHaveURL(/\/settings\/ai#google-ai$/);
  await expect(page.getByTestId("google-sign-in")).toBeFocused();
});

test("@model-picker-one-list a retired off choice still uses one model list", async ({
  page,
}) => {
  test.setTimeout(60000);
  await catalog(page, connected, "completed");
  await newConversation(page, 1280, false);
  const menu = page.getByTestId("composer-model-menu");
  await page.getByTestId("composer-model-picker").click();
  await expect(menu.getByTestId("segment-openai")).toHaveCount(0);
  await expect(menu.getByTestId("model-list-picker")).toBeVisible();
});

for (const china of [false, true]) {
  test(`${china ? "Mainland China" : "global / both"}: registered routes and regional choice`, async ({
    page,
  }) => {
    const writes = await catalog(
      page,
      [
        ...connected,
        {
          provider: "zai-coding-cn",
          id: "local-glm",
          name: "GLM",
          thinking_levels: ["off"],
        },
        {
          provider: "moonshotai-cn",
          id: "local-kimi",
          name: "Kimi",
          thinking_levels: ["off"],
        },
        { provider: "kimi-coding", id: "code-kimi", name: "Kimi Code" },
        { provider: "qwen-token-plan-cn", id: "team-qwen", name: "Qwen" },
      ],
      "completed",
      true,
    );
    await newConversation(page, china ? 390 : 1280, true, china);
    const trigger = page.getByTestId("composer-model-picker");
    const menu = page.getByTestId("composer-model-menu");
    await trigger.click();
    await expect(menu.getByTestId("model-list")).toBeVisible();
    expect(await ids(page, "[data-testid^='model-route-']")).toEqual(
      (china
        ? [
            "kimi-coding",
            "zai-coding-cn",
            "qwen-token-plan-cn",
            "openai-codex",
            "claude-bridge",
            "deepseek",
            "moonshotai-cn",
            "openai",
          ]
        : [
            "openai-codex",
            "claude-bridge",
            "kimi-coding",
            "zai-coding-cn",
            "qwen-token-plan-cn",
            "openai",
            "deepseek",
            "moonshotai-cn",
          ]
      ).map((id) => `model-route-${id}`),
    );
    await expect(
      menu
        .getByTestId("model-group-subscription")
        .locator("..")
        .getByTestId("model-route-zai-coding-cn"),
    ).toBeVisible();
    await expect(
      menu.getByTestId("model-region-zai-coding-cn"),
    ).toHaveAttribute("data-region", "mainland-china");
    const western = menu.getByTestId("model-openai-gpt-6-luna");
    if (china) {
      await expect(western).toBeDisabled();
      await expect(menu.getByTestId("model-commit")).toBeDisabled();
    } else await expect(western).toBeEnabled();
    for (const [provider, model] of [
      ["kimi-coding", "code-kimi"],
      ["qwen-token-plan-cn", "team-qwen"],
    ]) {
      await expect(
        menu
          .getByTestId(`model-route-${provider}`)
          .getByTestId("ai-interactive-only"),
      ).toBeVisible();
      await menu.getByTestId(`model-${provider}-${model}`).check();
      await expect(
        menu.getByTestId("chat-only-conversation-choice"),
      ).toBeVisible();
      await menu.getByTestId("model-commit").click();
      await expect(trigger).toHaveAttribute(
        "data-model",
        `${provider}/${model}`,
      );
      await expect(trigger.getByTestId("ai-interactive-only")).toBeVisible();
      if (provider === "kimi-coding") await trigger.click();
    }
    expect(writes()).toBe(0);
  });
}
