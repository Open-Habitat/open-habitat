import { devices, type Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function open(page: Page) {
  expect(
    (await page.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  return page.getByTestId("message-input");
}

const send = (page: Page) =>
  page.getByTestId("send").and(page.locator('[data-mode="send"]'));

async function expectReply(page: Page, prompt: string) {
  await expect(
    page.getByText(`Selvä. Kysyit: "${prompt}".`, { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect(
    page
      .locator('.ah-feed > li[data-kind="user"] article:not([data-delivery])')
      .getByText(prompt, { exact: true }),
  ).toBeVisible();
}

test("recalls saved prompts newest first and returns to the draft", async ({
  page,
}) => {
  const field = await open(page);
  for (const prompt of ["First request", "Second request"]) {
    await field.fill(prompt);
    await send(page).click();
    await expectReply(page, prompt);
  }
  await field.press("ArrowUp");
  await expect(field).toHaveValue("Second request");
  await field.press("ArrowUp");
  await field.press("ArrowUp");
  await expect(field).toHaveValue("First request");
  await field.press("ArrowDown");
  await expect(field).toHaveValue("Second request");
  await field.press("ArrowDown");
  await expect(field).toHaveValue("");
  await field.press("ArrowUp");
  await expect(send(page)).toBeEnabled();
  await page.reload();
  await expectReply(page, "Second request");
  await field.press("ArrowUp");
  await expect(field).toHaveValue("Second request");
  await field.fill("Edited request\nwith a second line");
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  await field.press("ArrowDown");
  await expect
    .poll(() => field.evaluate((el: HTMLTextAreaElement) => el.selectionStart))
    .toBeGreaterThan("Edited request\n".length);
  await field.press("ArrowUp");
  await expect(field).toHaveValue("Edited request\nwith a second line");
  await page.reload();
  await expect(field).toHaveValue("Edited request\nwith a second line");

  await field.fill("");
  await field.press("ArrowUp");
  await expect(field).toHaveValue("Second request");
  await send(page).click();
  await expect(field).toHaveValue("");
  await expect(
    page.getByText('Selvä. Kysyit: "Second request".', { exact: true }),
  ).toHaveCount(2);
});

test.describe("touch phone", () => {
  const phone = devices["Pixel 7"];
  test.use({
    userAgent: phone.userAgent,
    viewport: phone.viewport,
    deviceScaleFactor: phone.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
  });

  test("tapping and typing do not recall a prompt", async ({ page }) => {
    // Open the workspace from the full rail before switching to the phone width.
    await page.setViewportSize({ width: 1280, height: 844 });
    const field = await open(page);
    await page.setViewportSize(phone.viewport);
    await field.tap();
    await field.fill("Phone request");
    await send(page).tap();
    await expectReply(page, "Phone request");
    await field.tap();
    await expect(field).toHaveValue("");
    await field.fill("Unsent phone draft");
    await expect(field).toHaveValue("Unsent phone draft");
  });
});
