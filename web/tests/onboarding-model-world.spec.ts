import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { confirmGitIdentity, skipAgentNote } from "./git-identity-helper";
import { expect, type Page, test } from "./worker-host";

const options = { baseURL: hostOrigin, ignoreHTTPSErrors: true };
test.use(options);

async function login(page: Page, index: number) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").nth(index).click();
}

for (const china of [true, false]) {
  const name = china ? "mainland China / Chinese" : "global / both";
  test(`${name}: server setting, onboarding suggestion and the person's routes`, async ({
    page,
    browser,
  }) => {
    await login(page, 0);
    await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
    expect(
      (await page.request.get("/api/v1/server/ai-settings")).ok(),
    ).toBeTruthy();
    await page.goto("/settings/onboarding");
    await page.getByTestId("onboarding-route-ai").click();
    await page.getByTestId("onboarding-ai-server-link").click();
    await expect(page.getByTestId("server-ai-region")).toHaveValue("global");
    await expect(page.getByTestId("server-ai-world")).toHaveValue("both");
    if (china) {
      await page.getByTestId("server-ai-region").selectOption("mainland_china");
      await expect(page.getByTestId("server-ai-world")).toHaveValue("cn");
      await expect(
        page.locator('[data-testid="server-ai-world"] option[value="west"]'),
      ).toHaveJSProperty("disabled", true);
      await expect(
        page.locator('[data-testid="server-ai-world"] option[value="both"]'),
      ).toHaveJSProperty("disabled", true);
      await page.getByTestId("server-ai-save").click();
      await expect(page.getByTestId("server-ai-save")).toBeDisabled();
      await expect
        .poll(
          async () =>
            (
              await (
                await page.request.get("/api/v1/server/ai-settings")
              ).json()
            ).world,
        )
        .toBe("cn");
    }

    await page.goto("/settings/onboarding");
    await page.getByTestId("onboarding-route-ai").click();
    await expect(
      page.getByTestId("onboarding-ai-settings-summary"),
    ).toContainText(china ? /Kiina|China/ : /Molemmat|Both/);
    await page
      .getByTestId("onboarding-ai-way")
      .getByTestId("segment-default")
      .click();
    const offers = page.getByTestId("onboarding-ai-default");
    await expect(
      offers.getByText("GLM Coding Plan", { exact: true }),
    ).toHaveCount(2);
    await expect(offers.getByText(/ChatGPT/)).toHaveCount(china ? 0 : 1);
    await expect(offers.getByText(/Kimi Code|Token Plan/)).toHaveCount(0);
    const id = china ? "zai-coding-cn" : "openai-codex";
    await expect
      .poll(
        async () =>
          (await (await page.request.get("/api/v1/server/onboarding")).json())
            .ai_account.offer,
      )
      .toBe(id);
    await page
      .getByTestId("onboarding-ai-way")
      .getByTestId("segment-key")
      .click();
    await page.getByTestId("site-key-page-link").click();
    const routes = page.getByTestId("site-key-provider-route");
    await expect(routes.locator('option[value="moonshotai-cn"]')).toHaveCount(
      1,
    );
    await expect(routes.locator('option[value="xai"]')).toHaveCount(
      china ? 0 : 1,
    );
    for (const id of [
      "kimi-coding",
      "qwen-token-plan",
      "qwen-token-plan-cn",
      "qwen-token-plan-individual",
      "qwen-token-plan-individual-cn",
    ])
      await expect(routes.locator(`option[value="${id}"]`)).toHaveCount(0);

    await page.request.get("/fixture/scenario?value=pi-onboarding");
    await page.request.get("/fixture/pi-state?value=missing");
    const person = await browser.newContext(options);
    try {
      const p = await person.newPage();
      await login(p, 1);
      await confirmGitIdentity(p);
      await p.getByTestId("repository-proceed").click();
      await expect(p.getByTestId("ai-suggestion")).toBeVisible();
      await p.getByTestId("ai-others-toggle").click();
      await expect(p.getByTestId("ai-option-chatgpt")).toHaveCount(
        china ? 0 : 1,
      );
      await expect(p.getByTestId("ai-option-deepseek_key")).toBeVisible();
      for (const id of [
        "kimi-coding",
        `qwen-token-plan-individual${china ? "-cn" : ""}`,
      ]) {
        const option = p.getByTestId(`ai-option-${id}`);
        await option.getByTestId(`ai-option-${id}-choose`).click();
        await expect(option.getByTestId("ai-interactive-only")).toBeVisible();
        await expect(
          option.getByTestId(`api-key-row-${id}`).getByTestId("api-key-input"),
        ).toBeVisible();
        if (id !== "kimi-coding") {
          const plan = option.getByTestId("onboarding-account-region");
          await expect(plan).toHaveValue(id);
          const otherRegion = china ? "qwen-token-plan" : "qwen-token-plan-cn";
          await plan.selectOption(otherRegion);
          await expect(
            option.getByTestId(`api-key-row-${otherRegion}`),
          ).toBeVisible();
          await expect(option.getByTestId("ai-plan-limit")).toBeVisible();
        }
      }
      const moonshot = p.getByTestId(
        `ai-option-moonshotai${china ? "-cn" : ""}-choose`,
      );
      await moonshot.click();
      const region = p.getByTestId("onboarding-account-region");
      await expect(region).toHaveValue(china ? "moonshotai-cn" : "moonshotai");
      await region.selectOption(china ? "moonshotai" : "moonshotai-cn");
      await expect(
        p.getByTestId(`api-key-row-moonshotai${china ? "" : "-cn"}`),
      ).toBeVisible();
      const ai = await p.request.get("/api/v1/server/ai-settings");
      expect((await ai.json()).world).toBe(china ? "cn" : "both");
      const connected = china ? "moonshotai" : "moonshotai-cn";
      const row = p.getByTestId(`api-key-row-${connected}`);
      await row.getByTestId("api-key-input").fill(`sk-${"m".repeat(28)}demo`);
      await row.getByTestId("api-key-save").click();
      await expect(row.getByTestId("api-key-state")).toHaveAttribute(
        "data-present",
        "true",
      );
      const credentials = await (
        await p.request.get("/api/v1/pi/credentials")
      ).json();
      expect(credentials.keys[connected]).toMatchObject({
        present: true,
        suffix: "demo",
      });
    } finally {
      await person.close();
    }
  });
}

for (const language of ["fi", "en-US"]) {
  test(`server model settings explain cards fit in ${language} and leave Save waiting`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, 0);
    await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
    const { csrf } = await (await page.request.get("/auth/session")).json();
    for (const data of [
      { language },
      { experimental: { "explain-mode": true } },
    ]) {
      const changed = await page.request.put("/api/v1/account/preferences", {
        headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": csrf },
        data,
      });
      expect(changed.ok()).toBeTruthy();
    }
    await page.reload();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    await expect(page.getByTestId("explain-bar")).toBeVisible();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-administration").click();
    await expect(page).toHaveURL(/\/settings\/server$/);
    await page.getByTestId("server-ai-region").selectOption("mainland_china");
    const card = page.getByTestId("explain-card");
    const save = page.getByTestId("server-ai-save");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await save.hover();
      await expect(card).toHaveAttribute("data-card", "M33");
      await expect(card).toContainText(
        language === "fi" ? "Tallentaa sijainnin" : "Saves the location",
      );
      await expect(card).toBeInViewport({ ratio: 1 });
      if (process.env.OH_MODEL_WORLD_EVIDENCE) {
        await page.screenshot({
          path: join(
            process.env.OH_MODEL_WORLD_EVIDENCE,
            `explain-save-${language}-${width}.png`,
          ),
        });
      }
    }
    await save.click();
    await expect(page.locator(".ah-explain-toast")).toBeVisible();
    expect(
      (await (await page.request.get("/api/v1/server/ai-settings")).json())
        .region,
    ).toBe("global");
  });
}

test("a mainland China site key seeds the regional route and skips the AI step", async ({
  page,
  browser,
}) => {
  await login(page, 0);
  await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const changed = await page.request.put("/api/v1/server/ai-settings", {
    headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": csrf },
    data: { region: "mainland_china", world: "cn" },
  });
  expect(changed.ok()).toBeTruthy();
  await page.goto("/settings/ai-key");
  await expect(page.getByTestId("site-key-provider-route")).toHaveValue(
    "moonshotai-cn",
  );
  await page.getByTestId("site-key-input").fill(`sk-${"k".repeat(28)}demo`);
  await page.getByTestId("site-key-save").click();
  await expect(page.getByTestId("site-key-suffix")).toContainText("demo");
  await page.request.get("/fixture/scenario?value=pi-onboarding");
  await page.request.get("/fixture/pi-state?value=missing");
  const person = await browser.newContext(options);
  try {
    const p = await person.newPage();
    await login(p, 1);
    await confirmGitIdentity(p);
    await p.getByTestId("repository-proceed").click();
    await skipAgentNote(p);
    await expect(p.getByTestId("pi-sign-in-title")).toHaveCount(0);
    const credentials = await (
      await p.request.get("/api/v1/pi/credentials")
    ).json();
    expect(credentials.keys["moonshotai-cn"]).toMatchObject({
      present: true,
      suffix: "demo",
    });
    expect(credentials.keys.moonshotai).toMatchObject({ present: false });
  } finally {
    await person.close();
  }
});
