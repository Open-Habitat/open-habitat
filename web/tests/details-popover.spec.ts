import { hostOrigin } from "../test-ports.mjs";
import {
  headerMenuButton,
  openedConversation,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";

for (const phone of [false, true]) {
  test.describe(phone ? "phone" : "desktop", () => {
    test.use({
      baseURL: hostOrigin,
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
      hasTouch: phone,
    });

    test("Details stays open for copy, closes with Escape and an outside press, and returns focus", async ({
      page,
    }) => {
      await page.request.get("/fixture/scenario?value=ready");
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await page
        .getByRole("navigation")
        .getByTestId("workspace-ordinary-dir")
        .click();
      await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
      await openedConversation(page);
      if (phone) {
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(headerMenuButton(page)).toBeVisible();
      }

      const details = page
        .getByTestId("conversation-details")
        .and(page.getByRole("region"));
      const detailsButton = page
        .getByTestId("header-details")
        .and(page.getByRole("button"));
      const direct = await detailsButton.isVisible();
      const opener = direct ? detailsButton : headerMenuButton(page);
      async function openDetails() {
        if (direct) await detailsButton.click();
        else await pressHeaderRow(page, "details");
        await expect(details).toBeVisible();
      }

      await openDetails();
      // The settings action is first; the last button copies the native id.
      const copy = details.getByRole("button").last();
      if (phone) await copy.tap();
      else await copy.click();
      await expect(details).toBeVisible();
      await copy.focus();
      await page.keyboard.press("Escape");
      await expect(details).toHaveCount(0);
      await expect(opener).toBeFocused();

      await openDetails();
      const outside = page.getByTestId("message-input");
      if (phone) await outside.tap();
      else {
        await outside.hover();
        await page.mouse.down();
        // Observe dismissal before mouseup, not merely by the eventual click.
        try {
          await expect(details).toHaveCount(0);
        } finally {
          await page.mouse.up();
        }
      }
      await expect(details).toHaveCount(0);
      await expect(opener).toBeFocused();
    });
  });
}
