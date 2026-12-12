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
    const glm = page
      .getByRole("button")
      .and(page.getByTestId("ai-quick-glm-coding-plan"));
    await glm.hover();
    await expect(card).toHaveAttribute("data-card", "M39");
    await glm.click();
    const editor = page
      .getByRole("dialog")
      .and(page.getByTestId("api-key-dialog"));
    await editor.getByTestId("api-key-input").fill("exampletest.dem0");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const save = editor.getByTestId("api-key-save");
      await editor.getByTestId("ai-key-region").hover();
      await expect(card).toHaveAttribute("data-card", "M41");
      await save.hover();
      await expect(card).toHaveAttribute("data-card", "M42");
      const bounds = await card.boundingBox();
      if (!bounds) throw Error("Explain card has no bounds");
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
      await save.click();
      await expect(editor).toBeVisible();
      const out = process.env.OH_AI_CONNECTION_CAPTURE_DIR;
      if (out && testInfo.repeatEachIndex === 0) {
        await snapshot(page, join(out, `explain-${language}-${width}`));
      }
    }
    const credentials = await (
      await page.request.get("/api/v1/pi/credentials")
    ).json();
    expect(credentials.keys.zai.present).toBe(false);
  });
}
