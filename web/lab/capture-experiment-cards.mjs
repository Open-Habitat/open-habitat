// Screenshots for issues/experimental-features-page-faults.
// Run the synthetic lab first (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright" node web/lab/capture-experiment-cards.mjs
// Writes device-scale-2 PNGs and their inert HTML twins outside git under
// ~/.local/state/oh-conductor/proto/experiment-cards-2/.
import { mkdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { openLab, origin, snapshot } from "./session.mjs";

const out = join(
  homedir(),
  ".local/state/oh-conductor/proto/experiment-cards-2",
);
const { features } = JSON.parse(
  await readFile(
    new URL("../../internal/experimental/catalog.json", import.meta.url),
    "utf8",
  ),
);
const shown = features.filter(({ landed }) => landed);
await mkdir(out, { recursive: true });

async function theme(page, name) {
  await page.emulateMedia({ colorScheme: name, reducedMotion: "reduce" });
  await page.waitForFunction(
    (wanted) => document.documentElement.dataset.theme === wanted,
    name,
  );
}

async function shot(page, name, on) {
  const pictures = page.locator(
    `.ex-pic${on ? ":not([data-off])" : "[data-off]"}`,
  );
  await expect(pictures).toHaveCount(shown.length);
  await page.evaluate(() => document.fonts.ready);
  // Settings has its own scroller: Playwright's fullPage alone captures only
  // the viewport. This direct settings route scrolls inside #main.
  const scroller = page.locator("#main");
  const viewport = page.viewportSize();
  try {
    const overflow = await scroller.evaluate(
      (node) => node.scrollHeight - node.clientHeight,
    );
    await page.setViewportSize({
      ...viewport,
      height: viewport.height + overflow,
    });
    await scroller.evaluate((node) => {
      node.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    for (const picture of await pictures.all()) {
      await expect(picture).toBeInViewport({ ratio: 1 });
      const fits = await picture.evaluate((node) => {
        const sample = node.querySelector(".ex-mini");
        return (
          sample &&
          [
            node,
            sample,
            ...sample.querySelectorAll("li, p, .ah-permission"),
          ].every(
            (part) =>
              part.scrollWidth <= part.clientWidth + 1 &&
              part.scrollHeight <= part.clientHeight + 1,
          )
        );
      });
      if (!fits)
        throw new Error(
          `Clipped example at ${name}: ${await picture.textContent()}`,
        );
    }
    await snapshot(page, join(out, name));
    console.log(join(out, `${name}.png`));
  } finally {
    await page.setViewportSize(viewport);
  }
}

for (const width of [1280, 900, 390]) {
  const height = width === 390 ? 844 : 900;
  for (const scheme of ["light", "dark"]) {
    const { browser, context, page } = await openLab({
      width,
      height,
      deviceScaleFactor: 2,
    });
    try {
      await page.goto(`${origin}/settings/experimental`);
      await page
        .getByTestId("experimental-features")
        .waitFor({ state: "visible" });
      await theme(page, scheme);
      await shot(page, `${width}-${scheme}`, false);
      for (const { id } of shown) {
        const choice = page.getByTestId(`experimental-${id}-choice`);
        const on = choice.getByRole("button", { name: "Päällä", exact: true });
        await on.click();
        await expect(on).toHaveAttribute("aria-pressed", "true");
      }
      await shot(page, `${width}-${scheme}-on`, true);
      for (const { id } of shown) {
        const choice = page.getByTestId(`experimental-${id}-choice`);
        const off = choice.getByRole("button", { name: "Pois", exact: true });
        await off.click();
        await expect(off).toHaveAttribute("aria-pressed", "true");
      }
    } finally {
      await context.close();
      await browser.close();
    }
  }
}
