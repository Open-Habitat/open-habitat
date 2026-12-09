import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

for (const width of [1280, 390]) {
  for (const state of ["existing", "suggested", "error"] as const) {
    test(`@lab Git onboarding abort stays under the pointer: ${state}, ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.request.get("/fixture/scenario?value=pi-onboarding");
      await page.request.get("/fixture/pi-state?value=missing");
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/api/v1/account/git-identity", async (route) => {
        const response = await route.fetch();
        const identity = await response.json();
        await held;
        await route.fulfill({
          response,
          status: state === "error" ? 503 : 200,
          json:
            state === "error"
              ? {}
              : {
                  ...identity,
                  name: state === "existing" ? "Example Developer" : "",
                  email: state === "existing" ? "developer@example.test" : "",
                  suggested_name: "Example Developer",
                  suggested_email: "developer@example.test",
                  emails: ["developer@example.test"],
                },
        });
      });
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      await expect(page.getByTestId("git-identity")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const abort = page.getByTestId("onboarding-abort");
      await expect(abort).toBeVisible();
      const before = await abort.boundingBox();
      if (!before) throw new Error("abort has no box");
      const point = {
        x: before.x + before.width / 2,
        y: before.y + before.height / 4,
      };
      await page.mouse.move(point.x, point.y);
      const capture = process.env.OH_ONBOARDING_ABORT_CAPTURE_DIR;
      if (capture) {
        const { snapshot } = await import("../lab/session.mjs");
        await snapshot(page, `${capture}/${width}-${state}-reading`);
      }
      release();
      await expect(
        page.getByTestId(
          state === "error"
            ? "git-identity-retry"
            : state === "existing"
              ? "git-identity-continue"
              : "git-identity-confirm",
        ),
      ).toBeVisible();
      const after = await abort.boundingBox();
      if (!after) throw new Error("abort disappeared");
      for (const axis of ["x", "y", "width", "height"] as const)
        expect(Math.abs(after[axis] - before[axis]), axis).toBeLessThanOrEqual(
          0.5,
        );
      if (capture) {
        const { snapshot } = await import("../lab/session.mjs");
        await snapshot(page, `${capture}/${width}-${state}-settled`);
      }
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations, `${theme} Git onboarding`).toEqual([]);
      }
      // A click aimed while reading must still open logout, not Continue.
      await page.mouse.click(point.x, point.y);
      await expect(page.getByTestId("logout-confirm")).toBeVisible();
      await expect(page.getByTestId("git-identity-title")).toBeVisible();
    });
  }
}
