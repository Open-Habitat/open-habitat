import type { Page } from "@playwright/test";
import { expect, test } from "./lab-host";

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  const live = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/events" && response.ok(),
  );
  await page.locator('a[href*="code=42"]').click();
  await live;
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
}

for (const locale of ["fi-FI", "en-US", "en-GB", "ja", "zh-CN", "zh-TW"]) {
  test.describe(locale, () => {
    test.use({ locale });
    test("the connection notice stays whole across widths", async ({
      page,
      context,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 900, height: 900 });
      await signIn(page);
      const banner = page.getByTestId("connection-interrupted");
      await context.setOffline(true);
      await expect(banner).toHaveCount(1);
      const retry = banner.getByTestId("connection-retry");
      for (const width of [760, 800, 801, 900, 1024]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        // A control scrolled to the top of its nearest scroll container must
        // not scroll the fixed frame the notice sits in.
        await retry.evaluate((el) => {
          (el as HTMLElement).scrollIntoView({ block: "start" });
        });
        await expect(banner).toBeInViewport({ ratio: 1 });
        await expect(banner.locator(".ah-callout-title")).toBeInViewport({
          ratio: 1,
        });
        await expect(banner.locator(".ah-callout-text")).toBeInViewport({
          ratio: 1,
        });
        await expect(retry).toBeInViewport({ ratio: 1 });
        if (width <= 800) {
          await page
            .getByTestId("navigation-open")
            .filter({ visible: true })
            .click();
          const warning = await banner.boundingBox();
          const drawer = await page
            .getByTestId("workspace-navigation")
            .boundingBox();
          if (!warning || !drawer)
            throw new Error("Missing visible warning or drawer");
          expect(drawer.y).toBeGreaterThanOrEqual(
            warning.y + warning.height - 1,
          );
          await expect(banner).toBeInViewport({ ratio: 1 });
          await page
            .getByTestId("close-navigation")
            .filter({ visible: true })
            .click();
        }
      }
    });
  });
}
