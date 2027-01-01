#!/usr/bin/env node
// Evidence for issues/level-warning-lost-box: the level warning in the
// Microsoft 365 and Google connection dialogs, at 390 and 900 px in both
// themes. Writes outside git. From the repository root with the lab running
// (scripts/lab.sh start):
//   PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright" \
//     node web/lab/capture-level-warning.mjs <directory outside git>
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { openLab, origin, snapshot } from "./session.mjs";

const out = process.argv[2];
if (!out || resolve(out).startsWith(resolve("."))) {
  console.error(
    "usage: node web/lab/capture-level-warning.mjs <directory outside the repository>",
  );
  process.exit(2);
}
await mkdir(out, { recursive: true });

for (const width of [390, 900]) {
  const height = width === 390 ? 844 : 900;
  for (const scheme of ["light", "dark"]) {
    const { browser, page } = await openLab({
      width,
      height,
      deviceScaleFactor: 2,
    });
    try {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(`${origin}/settings/agent-data`);
      await page.waitForFunction(
        (wanted) => document.documentElement.dataset.theme === wanted,
        scheme,
      );
      await page
        .getByTestId("integrations-loading")
        .waitFor({ state: "detached" });
      for (const provider of ["microsoft", "google"]) {
        const tile = page.getByTestId(`integration-tile-${provider}`);
        await tile
          .getByRole("button")
          .and(tile.getByTestId("integration-connect-open"))
          .click();
        const dialog = page.getByTestId("integration-dialog");
        await dialog.getByTestId("integration-level-warning").waitFor();
        await snapshot(page, join(out, `${provider}-${width}-${scheme}`), {
          region: "[data-testid=integration-dialog]",
        });
        await snapshot(
          page,
          join(out, `${provider}-${width}-${scheme}-warning`),
          { region: "[data-testid=integration-level-warning]" },
        );
        await dialog.getByTestId("cancel").click();
        await dialog.waitFor({ state: "detached" });
      }
    } finally {
      await browser.close();
    }
  }
}
