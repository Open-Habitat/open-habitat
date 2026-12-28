import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(true, { BROWSER_HOST_DEFAULT_UPDATE: "managed" });
test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", "en-US"]) {
    test.describe(`${width} ${locale}`, () => {
      test.use({ viewport: { width, height: 900 }, locale });
      test("the default update buttons fit, explain and wait before changing the model", async ({
        page,
      }, info) => {
        const settled = page.waitForResponse(
          async (res) => {
            if (
              !res.ok() ||
              !res.url().endsWith("/api/v1/pi/models") ||
              res.request().method() !== "GET"
            )
              return false;
            try {
              return !(await res.json()).default_check_pending;
            } catch {
              // A response from the document that navigated into sign-in can
              // have its body disposed before the predicate reads it.
              return false;
            }
          },
          { timeout: 25_000 },
        );
        await page.goto("/workspaces");
        await page.getByTestId("github-sign-in").click();
        await page
          .getByRole("link")
          .and(page.locator('a[href*="code=42"]'))
          .click();
        const update = await (await settled).json();
        expect(update.default_model).toBe("claude-opus-5-6");
        expect(update.default_update).toMatchObject({
          kind: "moved",
          from: "claude-opus-5-5",
          to: "claude-opus-5-6",
        });
        const banner = page.getByTestId("default-model-update");
        await expect(banner).toBeInViewport({ ratio: 1 });
        const undo = banner.getByTestId("default-model-update-undo");
        const dismiss = banner.getByTestId("default-model-update-dismiss");
        await expect(undo).toBeInViewport({ ratio: 1 });
        await expect(dismiss).toBeInViewport({ ratio: 1 });
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-testid="default-model-update"]')
              .analyze()
          ).violations,
        ).toEqual([]);

        if (width === 390) await page.getByTestId("navigation-open").click();
        await page.getByTestId("account-menu-trigger").click();
        await page.getByTestId("menu-explain").click();
        await expect(page.getByTestId("explain-bar")).toBeVisible();
        if (width === 390) {
          const close = page.locator(
            '[data-testid="close-navigation"]:visible',
          );
          await close.click();
          if (await close.isVisible()) await close.click();
        }
        await undo.hover();
        const card = page.getByTestId("explain-card");
        await expect(card).toHaveAttribute("data-card", "QM09");
        await expect(card).toBeInViewport({ ratio: 1 });
        await expect(card).toContainText(
          locale === "fi-FI"
            ? "Palauta aiempi malli"
            : "Restore previous model",
        );
        await snapshot(page, info.outputPath("restore-default"), {
          labOrigin: new URL(page.url()).origin,
        });
        await undo.click();
        await expect(banner).toBeVisible();
        const native = await (
          await page.request.get("/api/v1/pi/models")
        ).json();
        expect(native.default_model).toBe("claude-opus-5-6");
        await dismiss.hover();
        await expect(card).toHaveAttribute("data-card", "QM10");
        await expect(card).toBeInViewport({ ratio: 1 });
      });
    });
  }
}
