import { join } from "node:path";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

for (const language of ["fi", "en-US"]) {
  test(`Settings key Explain cards fit and keep Save waiting (${language})`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.request.get("/fixture/scenario?value=ready");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.getByRole("link").first().click();
    await expect(page.getByTestId("account-menu-trigger")).toBeVisible();
    const { csrf } = await (await page.request.get("/auth/session")).json();
    for (const data of [
      { language },
      { experimental: { "explain-mode": true } },
    ]) {
      const saved = await page.request.put("/api/v1/account/preferences", {
        headers: { Origin: labOrigin, "X-Agent-Host-CSRF": csrf },
        data,
      });
      expect(saved.ok()).toBe(true);
    }
    await page.reload();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    await expect(page.getByTestId("explain-bar")).toBeVisible();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-settings").click();
    await page.getByTestId("settings-tekoaly").click();
    const card = page.getByTestId("explain-card");
    const qwen = page
      .getByRole("button")
      .and(page.getByTestId("ai-quick-qwen-token-plan"));
    const warning = qwen.locator("..").getByTestId("ai-chat-only-warning");
    const out = process.env.OH_AI_CONNECTION_CAPTURE_DIR;
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await warning.hover();
      await expect(card).toHaveAttribute("data-card", "M102");
      await expect(card).toContainText(
        language === "fi"
          ? "Tilauksen varoituskolmio"
          : "Subscription warning triangle",
      );
      await expect(card).toBeInViewport({ ratio: 1 });
      if (out && testInfo.repeatEachIndex === 0) {
        await snapshot(
          page,
          join(out, `subscription-warning-${language}-${width}`),
        );
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await qwen.hover();
    await expect(card).toHaveAttribute("data-card", "M39");
    await qwen.click();
    const editor = page
      .getByRole("dialog")
      .and(page.getByTestId("api-key-dialog"));
    await editor.getByTestId("api-key-input").fill("sk-sp-synthetic-1234567");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const save = editor.getByTestId("api-key-save");
      await editor.getByTestId("ai-plan-limit").hover();
      await expect(card).toHaveAttribute("data-card", "M53");
      await expect(card).toBeInViewport({ ratio: 1 });
      if (out && testInfo.repeatEachIndex === 0) {
        await snapshot(page, join(out, `qwen-plan-${language}-${width}`));
      }
      await editor.getByTestId("ai-key-region").hover();
      await expect(card).toHaveAttribute("data-card", "M41");
      await expect(card).toBeInViewport({ ratio: 1 });
      if (out && testInfo.repeatEachIndex === 0) {
        await snapshot(page, join(out, `qwen-region-${language}-${width}`));
      }
      await save.hover();
      await expect(card).toHaveAttribute("data-card", "M42");
      const bounds = await card.boundingBox();
      if (!bounds) throw Error("Explain card has no bounds");
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
      await save.click();
      await expect(editor).toBeVisible();
      if (out && testInfo.repeatEachIndex === 0) {
        await snapshot(page, join(out, `explain-${language}-${width}`));
      }
    }
    const credentials = await (
      await page.request.get("/api/v1/pi/credentials")
    ).json();
    expect(credentials.keys["qwen-token-plan-individual"].present).toBe(false);
  });
}
