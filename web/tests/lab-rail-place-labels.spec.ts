import { expect, test } from "./lab-host";
import {
  expectInsideRail,
  placeMeasures,
  shot,
  signInIn,
  trimWorld,
} from "./small-interface-faults";

// The rail's places keep their names whole in the folded strip and at the
// narrow and wide widths, in the shortest and longest shipped place names.
for (const locale of ["fi", "ja"]) {
  test(`@small-faults folded sidebar keeps place names whole (${locale})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await signInIn(page, locale);
    await trimWorld(page);
    await page.reload();
    const rail = page.getByTestId("workspace-navigation");
    for (const width of [900, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await rail.getByTestId("close-navigation").click();
      await expect(rail).toHaveClass(/ah-rail-collapsed/);
      const measured = await placeMeasures(page);
      expectInsideRail(measured, `folded ${locale} ${width}`);
      await shot(page, `folded-${locale}-${width}`, rail);
      await rail.getByTestId("navigation-open").click();
      await expect(rail).not.toHaveClass(/ah-rail-collapsed/);
    }
  });

  test(`@small-faults rail places fit at 390, 760, 900 and 1280 px (${locale})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 900, height: 900 });
    await signInIn(page, locale);
    await trimWorld(page);
    await page.reload();
    const rail = page.getByTestId("workspace-navigation");
    for (const width of [390, 760, 900, 1280]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      if (width <= 800) {
        await page.getByTestId("navigation-open").click();
        await expect(rail).toBeVisible();
      }
      const measured = await placeMeasures(page);
      expectInsideRail(measured, `rail ${locale} ${width}`);
      await shot(page, `rail-${locale}-${width}`, rail);
      if (width <= 800) {
        await page
          .getByTestId("close-navigation")
          .filter({ visible: true })
          .click();
        await expect(rail).toBeHidden();
      }
    }
  });
}
