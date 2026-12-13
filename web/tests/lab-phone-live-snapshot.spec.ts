import { expect, test } from "./lab-host";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test("a phone can open the workspace list during a long streamed tool call", async ({
  page,
  context,
}) => {
  await page.request.get("/fixture/conversations-reset");
  expect(
    (await page.request.get("/fixture/scenario?value=pi-visual-hold")).status(),
  ).toBe(204);
  try {
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    await page.getByTestId("navigation-open").click();
    await page
      .getByTestId("workspace-navigation")
      .getByTestId("workspace-aurinkokello")
      .click();
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await page.getByTestId("message-input").fill("Hold a long tool call");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();

    // Prove the second tool-argument chunk is in the host snapshot before
    // starting another page. Fake Pi holds that turn until the fixture releases it.
    await expect
      .poll(async () => {
        const response = await page.request.get("/api/v1/snapshot");
        if (!response.ok()) return false;
        const body = await response.text();
        return (
          body.includes('"kind":"assistant.toolcall.delta"') &&
          body.includes("b".repeat(3000))
        );
      })
      .toBe(true);
    const phone = await context.newPage();
    await phone.goto("/workspaces");
    const opener = phone.getByTestId("navigation-open");
    await expect(opener).toBeVisible();
    await opener.click();
    await expect(
      phone
        .getByTestId("workspace-navigation")
        .getByTestId("workspace-aurinkokello"),
    ).toBeVisible();
  } finally {
    await page.request.get("/fixture/scenario?value=ready");
  }
});
