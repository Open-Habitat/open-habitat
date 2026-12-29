// Screenshots for issues/experimental-features-page-faults.
// Run the synthetic lab first (scripts/lab.sh start), then:
//   PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright" node web/lab/capture-experiment-cards.mjs
// Writes device-scale-2 PNGs and their inert HTML twins outside git under
// ~/.local/state/oh-conductor/proto/experiment-cards/.
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { openLab, origin, snapshot } from "./session.mjs";

const out = join(
  homedir(),
  ".local/state/oh-conductor/proto/experiment-cards",
);
await mkdir(out, { recursive: true });

async function theme(page, name) {
  await page.emulateMedia({ colorScheme: name, reducedMotion: "reduce" });
  await page.waitForFunction(
    (wanted) => document.documentElement.dataset.theme === wanted,
    name,
  );
}

async function shot(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await snapshot(page, join(out, name), {
    labOrigin: new URL(page.url()).origin,
  });
  console.log(join(out, `${name}.png`));
}

for (const width of [1280, 390]) {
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
      await shot(page, `${width}-${scheme}`);
    } finally {
      await context.close();
      await browser.close();
    }
  }
}
