import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").first().click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const { csrf } = await (await page.request.get("/auth/session")).json();
  return { Origin: hostOrigin, "X-Agent-Host-CSRF": csrf };
}

const dialog = (page: Page) =>
  page.getByRole("dialog").and(page.getByTestId("api-key-dialog"));
const quick = (page: Page, service: string) =>
  page.getByRole("button").and(page.getByTestId(`ai-quick-${service}`));

for (const china of [false, true]) {
  test(`${china ? "Mainland China" : "global / Western"} Settings groups, regional key and confirmed removal`, async ({
    page,
  }) => {
    const headers = await signIn(page);
    if (china) {
      // A person who connected OpenAI before the server moved can still remove it.
      const saved = await page.request.post("/api/v1/pi/credentials", {
        headers,
        data: { provider: "openai", key: `sk-${"a".repeat(24)}west` },
      });
      expect(saved.ok()).toBe(true);
    }
    const saved = await page.request.put("/api/v1/server/ai-settings", {
      headers,
      data: china
        ? { region: "mainland_china", world: "cn" }
        : { region: "global", world: "west" },
    });
    expect(saved.ok()).toBe(true);
    await page.goto("/settings/ai");
    const subscriptions = page.getByTestId("ai-offers-subscription");
    const glm = quick(page, "glm-coding-plan");
    await expect(subscriptions).toBeVisible();
    await expect(page.getByTestId("ai-supergrok-note")).toBeVisible();
    await expect(quick(page, "supergrok")).toHaveCount(0);
    if (china) {
      const fold = page.getByTestId("ai-unavailable-subscription");
      await expect(fold).toHaveJSProperty("open", false);
      await expect(glm).toBeVisible();
      await fold.getByTestId("ai-world-fold").click();
      await expect(fold.getByRole("listitem")).toHaveCount(2);
      await expect(subscriptions.getByTestId("pi-sign-in")).toHaveCount(0);
      const openai = page.getByTestId("api-key-row-openai");
      await expect(openai).toBeVisible();
      const mark = openai.locator('.provider-mark[data-provider="openai"]');
      await expect(mark).toHaveCSS("height", "36px");
      await expect(mark).toHaveCSS("width", "36px");
      await expect(mark).toHaveCSS("mask-image", /url\(/);
      await expect(openai.locator(".mg")).toHaveCount(0);
      await expect(openai.getByTestId("api-key-add")).toHaveCount(0);
      await expect(openai.getByTestId("api-key-remove-open")).toBeEnabled();
    } else {
      await expect(subscriptions.getByTestId("pi-sign-in")).toBeVisible();
      await expect(quick(page, "xai-grok")).toBeVisible();
      const fold = page.getByTestId("ai-other-subscription");
      await expect(fold).toHaveJSProperty("open", false);
      await expect(glm).toBeHidden();
      await fold.getByTestId("ai-world-fold").click();
      await expect(fold.getByTestId("ai-quick-glm-coding-plan")).toBeVisible();
    }
    await expect(
      glm.locator('.provider-mark[data-provider="zai"]'),
    ).toBeVisible();
    await glm.click();
    const editor = dialog(page);
    const region = editor.getByTestId("ai-key-region");
    const key = editor.getByTestId("api-key-input");
    const first = china ? "zai-coding-cn" : "zai";
    const chosen = china ? "zai" : "zai-coding-cn";
    await expect(region).toHaveValue(first);
    await expect(editor.getByTestId("ai-key-provider-id")).toHaveText(first); // Pi ID is the contract.
    const literal = "exampletest.dem0";
    await key.fill(literal);
    await region.selectOption(chosen);
    await expect(key).toHaveValue("");
    await expect(editor.getByTestId("ai-key-provider-id")).toHaveText(chosen);
    await key.fill(literal);
    await editor.getByTestId("api-key-save").click();
    await expect(editor).toHaveCount(0);
    const row = page.getByTestId(`api-key-row-${chosen}`);
    await expect(row).toBeFocused();
    await expect(
      page
        .locator('[aria-labelledby="ai-subscriptions-heading"]')
        .getByTestId(`api-key-row-${chosen}`),
    ).toBeVisible();
    await expect(row.getByTestId("ai-subscription-key")).toBeVisible();
    await expect(page.getByTestId(`api-key-row-${first}`)).toHaveCount(0);
    const keys = async () =>
      (await (await page.request.get("/api/v1/pi/credentials")).json()).keys;
    expect((await keys())[chosen]).toEqual({ present: true, suffix: "dem0" });
    expect((await keys())[first].present).toBe(false);
    await row.getByTestId("api-key-remove-open").click();
    await page.getByTestId("ai-key-removal").getByTestId("cancel").click();
    await expect(row).toBeVisible();
    await row.getByTestId("api-key-remove-open").click();
    await page.getByTestId("api-key-remove-confirm").click();
    await expect(row).toHaveCount(0);
    expect((await keys())[chosen].present).toBe(false);
  });
}

test("a saved key without a suffix shows a plain status and replacement message", async ({
  page,
}) => {
  await signIn(page);
  const keys = {
    anthropic: { present: true, suffix: null },
    openai: { present: true, suffix: "demo" },
    deepseek: { present: false, suffix: null },
    google: { present: false, suffix: null },
  };
  await page.route("**/api/v1/pi/credentials", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        ...keys,
        keys,
        subscription: { present: false },
      },
    }),
  );
  await page.goto("/settings/ai");
  const row = page.getByTestId("api-key-row-anthropic");
  const saved = row.getByText("tallennettu avain", { exact: true });
  await expect(saved).toBeVisible();
  await expect(saved).toHaveCSS("font-family", /sans-serif/);
  await expect(row.getByTestId("api-key-suffix")).toHaveCount(0);
  await expect(
    page.getByTestId("api-key-row-openai").getByTestId("api-key-suffix"),
  ).toHaveText("sk-…demo");
  await row.getByTestId("api-key-add").click();
  await expect(dialog(page)).toContainText(
    "Uusi avain korvaa tallennetun avaimen.",
  );
});

test("a direct link waits to focus the API key group until the registry is known", async ({
  page,
}) => {
  await signIn(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/server/ai-settings", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/settings/ai#api-keys");
  await expect(page.getByTestId("settings-section-tekoaly")).toBeVisible();
  const keys = page.locator('[data-settings-row="api-keys"]');
  await expect(keys).toHaveCount(0);
  release();
  await expect(keys).toBeFocused();
  await expect(keys.getByTestId("ai-offers-key")).toBeVisible();
});

for (const width of [1440, 360]) {
  test(`AI connection failures reread rather than repeat a key write at ${width}px`, async ({
    page,
  }) => {
    await signIn(page);
    await page.setViewportSize({ width, height: 900 });
    let readFails = true;
    await page.route("**/api/v1/server/ai-settings", (route) =>
      readFails ? route.abort() : route.continue(),
    );
    let writes = 0;
    await page.route("**/api/v1/pi/credentials", (route) => {
      if (route.request().method() === "GET") return route.continue();
      writes++;
      return route.abort();
    });
    await page.goto("/settings/ai");
    const retry = page.getByTestId("ai-connections-retry");
    const failure = page
      .locator("[data-service-status]")
      .filter({ has: retry });
    await expect(failure).toHaveAttribute("data-service-status", "info");
    readFails = false;
    await retry.click();
    await quick(page, "openai").click();
    await dialog(page)
      .getByTestId("api-key-input")
      .fill(`sk-${"a".repeat(24)}demo`);
    await dialog(page).getByTestId("api-key-save").click();
    await expect(failure).toHaveAttribute("data-service-status", "uncertain");
    await expect(failure).toContainText("Tulos epävarma");
    await expect(dialog(page)).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await retry.click();
    await expect(quick(page, "openai")).toBeVisible();
    await expect(failure).toHaveCount(0);
    expect(writes).toBe(1);
  });
}

for (const width of [1440, 390]) {
  test.describe(`subscription warnings at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: true });

    test("explain chat-only plans without opening their connection dialog", async ({
      page,
    }) => {
      const headers = await signIn(page);
      const saved = await page.request.put("/api/v1/server/ai-settings", {
        headers,
        data: { region: "global", world: "both" },
      });
      expect(saved.ok()).toBe(true);
      await page.goto("/settings/ai");

      const subscriptions = page.getByTestId("ai-offers-subscription");
      const warningId = "ai-chat-only-warning";
      const kimi = quick(page, "kimi-code");
      const warning = kimi.locator("..").getByTestId(warningId);
      await expect(subscriptions.getByTestId(warningId)).toHaveCount(2);
      await expect(warning).toBeVisible();
      await expect(
        quick(page, "qwen-token-plan").locator("..").getByTestId(warningId),
      ).toBeVisible();
      await expect(quick(page, "glm-coding-plan")).toBeVisible();
      await expect(
        subscriptions.getByTestId("ai-interactive-only"),
      ).toHaveCount(0);
      await expect(
        page.getByTestId("ai-offers-key").getByTestId(warningId),
      ).toHaveCount(0);

      const limit =
        "Ei ajastettuihin ajoihin, workereihin eikä kuvakkeisiin tai tilannekatsauksiin.";
      const tip = page.getByRole("tooltip").filter({ hasText: limit });
      await kimi.hover();
      await expect(tip).toBeVisible();
      await tip.hover();
      await expect(tip).toBeVisible();
      await page.mouse.move(1, 1);
      await expect(tip).toBeHidden();

      await kimi.focus();
      await page.keyboard.press("Tab");
      await expect(warning).not.toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(kimi).toBeFocused();
      await expect(kimi).toHaveAccessibleDescription(limit);
      await expect(tip).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(tip).toBeHidden();

      await warning.tap();
      await expect(tip).toBeVisible();
      await expect(dialog(page)).toHaveCount(0);
      await warning.tap();
      await expect(tip).toBeHidden();
      await warning.tap();
      await expect(tip).toBeVisible();
      await kimi.tap();
      await expect(tip).toBeHidden();

      const editor = dialog(page);
      const uses = editor.getByTestId("chat-only-uses");
      await expect(uses.getByRole("listitem")).toHaveText([
        "Keskustelut, joissa itse kirjoitat",
        "Ei ajastettuihin ajoihin, ei myöskään Aja nyt -toiminnolla",
        "Ei workereihin eikä automaattisiin avustajakierroksiin",
        "Ei kuvakkeisiin eikä tilannekatsauksiin",
      ]);
      await expect(editor.getByTestId("api-key-save")).toBeDisabled();
    });
  });
}

test("connect Kimi Code and Qwen plans, one per region", async ({ page }) => {
  const headers = await signIn(page);
  const add = (provider: string) =>
    page.request.post("/api/v1/pi/credentials", {
      headers,
      data: { provider, key: "sk-sp-synthetic-1234567" },
    });
  const personal = "qwen-token-plan-individual-cn";
  const singapore = "qwen-token-plan";
  const conflict = "qwen-token-plan-cn";
  await page.goto("/settings/ai");
  const editor = dialog(page);
  const input = editor.getByTestId("api-key-input");
  const save = editor.getByTestId("api-key-save");
  const connect = async (id: string, key: string) => {
    await expect(editor.getByTestId("ai-key-provider-id")).toHaveText(id);
    await expect(editor.getByTestId("ai-interactive-only")).toBeVisible();
    await input.fill(key);
    await save.click();
    const row = page.getByTestId(`api-key-row-${id}`);
    await expect(row.getByTestId("ai-interactive-only")).toBeVisible();
    await expect(row.getByTestId("api-key-add")).toBeEnabled();
    await expect(row.getByTestId("api-key-remove-open")).toBeEnabled();
  };
  await quick(page, "kimi-code").click();
  await input.fill("sk-sp-synthetic-1234567");
  await expect(save).toBeDisabled();
  await connect("kimi-coding", "sk-kimi-synthetic-1234567");

  const qwen = quick(page, "qwen-token-plan");
  await qwen.click();
  const region = editor.getByTestId("ai-key-region");
  await region.selectOption(personal);
  await expect(editor.getByTestId("ai-plan-limit")).toBeVisible();
  await connect(personal, "sk-sp-synthetic-1234567");
  await qwen.click();
  await region.selectOption(conflict);
  await expect(editor.getByTestId("ai-key-plan-conflict")).toBeVisible();
  await expect(save).toBeDisabled();
  const refused = await add(conflict);
  expect(refused.status()).toBe(409);
  expect((await refused.json()).error).toMatchObject({
    code: "provider_conflict",
  });
  await region.selectOption(singapore);
  await connect(singapore, "sk-sp-synthetic-7654321");
  const providers = ["kimi-coding", personal, singapore];
  const credentials = await (
    await page.request.get("/api/v1/pi/credentials")
  ).json();
  expect(credentials.keys["kimi-coding"]).toMatchObject({
    present: true,
    suffix: "4567",
  });
  expect(credentials.keys[personal]).toMatchObject({
    present: true,
    suffix: "4567",
  });
  expect(credentials.keys[singapore]).toMatchObject({
    present: true,
    suffix: "4321",
  });
  // The fake catalog has no Kimi or Qwen models. Make them available to
  // the list so the recap exclusion, not missing catalog entries, hides them.
  await page.route("**/api/v1/pi/models", async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    catalog.models.push(
      ...providers.map((provider) => ({
        provider,
        id: "synthetic-model",
        name: "Synthetic model",
      })),
    );
    await route.fulfill({ response, json: catalog });
  });
  await page.goto("/settings/recap");
  await page.getByTestId("recap-model-trigger").click();
  const recap = page.getByTestId("recap-model-menu");
  await expect(recap.getByTestId("model-automatic")).toBeVisible();
  await recap.getByTestId("quick-all").click();
  for (const provider of providers)
    await expect(
      recap.getByTestId(`quick-pick-${provider}-synthetic-model`),
    ).toBeDisabled();
});
