import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

const pictureWidths = [800, 900, 1024, 1100, 1280];
const widths = [
  1440, 1280, 1252, 1251, 1200, 1101, 1100, 1024, 900, 896, 895, 801, 800, 761,
  760, 390,
];

test("Outputs keeps the text readable with either rail width @outputs-width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  const id = await startEmptyConversation(page);
  await openedConversation(page);
  for (let i = 0; i < 2; i++) {
    const response = await page.request.get(
      `/fixture/files?target=${encodeURIComponent(id)}&set=types`,
    );
    expect(response.ok()).toBe(true);
  }
  await page.getByTestId("place-shares").click();
  const outputs = page.getByTestId("shares-page");
  const layout = outputs.locator(".sh-layout");
  const list = outputs.locator(".sh-list");
  const preview = outputs.locator(".sh-detail");
  const rows = outputs.getByTestId("shares-row");
  const row = rows.filter({ hasText: "tiedote.md" }).last();
  const back = outputs.getByTestId("shares-back");
  const body = preview.getByText("Synteettinen teksti.");
  await expect(rows).toHaveCount(14);
  await expect(list).toBeVisible();

  // On the same mounted route, test keyboard opening, both ways back,
  // browser Forward, and the original scrolled/focused list position.
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(preview).toHaveCount(0);
  await row.scrollIntoViewIfNeeded();
  await row.focus();
  const scroll = await list.evaluate((el) => el.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await row.press("Enter");
  await expect(back).toBeFocused();
  await expect(body).toBeInViewport();
  await expect(list).toBeHidden();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="shares-page"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  const selectedURL = page.url();
  async function expectList() {
    await expect(page).toHaveURL(/\/shares$/);
    await expect(row).toBeFocused();
    await expect
      .poll(() => list.evaluate((el) => el.scrollTop))
      .toBeCloseTo(scroll, 0);
  }
  await page.goBack();
  await expectList();
  await page.goForward();
  await expect(page).toHaveURL(selectedURL);
  await expect(back).toBeFocused();
  await back.click();
  await expectList();
  // A directly visited detail has no assumed previous list entry.
  await page.goto(selectedURL);
  await expect(body).toBeInViewport();
  await back.click();
  await expect(page).toHaveURL(/\/shares$/);
  await row.click();
  await expect(body).toBeInViewport();
  await page.getByTestId("close-navigation").click();
  await expect(list).toBeVisible();
  await expect(back).toBeHidden();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("navigation-open")
    .click();
  await expect(list).toBeHidden();
  await expect(body).toBeInViewport();

  const rail = page.locator(".ah-rail-new-shell");
  const pictures = process.env.OH_OUTPUTS_WIDTH_CAPTURE;
  for (const folded of [false, true]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (folded) await page.getByTestId("close-navigation").click();
    if (folded) await expect(rail).toHaveClass(/ah-rail-collapsed/);
    else await expect(rail).not.toHaveClass(/ah-rail-collapsed/);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(
          async () => {
            const box = await layout.boundingBox();
            const pane = await preview.boundingBox();
            const showList = await list.isVisible();
            const showBack = await back.isVisible();
            if (!box || !pane) return false;
            return box.width < 820
              ? !showList && showBack && Math.abs(box.width - pane.width) < 1
              : showList && !showBack && pane.width >= 360;
          },
          {
            message: `readable preview at ${width}px, rail ${folded ? "folded" : "open"}`,
          },
        )
        .toBe(true);
      await expect(body).toBeInViewport();
      if (width >= 1280) await expect(list).toBeVisible();
      if (width === 390) await expect(back).toBeVisible();
      if (!pictures || !pictureWidths.includes(width)) continue;
      for (const theme of ["light", "dark"]) {
        await page.evaluate(
          (value) => document.documentElement.setAttribute("data-theme", value),
          theme,
        );
        await page.screenshot({
          path: path.join(
            pictures,
            `outputs-${width}-${folded ? "folded" : "open"}-${theme}.png`,
          ),
        });
      }
    }
  }
});
