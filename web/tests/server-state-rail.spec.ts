import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// Real native selects draw their own arrow differently in Chromium and WebKit.
// This also checks the two navigation surfaces against the real gateway role.
for (const width of [1280, 390]) {
  test.describe(`${width}px`, () => {
    test.use({
      baseURL: hostOrigin,
      ignoreHTTPSErrors: true,
      viewport: { width, height: 900 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    });

    for (const role of ["administrator", "ordinary"] as const) {
      test(`${role} rail and Server chooser`, async ({ page, browserName }) => {
        const pictures = process.env.OH_SERVER_GRADUATE_PICTURES;
        await page.goto("/workspaces");
        await page.getByTestId("github-sign-in").click();
        await page
          .getByRole("link", {
            name: role === "administrator" ? "Alice" : "Bob",
            exact: true,
          })
          .click();
        await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
        await page.request.get(
          "/fixture/server-resources?state=falling_memory",
        );
        await page.request.get("/fixture/account-resources?state=normal");
        await page.reload();
        await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
        if (width === 390) await page.getByTestId("navigation-open").click();
        const place = page.getByTestId("place-server");
        if (role === "administrator") {
          await expect(place.locator(".alarm-dot")).toBeVisible();
        } else {
          await expect(place).toHaveCount(0);
        }
        if (pictures)
          await page.screenshot({
            path: join(pictures, `${browserName}-${role}-rail-${width}.png`),
          });
        if (role === "ordinary") return;

        await place.click();
        const chooser = page.getByTestId("own-work-grouping");
        await expect(chooser).toBeVisible();
        const insets = await chooser.evaluate((select) => {
          const box = select.getBoundingClientRect();
          const arrow = select.parentElement?.querySelector(
            ".ah-native-select-arrow",
          );
          const style = getComputedStyle(select);
          return {
            text:
              parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
            arrow: arrow ? box.right - arrow.getBoundingClientRect().right : 0,
            appearance: style.appearance,
          };
        });
        expect(insets.appearance).toBe("none");
        expect(insets.arrow).toBeCloseTo(insets.text, 1);
        await chooser.selectOption("processes");
        await expect(chooser).toHaveValue("processes");
        if (pictures) {
          await chooser.scrollIntoViewIfNeeded();
          await page.screenshot({
            path: join(pictures, `${browserName}-chooser-${width}.png`),
          });
        }
      });
    }
  });
}
