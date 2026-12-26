import { join, resolve } from "node:path";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

// The experiment in ordinary use: the box that grows at the pointer, and
// stepping from it into Explain mode at the same control.
test.use({
  baseURL: labOrigin,
  deviceScaleFactor: 2,
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
});

async function signIn(page: Page, on: boolean) {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  const response = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { experimental: { "explain-in-ordinary-use": on } },
  });
  expect(response.ok()).toBe(true);
  await page.reload();
}

const box = (page: Page) => page.getByTestId("ordinary-box");

test("@lab @ordinary-explain the box comes at 250 ms, explains at 1100 ms, closes on leaving, and steps into the mode", async ({
  page,
}) => {
  await signIn(page, true);
  await page.clock.install();
  const control = page.getByTestId("workspace-create").last();
  await expect(control).toBeVisible();
  await control.hover();
  await page.clock.fastForward(200);
  await expect(box(page)).toHaveCount(0);
  await page.clock.fastForward(80);
  await expect(box(page)).toHaveAttribute("data-card", "S15");
  await expect(box(page)).not.toHaveAttribute("data-told", "true");
  await page.clock.fastForward(800);
  await expect(box(page)).toHaveAttribute("data-told", "true");
  // Moving to empty space closes it after its leave time.
  await page.mouse.move(8, 8);
  await page.clock.fastForward(280);
  await expect(box(page)).toBeVisible();
  await page.clock.fastForward(40);
  await expect(box(page)).toHaveCount(0);
  // Asking from the box opens Explain mode at the same control.
  await control.hover();
  await page.clock.fastForward(1150);
  await expect(box(page)).toHaveAttribute("data-told", "true");
  await page.keyboard.press("?");
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "S15",
  );
  await page.keyboard.press("?");
  await expect(page.getByTestId("explain-bar")).toHaveCount(0);
});

test("@lab the switch is off by default and stays silent when off", async ({
  page,
}) => {
  await signIn(page, false);
  await page.clock.install();
  const control = page.getByTestId("workspace-create").last();
  await expect(control).toBeVisible();
  await control.hover();
  await page.clock.fastForward(1500);
  await expect(box(page)).toHaveCount(0);
});

const shotDir = process.env.OH_SHOTS;
const capture = shotDir ? test : test.skip;
for (const locale of ["fi-FI", "en-US"]) {
  test.describe(`pictures ${locale}`, () => {
    test.use({ locale });
    capture(`@lab @ordinary-explain pictures ${locale}`, async ({ page }) => {
      await signIn(page, true);
      await page.clock.install();
      const control = page.getByTestId("workspace-create").last();
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        for (const width of [1440, 390]) {
          await page.setViewportSize({
            width,
            height: width === 390 ? 844 : 900,
          });
          await page.goto("/workspaces");
          await control.hover();
          await page.clock.fastForward(1150);
          await expect(box(page)).toHaveAttribute("data-told", "true");
          await snapshot(
            page,
            join(resolve(shotDir ?? "."), `hover-${locale}-${theme}-${width}`),
            { labOrigin: new URL(page.url()).origin },
          );
        }
      }
    });
  });
}
