import { expect, test } from "./lab-host";
import { shot } from "./small-interface-faults";
import { noticeSnapshotChange } from "./workspaces";

// A lazily loaded language adds its chunk's module preloads while the i18n
// module evaluates. They are not part of the tab's loaded bundle.
for (const [locale, language] of [
  ["ja-JP", "ja"],
  ["zh-CN", "zh-CN"],
  ["zh-TW", "zh-TW"],
] as const) {
  test.describe(language, () => {
    test.use({ locale });
    test("@small-faults lazy language failure stays a connection notice", async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 900, height: 900 });
      await page.goto("/workspaces");
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      const lazyLinks = await page.evaluate(
        () =>
          [...document.querySelectorAll("link[rel=modulepreload]")].filter(
            (l) => /\/(ja|zh-CN|zh-TW)-/.test(l.getAttribute("href") ?? ""),
          ).length,
      );
      expect(lazyLinks).toBeGreaterThan(0);
      // The stream is down and the next snapshot read fails, while the
      // served index is still this tab's own bundle.
      await page.route("**/api/v1/events*", (route) => route.abort());
      let answer!: () => void;
      const held = new Promise<void>((resolve) => {
        answer = resolve;
      });
      await page.route("**/api/v1/snapshot", async (route) => {
        await held;
        await route.abort();
      });
      const reading = page.waitForRequest("**/api/v1/snapshot");
      await noticeSnapshotChange(page);
      await reading;
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      answer();
      const interrupted = page.getByTestId("connection-interrupted");
      const version = page.getByTestId("connection-version-changed");
      await expect(
        page.locator('[data-testid^="connection-"][data-state]'),
      ).toBeVisible({ timeout: 15_000 });
      await shot(page, `lazy-${language}`);
      await expect(interrupted).toBeVisible();
      await expect(version).toHaveCount(0);
    });
  });
}
