import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { openHeaderPanel, pressHeaderRow } from "./conversation-view";
import { expectComposerClear, expectSound } from "./header-geometry";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false);
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const longTitle =
  "Asiakaskyselyn tulosten yhteenveto ja jatkotoimenpiteet kevään suunnittelua varten";

/** A conversation with every reading the header can show: a long title, the
 * model and the context ring. */
async function conversation(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page.getByTestId("message-input")).toBeEnabled();
  const pill = page.locator(".md-empty-picker");
  await pill.locator(":scope > summary").click();
  await pill.getByTestId("model-openai-codex-gpt-6-nova").check();
  await pill.getByTestId(/^(model-commit|conversation-model-start)$/).click();
  await page.getByTestId("message-input").fill("konteksti 205300");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const header = page.locator(".ah-agent-header");
  await expect(header.getByTestId("context-ring")).toHaveAttribute(
    "data-tokens",
    "205300",
  );
  const rename = header.getByTestId("conversation-rename");
  await expect(rename).toBeEnabled();
  await header.getByTestId("header-activity").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(rename).toBeFocused();
  await expect(rename.locator(".ah-title-pencil")).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  const field = page.getByTestId("conversation-name-field");
  await field.fill(longTitle);
  await field.press("Enter");
  await expect(page.getByTestId("workspace-title")).toHaveText(longTitle);
  return header;
}

test("@header-lukema the title keeps its room beside a panel and with the rail open", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const header = await conversation(page);
  await header.getByTestId("toggle-editor").click();
  await expect(page.getByTestId("browser-editor")).toBeVisible();
  await expectSound(page, header, 200);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await expect(() => expectSound(page, header, 200)).toPass();
  // With the panel closed again, the rail alone narrows the window.
  await openHeaderPanel(page, "toggle-editor");
  await expect(page.getByTestId("browser-editor")).toHaveCount(0);
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(() => expectSound(page, header, 200)).toPass();
  // The panel beside the conversation at 1000 px leaves its column at the
  // narrowest the layout allows: the composer's controls still do not meet.
  await header.getByTestId("toggle-editor").click();
  await expect(page.getByTestId("browser-editor")).toBeVisible();
  await expectSound(page, header, 150);
  await page.getByTestId("message-input").fill("kirjoitan pitkän viestin");
  await expectComposerClear(page);
  await pressHeaderRow(page, "toggle-editor");
  await expect(page.getByTestId("browser-editor")).toHaveCount(0);
  // Keyboard activation of Details uses the same card as the compact menu.
  await pressHeaderRow(page, "details", "keyboard");
  await expect(header.locator(".ah-details-popover")).toBeVisible();
  await pressHeaderRow(page, "details", "keyboard");
  await expect(header.locator(".ah-details-popover")).toHaveCount(0);
  // A phone: every target in the header is at least 24 px.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(async () => {
    const boxes = await expectSound(page, header, 150);
    for (const box of boxes) {
      expect(box.w, box.name).toBeGreaterThanOrEqual(24);
      expect(box.h, box.name).toBeGreaterThanOrEqual(24);
    }
  }).toPass();
});
